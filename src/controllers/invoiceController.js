const crypto = require("crypto");

const {
    supabaseAdmin
  } = require("../../config/supabase");
  
  const {
    calculateDocumentTotals
  } = require("../helpers/calculateDocumentTotals");

  const {
    getUserSubscription,
    getEffectivePlan
  } = require("../services/subscriptionService");


  const {
    generatePdf
  } = require("../services/pdf/pdfService");
  
  const {
    invoiceTemplate
  } = require("../services/pdf/templates/invoiceTemplate");

  const {
    sendInvoiceEmail
  } = require("../services/emailService");


  /* =========================================================
   CHECK INVOICE SUBSCRIPTION ACCESS
========================================================= */

const checkInvoiceAccess = async (userId) => {
  try {
    const subscription = await getUserSubscription(userId);
    const plan = getEffectivePlan(subscription);

    if (plan === "expired") {
      return {
        allowed: false,
        message:
          "Your trial or subscription has expired. Existing invoices remain available in read-only mode."
      };
    }

    return { allowed: true };

  } catch (error) {
    return {
      allowed: false,
      message: "No active subscription was found for your account."
    };
  }
};
  
  /* =========================================================
     CREATE INVOICE
  ========================================================= */
  
  const createInvoice = async (req, res) => {
  
    try {
  
      const userId = req.user.id;

      const access = await checkInvoiceAccess(userId);

      if (!access.allowed) {
        return res.status(403).json({
          success: false,
          message: access.message
        });
      }
  
      const {
        client_id,
        customer,
        items,
        discount = 0,
        tax_rate,
        notes = null,
        terms = null,
        send_email = false
      } = req.body;
  
  
      /* =====================================================
         VALIDATION
      ===================================================== */
  
      if (!Array.isArray(items) || items.length === 0) {
  
        return res.status(400).json({
          success: false,
          message: "At least one item is required"
        });
  
      }
  
  
      /* =====================================================
         GET BUSINESS SETTINGS
      ===================================================== */
  
      const {
        data: settings,
        error: settingsError
      } = await supabaseAdmin
        .from("settings")
        .select("*")
        .eq("user_id", userId)
        .single();
  
  
      if (settingsError || !settings) {
  
        return res.status(400).json({
          success: false,
          message:
            "Business settings must be completed before creating an invoice"
        });
  
      }
  
  
      if (!settings.business_name) {
  
        return res.status(400).json({
          success: false,
          message:
            "Business name is required before creating an invoice"
        });
  
      }
  
  
      /* =====================================================
         GET CLIENT
      ===================================================== */
  
      let client = null;
  
  
      if (client_id) {
  
        const {
          data: clientData,
          error: clientError
        } = await supabaseAdmin
          .from("clients")
          .select("*")
          .eq("id", client_id)
          .eq("user_id", userId)
          .single();
  
  
        if (clientError || !clientData) {
  
          return res.status(404).json({
            success: false,
            message: "Client not found"
          });
  
        }
  
        client = clientData;
  
      }
  
      // =====================================================
// PREPARE CUSTOMER DETAILS
// =====================================================

const customerName = client
? client.name
: String(customer?.name || "").trim();

if (!customerName) {
return res.status(400).json({
  success: false,
  message: "Customer name is required"
});
}

const customerPhone = client
? client.phone
: String(customer?.phone || "").trim() || null;

const customerEmail = client
? client.email
: String(customer?.email || "").trim() || null;

const customerAddress = client
? client.address
: String(customer?.address || "").trim() || null;

const customerTaxPin = client
? client.tax_pin
: String(customer?.tax_pin || "").trim() || null;
  
      /* =====================================================
         GET ITEMS FROM DATABASE
      ===================================================== */
  
      const itemIds = items.map(item => item.item_id);
  
  
      if (
        itemIds.some(
          id => !id
        )
      ) {
  
        return res.status(400).json({
          success: false,
          message:
            "Each invoice item must contain an item_id"
        });
  
      }
  
  
      const {
        data: databaseItems,
        error: itemsError
      } = await supabaseAdmin
        .from("items")
        .select("*")
        .eq("user_id", userId)
        .in("id", itemIds);
  
  
      if (itemsError) {
  
        console.error(
          "Get invoice items error:",
          itemsError
        );
  
        return res.status(500).json({
          success: false,
          message: "Unable to load invoice items"
        });
  
      }
  
  
      /* =====================================================
         VERIFY ALL ITEMS EXIST
      ===================================================== */
  
      if (
        databaseItems.length !==
        new Set(itemIds).size
      ) {
  
        return res.status(400).json({
          success: false,
          message:
            "One or more selected items could not be found"
        });
  
      }
  
  
      /* =====================================================
         CREATE ITEM SNAPSHOTS
      ===================================================== */
  
      const itemSnapshots = [];
  
  
      for (const requestedItem of items) {
  
        const databaseItem =
          databaseItems.find(
            item =>
              item.id === requestedItem.item_id
          );
  
  
        const quantity =
          Number(requestedItem.quantity);
  
  
        if (
          !Number.isFinite(quantity) ||
          quantity <= 0
        ) {
  
          return res.status(400).json({
            success: false,
            message:
              `Invalid quantity for ${databaseItem.name}`
          });
  
        }
  
          
        const unitPrice =
          requestedItem.unit_price !== undefined
            ? Number(requestedItem.unit_price)
            : Number(databaseItem.price)

        if (!Number.isFinite(unitPrice) || unitPrice < 0) {
          return res.status(400).json({
            success: false,
            message: `Invalid unit price for ${databaseItem.name}`
          })
        }

        const lineTotal = quantity * unitPrice

  
  
        itemSnapshots.push({
  
          item_id:
            databaseItem.id,
  
          name:
            databaseItem.name,
  
          description:
            databaseItem.description,
  
          unit:
            databaseItem.unit,
  
          sku:
            databaseItem.sku,
  
          quantity,
  
          unit_price:
            Number(unitPrice.toFixed(2)),
  
          line_total:
            Number(lineTotal.toFixed(2))
  
        });
  
      }
  
  
      /* =====================================================
         CALCULATE TOTALS
      ===================================================== */
  
      const totals =
        calculateDocumentTotals({
  
          items: itemSnapshots,
  
          discount,
  
          taxRate:
            tax_rate !== undefined
              ? tax_rate
              : settings.default_tax_rate
  
        });
  
  
      /* =====================================================
         GET NEXT INVOICE NUMBER
      ===================================================== */
  
      const {
        data: sequenceData,
        error: sequenceError
      } = await supabaseAdmin
        .rpc(
          "get_next_document_number",
          {
            p_user_id: userId,
            p_document_type: "invoice"
          }
        );
  
  
      if (sequenceError) {
  
        console.error(
          "Invoice number error:",
          sequenceError
        );
  
        return res.status(500).json({
          success: false,
          message:
            "Unable to generate invoice number"
        });
  
      }
  
  
      /* =====================================================
         BUILD INVOICE NUMBER
      ===================================================== */
  
      const invoiceNumber =
        `${settings.invoice_prefix}-${String(sequenceData).padStart(5, "0")}`;
  
  
        /*=====================================================
        GENERATE VERIFICATION TOKEN
        =====================================================*/

      const verificationToken = crypto.randomUUID();

      /* =====================================================
         SAVE INVOICE SNAPSHOT
      ===================================================== */
  
      const {
        data: invoice,
        error: invoiceError
      } = await supabaseAdmin
        .from("invoices")
        .insert({
  
          user_id:
            userId,
  
          invoice_number:
            invoiceNumber,

            verification_token:
            verificationToken,        
  
          business_name:
            settings.business_name,
  
          business_phone:
            settings.business_phone,
  
          business_email:
            settings.business_email,
  
          business_address:
            settings.business_address,
  
          business_tax_pin:
            settings.business_tax_pin,
  
          business_logo:
            settings.logo_url,
  
            client_name: customerName,
            client_phone: customerPhone,
            client_email: customerEmail,
            client_address: customerAddress,
            client_tax_pin: customerTaxPin,
  
          items:
            itemSnapshots,
  
          subtotal:
            totals.subtotal,
  
          discount:
            totals.discount,
  
          tax_rate:
            totals.taxRate,
  
          tax_amount:
            totals.taxAmount,
  
          total:
            totals.total,
  
          notes,
  
          terms,
  
          payment_status:
            "pending"
  
        })
        .select()
        .single();
  
  
      if (invoiceError) {
  
        console.error(
          "Create invoice error:",
          invoiceError
        );
  
        return res.status(500).json({
          success: false,
          message:
            "Unable to create invoice"
        });
  
      }
  
  
      /* =====================================================
         SUCCESS
      ===================================================== */
  
      let emailStatus = {
        requested: Boolean(send_email),
        sent: false,
        message: null
      };
      
      if (send_email) {
        if (!customerEmail) {
          emailStatus.message =
            "Invoice saved, but the customer does not have an email address.";
        } else {
          try {
            const html = invoiceTemplate(invoice);
            const pdfBuffer = await generatePdf(html);
      
            await sendInvoiceEmail({
              to: customerEmail,
              invoiceNumber: invoice.invoice_number,
              customerName,
              businessName: invoice.business_name || "Clearform",
              pdfBuffer
            });
      
            emailStatus.sent = true;
            emailStatus.message = "Invoice emailed successfully.";
          } catch (emailError) {
            console.error("Invoice email failed:", emailError);
      
            emailStatus.message =
              "Invoice saved successfully, but the email could not be sent.";
          }
        }
      }
      
      return res.status(201).json({
        success: true,
        message: "Invoice created successfully",
        invoice,
        email: emailStatus
      });
  
  
    } catch (error) {
  
      console.error(
        "Create invoice error:",
        error
      );
  
      return res.status(500).json({
  
        success: false,
  
        message:
          error.message ||
          "Something went wrong while creating the invoice"
  
      });
  
    }
  
  };
  
  /* =========================================================
   GET ALL INVOICES
========================================================= */

