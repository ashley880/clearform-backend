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
    proformaTemplate
  } = require("../services/pdf/templates/proformaTemplate");
  
  const {
    sendInvoiceEmail
  } = require("../services/emailService");


  /* =========================================================
   CHECK PROFORMA SUBSCRIPTION ACCESS
========================================================= */

const checkProformaAccess = async (userId) => {
  try {
    const subscription = await getUserSubscription(userId);
    const plan = getEffectivePlan(subscription);

    if (plan === "expired") {
      return {
        allowed: false,
        message: "Your trial or subscription has expired. Existing proformas remain available in read-only mode."
      };
    }

    if (!["business", "premium"].includes(plan)) {
      return {
        allowed: false,
        message: "Proformas are available on Business and Premium plans. Upgrade to continue."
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
     CREATE PROFORMA
  ========================================================= */
  
  const createProforma = async (req, res) => {
  
    try {
  
      const userId = req.user.id;


      const access = await checkProformaAccess(userId);

if (!access.allowed) {
  return res.status(403).json({
    success: false,
    message: access.message
  });
}
  
            const {
              client_id,
              customer = {},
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
            "Business settings must be completed before creating a proforma"
        });
  
      }
  
  
      if (!settings.business_name) {
  
        return res.status(400).json({
          success: false,
          message:
            "Business name is required before creating a proforma"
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
  
      // Validate manual customer details when no saved client is selected.
if (!client_id && !customer.name?.trim()) {
  return res.status(400).json({
    success: false,
    message: "Customer name is required"
  });
}
  
      /* =====================================================
         GET ITEMS
      ===================================================== */
  
      const itemIds =
        items.map(item => item.item_id);
  
  
      if (
        itemIds.some(id => !id)
      ) {
  
        return res.status(400).json({
          success: false,
          message:
            "Each proforma item must contain an item_id"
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
          "Get proforma items error:",
          itemsError
        );
  
        return res.status(500).json({
          success: false,
          message:
            "Unable to load proforma items"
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
        requestedItem.unit_price !== undefined &&
        requestedItem.unit_price !== null
          ? Number(requestedItem.unit_price)
          : Number(databaseItem.price);
      
      if (!Number.isFinite(unitPrice) || unitPrice < 0) {
        return res.status(400).json({
          success: false,
          message: `Invalid unit price for ${databaseItem.name}`
        });
      }
      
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
         GET NEXT PROFORMA NUMBER
      ===================================================== */
  
      const {
        data: sequenceData,
        error: sequenceError
      } = await supabaseAdmin
        .rpc(
          "get_next_document_number",
          {
            p_user_id: userId,
            p_document_type: "proforma"
          }
        );
  
  
      if (sequenceError) {
  
        console.error(
          "Proforma number error:",
          sequenceError
        );
  
        return res.status(500).json({
          success: false,
          message:
            "Unable to generate proforma number"
        });
  
      }
  
  
      /* =====================================================
         BUILD PROFORMA NUMBER
      ===================================================== */
  
      const proformaNumber =
        `${settings.proforma_prefix}-${String(sequenceData).padStart(5, "0")}`;
  
  
      /* =====================================================
         SAVE PROFORMA
      ===================================================== */
  
      const {
        data: proforma,
        error: proformaError
      } = await supabaseAdmin
        .from("proformas")
        .insert({
  
          user_id:
            userId,
  
          proforma_number:
            proformaNumber,
  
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
              : customer.name.trim(),
          
          client_phone:
            client
              ? client.phone
              : (customer.phone?.trim() || null),
          
          client_email:
            client
              ? client.email
              : (customer.email?.trim() || null),
          
          client_address:
            client
              ? client.address
              : (customer.address?.trim() || null),
          
          client_tax_pin:
            client
              ? client.tax_pin
              : (customer.tax_pin?.trim() || null),
  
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
  
          is_converted:
            false,
  
          status:
            "pending"
  
        })
        .select()
        .single();
  
  
        if (proformaError) {
          console.error("Create proforma error:", proformaError);
        
          return res.status(500).json({
            success: false,
            message: "Unable to create proforma"
          });
        }
        
        // =====================================================
        // SEND PROFORMA EMAIL (OPTIONAL)
        // =====================================================
        
        let emailStatus = {
          requested: Boolean(send_email),
          sent: false,
          message: null
        };
        
        if (send_email) {
          try {
            if (!proforma.client_email) {
              throw new Error("Customer email address is missing.");
            }
        
            const html = proformaTemplate(proforma);
            const pdfBuffer = await generatePdf(html);
        
            await sendInvoiceEmail({
              to: proforma.client_email,
              invoiceNumber: proforma.proforma_number,
              customerName: proforma.client_name,
              businessName: proforma.business_name,
              pdfBuffer,
              documentType: "Proforma"
            });
        
            emailStatus.sent = true;
            emailStatus.message = "Proforma emailed successfully.";
        
          } catch (emailError) {
            console.error("Proforma email failed:", emailError);
        
            emailStatus.message =
              emailError.message ||
              "Proforma saved successfully, but the email could not be sent.";
          }
        }
        
        return res.status(201).json({
          success: true,
          message: "Proforma created successfully",
          proforma,
          email: emailStatus
        });
  
      /* =====================================================
         SUCCESS
      ===================================================== */
  
      return res.status(201).json({
  
        success: true,
  
        message:
          "Proforma created successfully",
  
        proforma
  
      });
  
  
    } catch (error) {
  
      console.error(
        "Create proforma error:",
        error
      );
  
      return res.status(500).json({
  
        success: false,
  
        message:
          error.message ||
          "Something went wrong while creating the proforma"
  
      });
  
    }
  
  };
  
  
  /* =========================================================
     GET ALL PROFORMAS
  ========================================================= */
  
  const getProformas = async (req, res) => {
  
    try {
  
      const userId = req.user.id;
  
  
      const {
        data: proformas,
        error
      } = await supabaseAdmin
        .from("proformas")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", {
          ascending: false
        });
  
  
      if (error) {
  
        console.error(
          "Get proformas error:",
          error
        );
  
        return res.status(500).json({
          success: false,
          message:
            "Unable to retrieve proformas"
        });
  
      }
  
  
      return res.json({
  
        success: true,
  
        proformas
  
      });
  
  
    } catch (error) {
  
      console.error(
        "Get proformas error:",
        error
      );
  
      return res.status(500).json({
  
        success: false,
  
        message:
          "Something went wrong"
  
      });
  
    }
  
  };
  
  
  /* =========================================================
     GET SINGLE PROFORMA
  ========================================================= */
  
  const getProformaById = async (req, res) => {
  
    try {
  
      const userId = req.user.id;
      const proformaId = req.params.id;
  
  
      const {
        data: proforma,
        error
      } = await supabaseAdmin
        .from("proformas")
        .select("*")
        .eq("id", proformaId)
        .eq("user_id", userId)
        .single();
  
  
      if (error) {
  
        if (error.code === "PGRST116") {
  
          return res.status(404).json({
            success: false,
            message:
              "Proforma not found"
          });
  
        }
  
  
        console.error(
          "Get proforma error:",
          error
        );
  
        return res.status(500).json({
          success: false,
          message:
            "Unable to retrieve proforma"
        });
  
      }
  
  
      return res.json({
  
        success: true,
  
        proforma
  
      });
  
  
    } catch (error) {
  
      console.error(
        "Get proforma error:",
        error
      );
  
      return res.status(500).json({
  
        success: false,
  
        message:
          "Something went wrong"
  
      });
  
    }
  
  };
  
  
  /* =========================================================
   CONVERT PROFORMA TO INVOICE
========================================================= */

const convertProformaToInvoice = async (req, res) => {

    try {
  
      const userId = req.user.id;

      const access = await checkProformaAccess(userId);

if (!access.allowed) {
  return res.status(403).json({
    success: false,
    message: access.message
  });
}

      const proformaId = req.params.id;
  
  
      /* =====================================================
         GET PROFORMA
      ===================================================== */
  
      const {
        data: proforma,
        error: proformaError
      } = await supabaseAdmin
        .from("proformas")
        .select("*")
        .eq("id", proformaId)
        .eq("user_id", userId)
        .single();
  
  
      if (proformaError || !proforma) {
  
        return res.status(404).json({
          success: false,
          message: "Proforma not found"
        });
  
      }
  
  
      /* =====================================================
         PREVENT DUPLICATE CONVERSION
      ===================================================== */
  
      if (
        proforma.is_converted ||
        proforma.status === "converted"
      ) {
  
        return res.status(400).json({
          success: false,
          message:
            "This proforma has already been converted to an invoice"
        });
  
      }
  
  
      /* =====================================================
         ONLY PENDING PROFORMAS CAN BE CONVERTED
      ===================================================== */
  
      if (proforma.status !== "pending") {
  
        return res.status(400).json({
          success: false,
          message:
            "Only pending proformas can be converted"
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
         CREATE INVOICE FROM PROFORMA SNAPSHOT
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
  
          business_name:
            proforma.business_name,
  
          business_phone:
            proforma.business_phone,
  
          business_email:
            proforma.business_email,
  
          business_address:
            proforma.business_address,
  
          business_tax_pin:
            proforma.business_tax_pin,
  
          business_logo:
            proforma.business_logo,
  
          client_name:
            proforma.client_name,
  
          client_phone:
            proforma.client_phone,
  
          client_email:
            proforma.client_email,
  
          client_address:
            proforma.client_address,
  
          client_tax_pin:
            proforma.client_tax_pin,
  
          items:
            proforma.items,
  
          subtotal:
            proforma.subtotal,
  
          discount:
            proforma.discount,
  
          tax_rate:
            proforma.tax_rate,
  
          tax_amount:
            proforma.tax_amount,
  
          total:
            proforma.total,
  
          notes:
            proforma.notes,
  
          terms:
            proforma.terms,
  
          payment_status:
            "pending"
  
        })
        .select()
        .single();
  
  
      if (invoiceError) {
  
        console.error(
          "Create invoice from proforma error:",
          invoiceError
        );
  
        return res.status(500).json({
          success: false,
          message:
            "Unable to create invoice from proforma"
        });
  
      }
  
  
      /* =====================================================
         MARK PROFORMA AS CONVERTED
      ===================================================== */
  
      const {
        data: updatedProforma,
        error: updateError
      } = await supabaseAdmin
        .from("proformas")
        .update({
  
          is_converted:
            true,
  
          converted_invoice_id:
            invoice.id,
  
          status:
            "converted",
  
          updated_at:
            new Date().toISOString()
  
        })
        .eq("id", proformaId)
        .eq("user_id", userId)
        .select()
        .single();
  
  
      if (updateError) {
  
        console.error(
          "Update proforma conversion error:",
          updateError
        );
  
        return res.status(500).json({
          success: false,
          message:
            "Invoice was created but proforma could not be updated"
        });
  
      }
  
  
      /* =====================================================
         SUCCESS
      ===================================================== */
  
      return res.status(201).json({
  
        success: true,
  
        message:
          "Proforma converted to invoice successfully",
  
        proforma:
          updatedProforma,
  
        invoice
  
      });
  
  
    } catch (error) {
  
      console.error(
        "Convert proforma error:",
        error
      );
  
      return res.status(500).json({
  
        success: false,
  
        message:
          error.message ||
          "Something went wrong while converting the proforma"
  
      });
  
    }
  
  };

  /* =========================================================
   UPDATE PROFORMA
========================================================= */

const updateProforma = async (req, res) => {

    try {
  
      const userId = req.user.id;

      const access = await checkProformaAccess(userId);

if (!access.allowed) {
  return res.status(403).json({
    success: false,
    message: access.message
  });
}
      const proformaId = req.params.id;
  
      const {
        client_id,
        customer = {},
        items,
        discount = 0,
        tax_rate,
        notes = null,
        terms = null
      } = req.body;
  
  
      /* =====================================================
         GET EXISTING PROFORMA
      ===================================================== */
  
      const {
        data: existingProforma,
        error: proformaError
      } = await supabaseAdmin
        .from("proformas")
        .select("*")
        .eq("id", proformaId)
        .eq("user_id", userId)
        .single();
  
  
      if (proformaError || !existingProforma) {
  
        return res.status(404).json({
          success: false,
          message: "Proforma not found"
        });
  
      }
  
  
      /* =====================================================
         PREVENT UPDATE AFTER CONVERSION
      ===================================================== */
  
      if (
        existingProforma.is_converted ||
        existingProforma.status === "converted"
      ) {
  
        return res.status(400).json({
          success: false,
          message:
            "Converted proformas cannot be updated"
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
  
      if (!client_id && !customer.name?.trim()) {
        return res.status(400).json({
          success: false,
          message: "Customer name is required"
        });
      }
  
      /* =====================================================
         GET ITEMS FROM DATABASE
      ===================================================== */
  
      const itemIds =
        items.map(item => item.item_id);
  
  
      if (itemIds.some(id => !id)) {
  
        return res.status(400).json({
          success: false,
          message:
            "Each proforma item must contain an item_id"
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
          "Get proforma items error:",
          itemsError
        );
  
        return res.status(500).json({
          success: false,
          message:
            "Unable to load proforma items"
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
         CREATE UPDATED ITEM SNAPSHOTS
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
  requestedItem.unit_price !== undefined &&
  requestedItem.unit_price !== null
    ? Number(requestedItem.unit_price)
    : Number(databaseItem.price);

if (!Number.isFinite(unitPrice) || unitPrice < 0) {
  return res.status(400).json({
    success: false,
    message: `Invalid unit price for ${databaseItem.name}`
  });
}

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
              : existingProforma.tax_rate
  
        });
  
  
      /* =====================================================
         UPDATE PROFORMA
      ===================================================== */
  
      const {
        data: proforma,
        error: updateError
      } = await supabaseAdmin
        .from("proformas")
        .update({
  
          client_name: client
  ? client.name
  : customer.name.trim(),

client_phone: client
  ? client.phone
  : (customer.phone?.trim() || null),

client_email: client
  ? client.email
  : (customer.email?.trim() || null),

client_address: client
  ? client.address
  : (customer.address?.trim() || null),

client_tax_pin: client
  ? client.tax_pin
  : (customer.tax_pin?.trim() || null),
  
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
  
          updated_at:
            new Date().toISOString()
  
        })
        .eq("id", proformaId)
        .eq("user_id", userId)
        .select()
        .single();
  
  
      if (updateError) {
  
        console.error(
          "Update proforma error:",
          updateError
        );
  
        return res.status(500).json({
          success: false,
          message:
            "Unable to update proforma"
        });
  
      }
  
  
      return res.json({
  
        success: true,
  
        message:
          "Proforma updated successfully",
  
        proforma
  
      });
  
  
    } catch (error) {
  
      console.error(
        "Update proforma error:",
        error
      );
  
      return res.status(500).json({
  
        success: false,
  
        message:
          error.message ||
          "Something went wrong while updating the proforma"
  
      });
  
    }
  
  };


  /* =========================================================
   DELETE PROFORMA
========================================================= */

const deleteProforma = async (req, res) => {

    try {
  
      const userId = req.user.id;

      const access = await checkProformaAccess(userId);

if (!access.allowed) {
  return res.status(403).json({
    success: false,
    message: access.message
  });
}
      const proformaId = req.params.id;
  
  
      /* =====================================================
         GET PROFORMA
      ===================================================== */
  
      const {
        data: proforma,
        error: proformaError
      } = await supabaseAdmin
        .from("proformas")
        .select("id, is_converted, status")
        .eq("id", proformaId)
        .eq("user_id", userId)
        .single();
  
  
      if (proformaError || !proforma) {
  
        return res.status(404).json({
          success: false,
          message: "Proforma not found"
        });
  
      }
  
  
      /* =====================================================
         PREVENT DELETE AFTER CONVERSION
      ===================================================== */
  
      if (
        proforma.is_converted ||
        proforma.status === "converted"
      ) {
  
        return res.status(400).json({
          success: false,
          message:
            "Converted proformas cannot be deleted"
        });
  
      }
  
  
      /* =====================================================
         DELETE
      ===================================================== */
  
      const {
        error: deleteError
      } = await supabaseAdmin
        .from("proformas")
        .delete()
        .eq("id", proformaId)
        .eq("user_id", userId);
  
  
      if (deleteError) {
  
        console.error(
          "Delete proforma error:",
          deleteError
        );
  
        return res.status(500).json({
          success: false,
          message:
            "Unable to delete proforma"
        });
  
      }
  
  
      return res.json({
  
        success: true,
  
        message:
          "Proforma deleted successfully"
  
      });
  
  
    } catch (error) {
  
      console.error(
        "Delete proforma error:",
        error
      );
  
      return res.status(500).json({
  
        success: false,
  
        message:
          "Something went wrong"
  
      });
  
    }
  
  };

  /* =========================================================
     EXPORT
  ========================================================= */
  
  module.exports = {
  
    createProforma,
  
    getProformas,
  
    getProformaById,

    updateProforma,
  deleteProforma,

  convertProformaToInvoice
  
  };