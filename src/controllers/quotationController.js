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
    quotationTemplate
  } = require("../services/pdf/templates/quotationTemplate");
  
  const {
    sendInvoiceEmail
  } = require("../services/emailService");


  /* =========================================================
   CHECK QUOTATION SUBSCRIPTION ACCESS
========================================================= */

const checkQuotationAccess = async (userId) => {
  try {
    const subscription = await getUserSubscription(userId);
    const plan = getEffectivePlan(subscription);

    if (plan === "expired") {
      return {
        allowed: false,
        message:
          "Your trial or subscription has expired. Existing quotations remain available in read-only mode."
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
     CREATE QUOTATION
  ========================================================= */
  
  const createQuotation = async (req, res) => {
  
    try {
  
      const userId = req.user.id;

      const access = await checkQuotationAccess(userId);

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
        valid_until = null,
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
            "Business settings must be completed before creating a quotation"
        });
  
      }
  
  
      if (!settings.business_name) {
  
        return res.status(400).json({
          success: false,
          message:
            "Business name is required before creating a quotation"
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
         GET ITEMS FROM DATABASE
      ===================================================== */
  
      const itemIds =
        items.map(item => item.item_id);
  
  
      if (
        itemIds.some(id => !id)
      ) {
  
        return res.status(400).json({
          success: false,
          message:
            "Each quotation item must contain an item_id"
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
          "Get quotation items error:",
          itemsError
        );
  
        return res.status(500).json({
          success: false,
          message:
            "Unable to load quotation items"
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
          Number(databaseItem.price);
  
  
        const lineTotal =
          quantity * unitPrice;
  
  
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
  
          items:
            itemSnapshots,
  
          discount,
  
          taxRate:
            tax_rate !== undefined
              ? tax_rate
              : settings.default_tax_rate
  
        });
  
  
      /* =====================================================
         GET NEXT QUOTATION NUMBER
      ===================================================== */
  
      const {
        data: sequenceData,
        error: sequenceError
      } = await supabaseAdmin
        .rpc(
          "get_next_document_number",
          {
            p_user_id: userId,
            p_document_type: "quotation"
          }
        );
  
  
      if (sequenceError) {
  
        console.error(
          "Quotation number error:",
          sequenceError
        );
  
        return res.status(500).json({
          success: false,
          message:
            "Unable to generate quotation number"
        });
  
      }
  
  
      /* =====================================================
         BUILD QUOTATION NUMBER
      ===================================================== */
  
      const quotationNumber =
        `${settings.quotation_prefix}-${String(sequenceData).padStart(5, "0")}`;
  
  
      /* =====================================================
         SAVE QUOTATION SNAPSHOT
      ===================================================== */
  
      const {
        data: quotation,
        error: quotationError
      } = await supabaseAdmin
        .from("quotations")
        .insert({
  
          user_id:
            userId,
  
          quotation_number:
            quotationNumber,
  
          valid_until,
  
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
        .select()
        .single();
  
  
        if (quotationError) {
          console.error("Create quotation error:", quotationError);
        
          return res.status(500).json({
            success: false,
            message: "Unable to create quotation"
          });
        }
        
        // =====================================================
        // SEND QUOTATION EMAIL (OPTIONAL)
        // =====================================================
        
        let emailStatus = {
          requested: Boolean(send_email),
          sent: false,
          message: null
        };
        
        if (send_email) {
          try {
            if (!quotation.client_email) {
              throw new Error("Customer email address is missing.");
            }
        
            const html = quotationTemplate(quotation);
            const pdfBuffer = await generatePdf(html);
        
            await sendInvoiceEmail({
              to: quotation.client_email,
              invoiceNumber: quotation.quotation_number,
              customerName: quotation.client_name,
              businessName: quotation.business_name,
              pdfBuffer,
              documentType: "Quotation"
            });
        
            emailStatus.sent = true;
            emailStatus.message = "Quotation emailed successfully.";
        
          } catch (emailError) {
            console.error("Quotation email failed:", emailError);
        
            emailStatus.message =
              emailError.message ||
              "Quotation saved successfully, but the email could not be sent.";
          }
        }
        
        return res.status(201).json({
          success: true,
          message: "Quotation created successfully",
          quotation,
          email: emailStatus
        });
  
  
      /* =====================================================
         SUCCESS
      ===================================================== */
  
      return res.status(201).json({
  
        success: true,
  
        message:
          "Quotation created successfully",
  
        quotation
  
      });
  
  
    } catch (error) {
  
      console.error(
        "Create quotation error:",
        error
      );
  
      return res.status(500).json({
  
        success: false,
  
        message:
          error.message ||
          "Something went wrong while creating the quotation"
  
      });
  
    }
  
  };
  
  /* =========================================================
   GET ALL QUOTATIONS
========================================================= */

const getQuotations = async (req, res) => {

    try {
  
      const userId = req.user.id;
  
      const {
        data: quotations,
        error
      } = await supabaseAdmin
        .from("quotations")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", {
          ascending: false
        });
  
  
      if (error) {
  
        console.error(
          "Get quotations error:",
          error
        );
  
        return res.status(500).json({
          success: false,
          message: "Unable to retrieve quotations"
        });
  
      }
  
  
      return res.json({
  
        success: true,
  
        quotations
  
      });
  
    } catch (error) {
  
      console.error(
        "Get quotations error:",
        error
      );
  
      return res.status(500).json({
        success: false,
        message: "Something went wrong"
      });
  
    }
  
  };
  
  
  /* =========================================================
     GET SINGLE QUOTATION
  ========================================================= */
  
  const getQuotationById = async (req, res) => {
  
    try {
  
      const userId = req.user.id;
  
      const quotationId =
        req.params.id;
  
  
      const {
        data: quotation,
        error
      } = await supabaseAdmin
        .from("quotations")
        .select("*")
        .eq("id", quotationId)
        .eq("user_id", userId)
        .single();
  
  
      if (error) {
  
        if (error.code === "PGRST116") {
  
          return res.status(404).json({
            success: false,
            message: "Quotation not found"
          });
  
        }
  
  
        console.error(
          "Get quotation error:",
          error
        );
  
        return res.status(500).json({
          success: false,
          message: "Unable to retrieve quotation"
        });
  
      }
  
  
     
let convertedInvoice = null;

if (quotation.converted_invoice_id) {
  const {
    data: invoice,
    error: invoiceError
  } = await supabaseAdmin
    .from("invoices")
    .select(`
      id,
      invoice_number,
      invoice_date,
      client_name,
      total,
      payment_status
    `)
    .eq("id", quotation.converted_invoice_id)
    .eq("user_id", userId)
    .maybeSingle();

  if (invoiceError) {
    console.error(
      "Get converted invoice error:",
      invoiceError
    );

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve converted invoice"
    });
  }

  convertedInvoice = invoice;
}

return res.json({
  success: true,
  quotation,
  converted_invoice: convertedInvoice
});

  
    } catch (error) {
  
      console.error(
        "Get quotation error:",
        error
      );
  
      return res.status(500).json({
        success: false,
        message: "Something went wrong"
      });
  
    }
  
  };
  
  
  /* =========================================================
   CONVERT QUOTATION TO INVOICE
========================================================= */

const convertQuotationToInvoice = async (req, res) => {

    try {
  
      const userId = req.user.id;

      const access = await checkQuotationAccess(userId);

      if (!access.allowed) {
        return res.status(403).json({
          success: false,
          message: access.message
        });
      }
      const quotationId = req.params.id;
  
  
      /* =====================================================
         GET QUOTATION
      ===================================================== */
  
      const {
        data: quotation,
        error: quotationError
      } = await supabaseAdmin
        .from("quotations")
        .select("*")
        .eq("id", quotationId)
        .eq("user_id", userId)
        .single();
  
  
      if (quotationError || !quotation) {
  
        return res.status(404).json({
          success: false,
          message: "Quotation not found"
        });
  
      }
  
  
      /* =====================================================
         CHECK STATUS
      ===================================================== */
  
      if (!["pending", "accepted"].includes(quotation.status)) {
        return res.status(400).json({
          success: false,
          message:
            "Only pending or accepted quotations can be converted"
        });
      }
  
  
      /* =====================================================
         CHECK ALREADY CONVERTED
      ===================================================== */
  
      if (quotation.is_converted) {
  
        return res.status(400).json({
          success: false,
          message:
            "Quotation has already been converted"
        });
  
      }
  
  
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
            "Business settings not found"
        });
  
      }
  
  
      /* =====================================================
         BUILD INVOICE NUMBER
      ===================================================== */
  
      const invoiceNumber =
        `${settings.invoice_prefix}-${String(sequenceData).padStart(5, "0")}`;
  
  
      /* =====================================================
         CREATE INVOICE FROM QUOTATION SNAPSHOT
      ===================================================== */
  
      const {
        data: invoice,
        error: invoiceError
      } = await supabaseAdmin
        .from("invoices")
        .insert({
  
          user_id:
            userId,

            quotation_id: 
            quotationId,
  
          invoice_number:
            invoiceNumber,
  
          business_name:
            quotation.business_name,
  
          business_phone:
            quotation.business_phone,
  
          business_email:
            quotation.business_email,
  
          business_address:
            quotation.business_address,
  
          business_tax_pin:
            quotation.business_tax_pin,
  
          business_logo:
            quotation.business_logo,
  
          client_name:
            quotation.client_name,
  
          client_phone:
            quotation.client_phone,
  
          client_email:
            quotation.client_email,
  
          client_address:
            quotation.client_address,
  
          client_tax_pin:
            quotation.client_tax_pin,
  
          items:
            quotation.items,
  
          subtotal:
            quotation.subtotal,
  
          discount:
            quotation.discount,
  
          tax_rate:
            quotation.tax_rate,
  
          tax_amount:
            quotation.tax_amount,
  
          total:
            quotation.total,
  
          notes:
            quotation.notes,
  
          terms:
            quotation.terms,
  
          payment_status:
            "pending"
  
        })
        .select()
        .single();
  
  
      if (invoiceError) {
  
        console.error(
          "Convert quotation invoice error:",
          invoiceError
        );
  
        return res.status(500).json({
          success: false,
          message:
            "Unable to create invoice from quotation"
        });
  
      }
  
  
      /* =====================================================
         MARK QUOTATION AS CONVERTED
      ===================================================== */
  
      const {
        data: updatedQuotation,
        error: updateError
      } = await supabaseAdmin
        .from("quotations")
        .update({
  
          is_converted:
            true,
  
          converted_invoice_id:
            invoice.id,
  
          status:
            "accepted"
  
        })
        .eq("id", quotationId)
        .eq("user_id", userId)
        .select()
        .single();
  
  
      if (updateError) {
  
        console.error(
          "Update quotation conversion error:",
          updateError
        );
  
        return res.status(500).json({
          success: false,
          message:
            "Invoice created but quotation could not be updated"
        });
  
      }
  
  
      /* =====================================================
         SUCCESS
      ===================================================== */
  
      return res.status(201).json({
  
        success: true,
  
        message:
          "Quotation converted to invoice successfully",
  
        quotation:
          updatedQuotation,
  
        invoice
  
      });
  
  
    } catch (error) {
  
      console.error(
        "Convert quotation error:",
        error
      );
  
      return res.status(500).json({
  
        success: false,
  
        message:
          error.message ||
          "Something went wrong while converting quotation"
  
      });
  
    }
  
  };


  
/* =========================================================
   UPDATE QUOTATION STATUS
========================================================= */

const updateQuotationStatus = async (req, res) => {
  try {
    const userId = req.user.id;

    const access = await checkQuotationAccess(userId);

      if (!access.allowed) {
        return res.status(403).json({
          success: false,
          message: access.message
        });
      }
    const quotationId = req.params.id;

    const { status } = req.body;

    // Only accept or reject actions are allowed here.
    if (!["accepted", "rejected"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Status must be accepted or rejected"
      });
    }

    // Retrieve the quotation belonging to this user.
    const {
      data: quotation,
      error: quotationError
    } = await supabaseAdmin
      .from("quotations")
      .select("id, status, is_converted")
      .eq("id", quotationId)
      .eq("user_id", userId)
      .single();

    if (quotationError || !quotation) {
      return res.status(404).json({
        success: false,
        message: "Quotation not found"
      });
    }

    // Only pending quotations can have their decision changed.
    if (quotation.status !== "pending") {
      return res.status(400).json({
        success: false,
        message: "Only pending quotations can be accepted or rejected"
      });
    }

    if (quotation.is_converted) {
      return res.status(400).json({
        success: false,
        message: "A converted quotation cannot be changed"
      });
    }

    const {
      data: updatedQuotation,
      error: updateError
    } = await supabaseAdmin
      .from("quotations")
      .update({
        status,
        updated_at: new Date().toISOString()
      })
      .eq("id", quotationId)
      .eq("user_id", userId)
      .eq("status", "pending")
      .eq("is_converted", false)
      .select()
      .single();

    if (updateError || !updatedQuotation) {
      console.error("Update quotation status error:", updateError);

      return res.status(500).json({
        success: false,
        message: "Unable to update quotation status"
      });
    }

    return res.json({
      success: true,
      message: `Quotation marked as ${status}`,
      quotation: updatedQuotation
    });
  } catch (error) {
    console.error("Update quotation status error:", error);

    return res.status(500).json({
      success: false,
      message: error.message || "Something went wrong"
    });
  }
};



  /* =========================================================
   UPDATE QUOTATION
========================================================= */