const getInvoices = async (req, res) => {

    try {
  
      const userId = req.user.id;
  
      const {
        data: invoices,
        error
      } = await supabaseAdmin
        .from("invoices")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", {
          ascending: false
        });
  
  
      if (error) {
  
        console.error(
          "Get invoices error:",
          error
        );
  
        return res.status(500).json({
          success: false,
          message: "Unable to retrieve invoices"
        });
  
      }
  
  
      return res.json({
        success: true,
        invoices
      });
  
    } catch (error) {
  
      console.error(
        "Get invoices error:",
        error
      );
  
      return res.status(500).json({
        success: false,
        message: "Something went wrong"
      });
  
    }
  
  };
  
  
  /* =========================================================
     GET SINGLE INVOICE
  ========================================================= */
  
  const getInvoiceById = async (req, res) => {
  
    try {
  
      const userId = req.user.id;
      const invoiceId = req.params.id;
  
  
      const {
        data: invoice,
        error
      } = await supabaseAdmin
        .from("invoices")
        .select("*")
        .eq("id", invoiceId)
        .eq("user_id", userId)
        .single();
  
  
      if (error) {
  
        if (error.code === "PGRST116") {
  
          return res.status(404).json({
            success: false,
            message: "Invoice not found"
          });
  
        }
  
  
        console.error(
          "Get invoice error:",
          error
        );
  
        return res.status(500).json({
          success: false,
          message: "Unable to retrieve invoice"
        });
  
      }
  
  
      let sourceQuotation = null;

if (invoice.quotation_id) {
  const {
    data: quotation,
    error: quotationError
  } = await supabaseAdmin
    .from("quotations")
    .select(`
      id,
      quotation_number,
      created_at,
      valid_until,
      client_name,
      total,
      status,
      is_converted,
      converted_invoice_id
    `)
    .eq("id", invoice.quotation_id)
    .eq("user_id", userId)
    .maybeSingle();

  if (quotationError) {
    console.error(
      "Get source quotation error:",
      quotationError
    );

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve source quotation"
    });
  }

  sourceQuotation = quotation;
}

