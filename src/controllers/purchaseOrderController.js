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

  const { generatePdf } = require("../services/pdf/pdfService");
const { purchaseOrderTemplate } = require("../services/pdf/templates/purchaseOrderTemplate");
const { sendInvoiceEmail } = require("../services/emailService");


  /* CHECK PURCHASE ORDER ACCESS */
const checkPurchaseOrderAccess = async (userId) => {
  try {
    const subscription = await getUserSubscription(userId);
    const plan = getEffectivePlan(subscription);

    if (plan === "expired") {
      return {
        allowed: false,
        message: "Your trial or subscription has expired. Existing purchase orders remain available in read-only mode."
      };
    }

    if (plan !== "premium") {
      return {
        allowed: false,
        message: "Purchase Orders are available on the Premium plan. Upgrade to continue."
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
     CREATE PURCHASE ORDER
  ========================================================= */
  
  const createPurchaseOrder = async (req, res) => {
  
    try {
  
      const userId = req.user.id;

      const access = await checkPurchaseOrderAccess(userId);

        if (!access.allowed) {
          return res.status(403).json({
            success: false,
            message: access.message
          });
        }
  
        const {
          supplier_id,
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
  
  
      if (!supplier_id) {
  
        return res.status(400).json({
          success: false,
          message: "Supplier is required"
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
            "Business settings must be completed before creating a purchase order"
        });
  
      }
  
  
      if (!settings.business_name) {
  
        return res.status(400).json({
          success: false,
          message:
            "Business name is required before creating a purchase order"
        });
  
      }
  
  
      /* =====================================================
         GET SUPPLIER
      ===================================================== */
  
      const {
        data: supplier,
        error: supplierError
      } = await supabaseAdmin
        .from("suppliers")
        .select("*")
        .eq("id", supplier_id)
        .eq("user_id", userId)
        .single();
  
  
      if (supplierError || !supplier) {
  
        return res.status(404).json({
          success: false,
          message: "Supplier not found"
        });
  
      }
  
  
      /* =====================================================
         GET ITEMS
      ===================================================== */
  
      const itemIds =
        items.map(item => item.item_id);
  
  
      if (itemIds.some(id => !id)) {
  
        return res.status(400).json({
          success: false,
          message:
            "Each purchase order item must contain an item_id"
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
          "Get purchase order items error:",
          itemsError
        );
  
        return res.status(500).json({
          success: false,
          message:
            "Unable to load purchase order items"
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
         GET NEXT PURCHASE ORDER NUMBER
      ===================================================== */
  
      const {
        data: sequenceData,
        error: sequenceError
      } = await supabaseAdmin
        .rpc(
          "get_next_document_number",
          {
            p_user_id: userId,
            p_document_type: "purchase_order"
          }
        );
  
  
      if (sequenceError) {
  
        console.error(
          "Purchase order number error:",
          sequenceError
        );
  
        return res.status(500).json({
          success: false,
          message:
            "Unable to generate purchase order number"
        });
  
      }
  
  
      /* =====================================================
         BUILD PURCHASE ORDER NUMBER
      ===================================================== */
  
      const purchaseOrderPrefix =
        settings.purchase_order_prefix ||
        "PO";
  
  
      const purchaseOrderNumber =
        `${purchaseOrderPrefix}-${String(sequenceData).padStart(5, "0")}`;
  
  
      /* =====================================================
         SAVE PURCHASE ORDER
      ===================================================== */
  
      const {
        data: purchaseOrder,
        error: purchaseOrderError
      } = await supabaseAdmin
        .from("purchase_orders")
        .insert({
  
          user_id:
            userId,
  
          purchase_order_number:
            purchaseOrderNumber,
  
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
  
          supplier_id:
            supplier.id,
  
          supplier_name:
            supplier.name,
  
          supplier_phone:
            supplier.phone,
  
          supplier_email:
            supplier.email,
  
          supplier_address:
            supplier.address,
  
          supplier_tax_pin:
            supplier.tax_pin,
  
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
  
          status:
            "pending"
  
        })
        .select()
        .single();
  
  
      if (purchaseOrderError) {
  
        console.error(
          "Create purchase order error:",
          purchaseOrderError
        );
  
        return res.status(500).json({
          success: false,
          message:
            "Unable to create purchase order"
        });
  
      }
  
  
          /* =====================================================
         OPTIONAL EMAIL
      ===================================================== */

      let emailStatus = {
        requested: Boolean(send_email),
        sent: false,
        message: null
      };

      if (send_email) {
        try {
          if (!purchaseOrder.supplier_email) {
            throw new Error("Supplier email address is missing.");
          }

          const html = purchaseOrderTemplate(purchaseOrder);
          const pdfBuffer = await generatePdf(html);

          await sendInvoiceEmail({
            to: purchaseOrder.supplier_email,
            invoiceNumber: purchaseOrder.purchase_order_number,
            customerName: purchaseOrder.supplier_name,
            businessName: purchaseOrder.business_name,
            pdfBuffer,
            documentType: "Purchase Order"
          });

          emailStatus.sent = true;
          emailStatus.message = "Purchase order emailed successfully.";

        } catch (emailError) {
          console.error("Purchase order email failed:", emailError);

          emailStatus.message =
            emailError.message ||
            "Purchase order created, but the email could not be sent.";
        }
      }

      /* =====================================================
         SUCCESS
      ===================================================== */

      return res.status(201).json({
        success: true,
        message: "Purchase order created successfully",
        purchaseOrder,
        email: emailStatus
      });

    } catch (error) {

      console.error("Create purchase order error:", error);

      return res.status(500).json({
        success: false,
        message:
          error.message ||
          "Something went wrong while creating the purchase order"
      });

    }

  };
    
  /* =========================================================
     GET ALL PURCHASE ORDERS
  ========================================================= */
  
  const getPurchaseOrders = async (req, res) => {
  
    try {
  
      const userId = req.user.id;
  
  
      const {
        data: purchaseOrders,
        error
      } = await supabaseAdmin
        .from("purchase_orders")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", {
          ascending: false
        });
  
  
      if (error) {
  
        console.error(
          "Get purchase orders error:",
          error
        );
  
        return res.status(500).json({
          success: false,
          message:
            "Unable to retrieve purchase orders"
        });
  
      }
  
  
      return res.json({
  
        success: true,
  
        purchaseOrders
  
      });
  
  
    } catch (error) {
  
      console.error(
        "Get purchase orders error:",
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
     GET SINGLE PURCHASE ORDER
  ========================================================= */
  
  const getPurchaseOrderById = async (req, res) => {
  
    try {
  
      const userId = req.user.id;
  
      const purchaseOrderId =
        req.params.id;
  
  
      const {
        data: purchaseOrder,
        error
      } = await supabaseAdmin
        .from("purchase_orders")
        .select("*")
        .eq("id", purchaseOrderId)
        .eq("user_id", userId)
        .single();
  
  
      if (error) {
  
        if (error.code === "PGRST116") {
  
          return res.status(404).json({
  
            success: false,
  
            message:
              "Purchase order not found"
  
          });
  
        }
  
  
        console.error(
          "Get purchase order error:",
          error
        );
  
        return res.status(500).json({
  
          success: false,
  
          message:
            "Unable to retrieve purchase order"
  
        });
  
      }
  
  
      return res.json({
  
        success: true,
  
        purchaseOrder
  
      });
  
  
    } catch (error) {
  
      console.error(
        "Get purchase order error:",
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
     UPDATE PURCHASE ORDER
  ========================================================= */
  
  const updatePurchaseOrder = async (req, res) => {
  
    try {
  
      const userId = req.user.id;

      const access = await checkPurchaseOrderAccess(userId);

        if (!access.allowed) {
          return res.status(403).json({
            success: false,
            message: access.message
          });
        }
  
      const purchaseOrderId =
        req.params.id;
  
  
      const {
        supplier_id,
        items,
        discount = 0,
        tax_rate,
        notes = null,
        terms = null
      } = req.body;
  
  
      /* =====================================================
         GET EXISTING PURCHASE ORDER
      ===================================================== */
  
      const {
        data: existingPurchaseOrder,
        error: purchaseOrderError
      } = await supabaseAdmin
        .from("purchase_orders")
        .select("*")
        .eq("id", purchaseOrderId)
        .eq("user_id", userId)
        .single();
  
  
      if (
        purchaseOrderError ||
        !existingPurchaseOrder
      ) {
  
        return res.status(404).json({
  
          success: false,
  
          message:
            "Purchase order not found"
  
        });
  
      }
  
  
      /* =====================================================
         VALIDATE ITEMS
      ===================================================== */
  
      if (
        !Array.isArray(items) ||
        items.length === 0
      ) {
  
        return res.status(400).json({
  
          success: false,
  
          message:
            "At least one item is required"
  
        });
  
      }
  
  
      if (!supplier_id) {
  
        return res.status(400).json({
  
          success: false,
  
          message:
            "Supplier is required"
  
        });
  
      }
  
  
      /* =====================================================
         GET SUPPLIER
      ===================================================== */
  
      const {
        data: supplier,
        error: supplierError
      } = await supabaseAdmin
        .from("suppliers")
        .select("*")
        .eq("id", supplier_id)
        .eq("user_id", userId)
        .single();
  
  
      if (
        supplierError ||
        !supplier
      ) {
  
        return res.status(404).json({
  
          success: false,
  
          message:
            "Supplier not found"
  
        });
  
      }
  
  
      /* =====================================================
         GET ITEMS
      ===================================================== */
  
      const itemIds =
        items.map(item => item.item_id);
  
  
      if (itemIds.some(id => !id)) {
  
        return res.status(400).json({
  
          success: false,
  
          message:
            "Each purchase order item must contain an item_id"
  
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
          "Get purchase order items error:",
          itemsError
        );
  
        return res.status(500).json({
  
          success: false,
  
          message:
            "Unable to load purchase order items"
  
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
  
  
      if (
        settingsError ||
        !settings
      ) {
  
        return res.status(400).json({
  
          success: false,
  
          message:
            "Business settings not found"
  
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
              : existingPurchaseOrder.tax_rate
  
        });
  
  
      /* =====================================================
         UPDATE PURCHASE ORDER
      ===================================================== */
  
      const {
        data: purchaseOrder,
        error: updateError
      } = await supabaseAdmin
        .from("purchase_orders")
        .update({
  
          supplier_id:
            supplier.id,
  
          supplier_name:
            supplier.name,
  
          supplier_phone:
            supplier.phone,
  
          supplier_email:
            supplier.email,
  
          supplier_address:
            supplier.address,
  
          supplier_tax_pin:
            supplier.tax_pin,
  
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
        .eq("id", purchaseOrderId)
        .eq("user_id", userId)
        .select()
        .single();
  
  
      if (updateError) {
  
        console.error(
          "Update purchase order error:",
          updateError
        );
  
        return res.status(500).json({
  
          success: false,
  
          message:
            "Unable to update purchase order"
  
        });
  
      }
  
  
      return res.json({
  
        success: true,
  
        message:
          "Purchase order updated successfully",
  
        purchaseOrder
  
      });
  
  
    } catch (error) {
  
      console.error(
        "Update purchase order error:",
        error
      );
  
      return res.status(500).json({
  
        success: false,
  
        message:
          error.message ||
          "Something went wrong while updating the purchase order"
  
      });
  
    }
  
  };
  
  
/* =========================================================
   UPDATE PURCHASE ORDER STATUS
========================================================= */

const updatePurchaseOrderStatus = async (req, res) => {
  try {
    const userId = req.user.id;

    const access = await checkPurchaseOrderAccess(userId);

      if (!access.allowed) {
        return res.status(403).json({
          success: false,
          message: access.message
        });
      }

    const purchaseOrderId = req.params.id;
    const { status } = req.body;

    const allowedStatuses = [
      "pending",
      "sent",
      "accepted",
      "partially_received",
      "received",
      "cancelled"
    ];

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid purchase order status"
      });
    }

    const { data: existingPurchaseOrder, error: findError } =
      await supabaseAdmin
        .from("purchase_orders")
        .select("id, status")
        .eq("id", purchaseOrderId)
        .eq("user_id", userId)
        .single();

    if (findError || !existingPurchaseOrder) {
      return res.status(404).json({
        success: false,
        message: "Purchase order not found"
      });
    }

    const { data: purchaseOrder, error: updateError } =
      await supabaseAdmin
        .from("purchase_orders")
        .update({
          status,
          updated_at: new Date().toISOString()
        })
        .eq("id", purchaseOrderId)
        .eq("user_id", userId)
        .select()
        .single();

    if (updateError) {
      console.error("Update purchase order status error:", updateError);

      return res.status(500).json({
        success: false,
        message: "Unable to update purchase order status"
      });
    }

    return res.json({
      success: true,
      message: "Purchase order status updated successfully",
      purchaseOrder
    });

  } catch (error) {
    console.error("Update purchase order status error:", error);

    return res.status(500).json({
      success: false,
      message: error.message || "Something went wrong"
    });
  }
};

  /* =========================================================
     DELETE PURCHASE ORDER
  ========================================================= */
  
  const deletePurchaseOrder = async (req, res) => {
  
    try {
  
      const userId = req.user.id;

      const access = await checkPurchaseOrderAccess(userId);

        if (!access.allowed) {
          return res.status(403).json({
            success: false,
            message: access.message
          });
        }
  
      const purchaseOrderId =
        req.params.id;
  
  
      /* =====================================================
         GET PURCHASE ORDER
      ===================================================== */
  
      const {
        data: purchaseOrder,
        error: purchaseOrderError
      } = await supabaseAdmin
        .from("purchase_orders")
        .select("id, status")
        .eq("id", purchaseOrderId)
        .eq("user_id", userId)
        .single();
  
  
      if (
        purchaseOrderError ||
        !purchaseOrder
      ) {
  
        return res.status(404).json({
  
          success: false,
  
          message:
            "Purchase order not found"
  
        });
  
      }
  
  
      /* =====================================================
         PREVENT DELETE AFTER ACCEPTANCE
      ===================================================== */
  
      if (
        purchaseOrder.status === "accepted"
      ) {
  
        return res.status(400).json({
  
          success: false,
  
          message:
            "Accepted purchase orders cannot be deleted"
  
        });
  
      }
  
  
      /* =====================================================
         DELETE
      ===================================================== */
  
      const {
        error: deleteError
      } = await supabaseAdmin
        .from("purchase_orders")
        .delete()
        .eq("id", purchaseOrderId)
        .eq("user_id", userId);
  
  
      if (deleteError) {
  
        console.error(
          "Delete purchase order error:",
          deleteError
        );
  
        return res.status(500).json({
  
          success: false,
  
          message:
            "Unable to delete purchase order"
  
        });
  
      }
  
  
      return res.json({
  
        success: true,
  
        message:
          "Purchase order deleted successfully"
  
      });
  
  
    } catch (error) {
  
      console.error(
        "Delete purchase order error:",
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
  
    createPurchaseOrder,
  
    getPurchaseOrders,
  
    getPurchaseOrderById,
  
    updatePurchaseOrder,

    updatePurchaseOrderStatus,
  
    deletePurchaseOrder
  
  };