const updateQuotation = async (req, res) => {

    try {
  
      const userId = req.user.id;
      const quotationId = req.params.id;

      const access = await checkQuotationAccess(userId);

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
        valid_until,
        notes = null,
        terms = null
      } = req.body;
  
  
      /* =====================================================
         GET EXISTING QUOTATION
      ===================================================== */
  
      const {
        data: existingQuotation,
        error: quotationError
      } = await supabaseAdmin
        .from("quotations")
        .select("*")
        .eq("id", quotationId)
        .eq("user_id", userId)
        .single();
  
  
      if (quotationError || !existingQuotation) {
  
        return res.status(404).json({
          success: false,
          message: "Quotation not found"
        });
  
      }
  
  
      /* =====================================================
         ONLY PENDING QUOTATIONS CAN BE UPDATED
      ===================================================== */
  
      if (existingQuotation.status !== "pending") {
  
        return res.status(400).json({
          success: false,
          message:
            "Only pending quotations can be updated"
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
         GET ITEMS FROM DATABASE
      ===================================================== */
  
      const itemIds =
        items.map(item => item.item_id);
  
  
      if (
        itemIds.some(id => !id)
      ) {
  
        return res.status(400).json({
          success: false,
          message:
            "Each quotation item must contain an item_id"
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
          "Get quotation items error:",
          itemsError
        );
  
        return res.status(500).json({
          success: false,
          message:
            "Unable to load quotation items"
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
          Number(databaseItem.price);
  
  
        const lineTotal =
          quantity * unitPrice;
  
  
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
  
          items:
            itemSnapshots,
  
          discount,
  
          taxRate:
            tax_rate !== undefined
              ? tax_rate
              : existingQuotation.tax_rate
  
        });
  
  
      /* =====================================================
         UPDATE QUOTATION
      ===================================================== */
  
      const {
        data: quotation,
        error: updateError
      } = await supabaseAdmin
        .from("quotations")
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
  
          valid_until,
  
          notes,
  
          terms,
  
          updated_at:
            new Date().toISOString()
  
        })
        .eq("id", quotationId)
        .eq("user_id", userId)
        .select()
        .single();
  
  
      if (updateError) {
  
        console.error(
          "Update quotation error:",
          updateError
        );
  
        return res.status(500).json({
          success: false,
          message:
            "Unable to update quotation"
        });
  
      }
  
  
      /* =====================================================
         SUCCESS
      ===================================================== */
  
      return res.json({
  
        success: true,
  
        message:
          "Quotation updated successfully",
  
        quotation
  
      });
  
  
    } catch (error) {
  
      console.error(
        "Update quotation error:",
        error
      );
  
      return res.status(500).json({
  
        success: false,
  
        message:
          error.message ||
          "Something went wrong while updating quotation"
  
      });
  
    }
  
  };

  /* =========================================================
   DELETE QUOTATION
========================================================= */

const deleteQuotation = async (req, res) => {

    try {
  
      const userId = req.user.id;
      const quotationId = req.params.id;

      const access = await checkQuotationAccess(userId);

        if (!access.allowed) {
          return res.status(403).json({
            success: false,
            message: access.message
          });
        }
  
      /* =====================================================
         GET EXISTING QUOTATION
      ===================================================== */
  
      const {
        data: quotation,
        error: quotationError
      } = await supabaseAdmin
        .from("quotations")
        .select("id, status, is_converted")
        .eq("id", quotationId)
        .eq("user_id", userId)
        .single();
  
  
      if (quotationError || !quotation) {
  
        return res.status(404).json({
          success: false,
          message: "Quotation not found"
        });
  
      }
  
  
      /* =====================================================
         ONLY PENDING QUOTATIONS CAN BE DELETED
      ===================================================== */
  
      if (quotation.status !== "pending") {
  
        return res.status(400).json({
          success: false,
          message:
            "Only pending quotations can be deleted"
        });
  
      }
  
  
      /* =====================================================
         EXTRA CONVERSION PROTECTION
      ===================================================== */
  
      if (quotation.is_converted) {
  
        return res.status(400).json({
          success: false,
          message:
            "Converted quotations cannot be deleted"
        });
  
      }
  
  
      /* =====================================================
         DELETE
      ===================================================== */
  
      const {
        error: deleteError
      } = await supabaseAdmin
        .from("quotations")
        .delete()
        .eq("id", quotationId)
        .eq("user_id", userId);
  
  
      if (deleteError) {
  
        console.error(
          "Delete quotation error:",
          deleteError
        );
  
        return res.status(500).json({
          success: false,
          message:
            "Unable to delete quotation"
        });
  
      }
  
  
      /* =====================================================
         SUCCESS
      ===================================================== */
  
      return res.json({
  
        success: true,
  
        message:
          "Quotation deleted successfully"
  
      });
  
  
    } catch (error) {
  
      console.error(
        "Delete quotation error:",
        error
      );
  
      return res.status(500).json({
  
        success: false,
  
        message:
          "Something went wrong while deleting quotation"
  
      });
  
    }
  
  };

  /* =========================================================
     EXPORT
  ========================================================= */
  
  module.exports = {
  
    createQuotation,
  
    getQuotations,
  
    getQuotationById,
    convertQuotationToInvoice,
    updateQuotationStatus,
    updateQuotation,
  deleteQuotation
  
  };