return res.json({
  success: true,
  invoice,
  source_quotation: sourceQuotation
});
  
    } catch (error) {
  
      console.error(
        "Get invoice error:",
        error
      );
  
      return res.status(500).json({
        success: false,
        message: "Something went wrong"
      });
  
    }
  
  };
  
  /* =========================================================
   UPDATE INVOICE
   Only pending invoices can be edited
========================================================= */

const updateInvoice = async (req, res) => {

    try {
  
      const userId = req.user.id;
      const invoiceId = req.params.id;

      const access = await checkInvoiceAccess(userId);

      if (!access.allowed) {
        return res.status(403).json({
          success: false,
          message: access.message
        });
      }
  
      const {
        client_id,
        items,
        discount = 0,
        tax_rate,
        notes = null,
        terms = null
      } = req.body;
  
  
      /* =====================================================
         GET EXISTING INVOICE
      ===================================================== */
  
      const {
        data: existingInvoice,
        error: invoiceError
      } = await supabaseAdmin
        .from("invoices")
        .select("*")
        .eq("id", invoiceId)
        .eq("user_id", userId)
        .single();
  
  
      if (invoiceError || !existingInvoice) {
  
        return res.status(404).json({
          success: false,
          message: "Invoice not found"
        });
  
      }
  
  
      /* =====================================================
         PAYMENT STATUS LOCK
      ===================================================== */
  
      if (existingInvoice.payment_status !== "pending") {
  
        return res.status(400).json({
          success: false,
          message:
            "Only pending invoices can be edited"
        });
  
      }
  
  
      /* =====================================================
         VALIDATE ITEMS
      ===================================================== */
  
      if (!Array.isArray(items) || items.length === 0) {
  
        return res.status(400).json({
          success: false,
          message: "At least one item is required"
        });
  
      }
  
  
      const itemIds =
        items.map(item => item.item_id);
  
  
      if (itemIds.some(id => !id)) {
  
        return res.status(400).json({
          success: false,
          message:
            "Each invoice item must contain an item_id"
        });
  
      }
  
  
      /* =====================================================
         GET BUSINESS SETTINGS
      ===================================================== */
  
      const {
        data: settings,
        error: settingsError
      } = await supabaseAdmin
        .from("settings")
        .select("*")
        .eq("user_id", userId)
        .single();
  
  
      if (settingsError || !settings) {
  
        return res.status(400).json({
          success: false,
          message:
            "Business settings could not be found"
        });
  
      }
  
  
      /* =====================================================
         GET CLIENT
      ===================================================== */
  
      let client = null;
  
  
      if (client_id) {
  
        const {
          data: clientData,
          error: clientError
        } = await supabaseAdmin
          .from("clients")
          .select("*")
          .eq("id", client_id)
          .eq("user_id", userId)
          .single();
  
  
        if (clientError || !clientData) {
  
          return res.status(404).json({
            success: false,
            message: "Client not found"
          });
  
        }
  
        client = clientData;
  
      }
  
  
      /* =====================================================
         GET ITEMS
      ===================================================== */
  
      const {
        data: databaseItems,
        error: itemsError
      } = await supabaseAdmin
        .from("items")
        .select("*")
        .eq("user_id", userId)
        .in("id", itemIds);
  
  
      if (itemsError) {
  
        console.error(
          "Get invoice items error:",
          itemsError
        );
  
        return res.status(500).json({
          success: false,
          message:
            "Unable to load invoice items"
        });
  
      }
  
  
      /* =====================================================
         VERIFY ITEMS
      ===================================================== */
  
      if (
        databaseItems.length !==
        new Set(itemIds).size
      ) {
  
        return res.status(400).json({
          success: false,
          message:
            "One or more selected items could not be found"
        });
  
      }
  
  
      /* =====================================================
         CREATE NEW ITEM SNAPSHOTS
      ===================================================== */
  
      const itemSnapshots = [];
  
  
      for (const requestedItem of items) {
  
        const databaseItem =
          databaseItems.find(
            item =>
              item.id === requestedItem.item_id
          );
  
  
        const quantity =
          Number(requestedItem.quantity);
  
  
        if (
          !Number.isFinite(quantity) ||
          quantity <= 0
        ) {
  
          return res.status(400).json({
            success: false,
            message:
              `Invalid quantity for ${databaseItem.name}`
          });
  
        }
  
  
        
        const unitPrice =
          requestedItem.unit_price !== undefined
            ? Number(requestedItem.unit_price)
            : Number(databaseItem.price)

        if (!Number.isFinite(unitPrice) || unitPrice < 0) {
          return res.status(400).json({
            success: false,
            message: `Invalid unit price for ${databaseItem.name}`
          })
        }

        const lineTotal = quantity * unitPrice

  
  
        itemSnapshots.push({
  
          item_id:
            databaseItem.id,
  
          name:
            databaseItem.name,
  
          description:
            databaseItem.description,
  
          unit:
            databaseItem.unit,
  
          sku:
            databaseItem.sku,
  
          quantity,
  
          unit_price:
            Number(unitPrice.toFixed(2)),
  
          line_total:
            Number(lineTotal.toFixed(2))
  
        });
  
      }
  
  
      /* =====================================================
         CALCULATE TOTALS
      ===================================================== */
  
      const totals =
        calculateDocumentTotals({
  
          items: itemSnapshots,
  
          discount,
  
          taxRate:
            tax_rate !== undefined
              ? tax_rate
              : settings.default_tax_rate
  
        });
  
  
      /* =====================================================
         UPDATE INVOICE
      ===================================================== */
  
      const {
        data: invoice,
        error: updateError
      } = await supabaseAdmin
        .from("invoices")
        .update({
  
          client_name:
            client
              ? client.name
              : "Walk-in Customer",
  
          client_phone:
            client
              ? client.phone
              : null,
  
          client_email:
            client
              ? client.email
              : null,
  
          client_address:
            client
              ? client.address
              : null,
  
          client_tax_pin:
            client
              ? client.tax_pin
              : null,
  
          items:
            itemSnapshots,
  
          subtotal:
            totals.subtotal,
  
          discount:
            totals.discount,
  
          tax_rate:
            totals.taxRate,
  
          tax_amount:
            totals.taxAmount,
  
          total:
            totals.total,
  
          notes,
  
          terms
  
        })
        .eq("id", invoiceId)
        .eq("user_id", userId)
        .select()
        .single();
  
  
      if (updateError) {
  
        console.error(
          "Update invoice error:",
          updateError
        );
  
        return res.status(500).json({
          success: false,
          message:
            "Unable to update invoice"
        });
  
      }
  
  
      return res.json({
  
        success: true,
  
        message:
          "Invoice updated successfully",
  
        invoice
  
      });
  
  
    } catch (error) {
  
      console.error(
        "Update invoice error:",
        error
      );
  
      return res.status(500).json({
  
        success: false,
  
        message:
          error.message ||
          "Something went wrong while updating the invoice"
  
      });
  
    }
  
  };
  
  
  /* =========================================================
     DELETE INVOICE
     Only pending invoices can be deleted
  ========================================================= */
  
  const deleteInvoice = async (req, res) => {
  
    try {
  
      const userId = req.user.id;
      const invoiceId = req.params.id;

      const access = await checkInvoiceAccess(userId);

        if (!access.allowed) {
          return res.status(403).json({
            success: false,
            message: access.message
          });
        }
  
  
      /* =====================================================
         GET EXISTING INVOICE
      ===================================================== */
  
      const {
        data: invoice,
        error: invoiceError
      } = await supabaseAdmin
        .from("invoices")
        .select("id, payment_status")
        .eq("id", invoiceId)
        .eq("user_id", userId)
        .single();
  
  
      if (invoiceError || !invoice) {
  
        return res.status(404).json({
          success: false,
          message: "Invoice not found"
        });
  
      }
  
  
      /* =====================================================
         PAYMENT STATUS LOCK
      ===================================================== */
  
      if (invoice.payment_status !== "pending") {
  
        return res.status(400).json({
          success: false,
          message:
            "Only pending invoices can be deleted"
        });
  
      }
  
  
      /* =====================================================
         DELETE
      ===================================================== */
  
      const {
        error: deleteError
      } = await supabaseAdmin
        .from("invoices")
        .delete()
        .eq("id", invoiceId)
        .eq("user_id", userId);
  
  
      if (deleteError) {
  
        console.error(
          "Delete invoice error:",
          deleteError
        );
  
        return res.status(500).json({
          success: false,
          message:
            "Unable to delete invoice"
        });
  
      }
  
  
      return res.json({
  
        success: true,
  
        message:
          "Invoice deleted successfully"
  
      });
  
  
    } catch (error) {
  
      console.error(
        "Delete invoice error:",
        error
      );
  
      return res.status(500).json({
  
        success: false,
  
        message:
          "Something went wrong while deleting the invoice"
  
      });
  
    }
  
  };

  /* =========================================================
     EXPORT
  ========================================================= */
  
module.exports = {
  createInvoice,
  getInvoices,
  getInvoiceById,
  updateInvoice,
  deleteInvoice
};