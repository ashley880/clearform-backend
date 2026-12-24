const {
    supabaseAdmin
  } = require("../../config/supabase");
  
  const {
    getUserSubscription,
    getEffectivePlan
  } = require("../services/subscriptionService");


  /* CHECK DELIVERY NOTE ACCESS */
const checkDeliveryNoteAccess = async (userId) => {
  try {
    const subscription = await getUserSubscription(userId);
    const plan = getEffectivePlan(subscription);

    if (plan === "expired") {
      return {
        allowed: false,
        message: "Your trial or subscription has expired. Existing delivery notes remain available in read-only mode."
      };
    }

    if (plan !== "premium") {
      return {
        allowed: false,
        message: "Delivery Notes are available on the Premium plan. Upgrade to continue."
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
     CREATE DELIVERY NOTE
     ========================================================= */
  
  const createDeliveryNote = async (req, res) => {
  
    try {
  
      const userId = req.user.id;

      const access = await checkDeliveryNoteAccess(userId);

        if (!access.allowed) {
          return res.status(403).json({
            success: false,
            message: access.message
          });
        }
  
      const {
        client_id,
        customer = {},
        invoice_id,
        items,
        delivery_date,
        notes = null,
        terms = null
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
            "Business settings must be completed before creating a delivery note"
        });
  
      }
  
  
      if (!settings.business_name) {
  
        return res.status(400).json({
          success: false,
          message:
            "Business name is required before creating a delivery note"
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
  
  
      // Resolve customer details
const customerDetails = client
? {
    name: client.name,
    phone: client.phone,
    email: client.email,
    address: client.address,
    tax_pin: client.tax_pin
  }
: {
    name: String(customer?.name || "").trim(),
    phone: customer?.phone || null,
    email: customer?.email || null,
    address: customer?.address || null,
    tax_pin: customer?.tax_pin || null
  };

// Customer name is required
if (!customerDetails.name) {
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
  
  
      if (itemIds.some(id => !id)) {
  
        return res.status(400).json({
          success: false,
          message:
            "Each delivery note item must contain an item_id"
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
          "Get delivery note items error:",
          itemsError
        );
  
        return res.status(500).json({
          success: false,
          message:
            "Unable to load delivery note items"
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
  
          quantity
  
        });
  
      }
  
  
      /* =====================================================
         GET NEXT DELIVERY NOTE NUMBER
         ===================================================== */
  
      const {
        data: sequenceData,
        error: sequenceError
      } = await supabaseAdmin
        .rpc(
          "get_next_document_number",
          {
            p_user_id: userId,
            p_document_type: "delivery_note"
          }
        );
  
  
      if (sequenceError) {
  
        console.error(
          "Delivery note number error:",
          sequenceError
        );
  
        return res.status(500).json({
          success: false,
          message:
            "Unable to generate delivery note number"
        });
  
      }
  
  
      /* =====================================================
         BUILD DELIVERY NOTE NUMBER
         ===================================================== */
  
      const deliveryNoteNumber =
        `${settings.delivery_note_prefix}-${String(sequenceData).padStart(5, "0")}`;
  
  
      /* =====================================================
         SAVE DELIVERY NOTE
         ===================================================== */
  
      const {
        data: deliveryNote,
        error: deliveryNoteError
      } = await supabaseAdmin
        .from("delivery_notes")
        .insert({
  
          user_id:
            userId,
  
          delivery_note_number:
            deliveryNoteNumber,
  
          delivery_date:
            delivery_date || undefined,
  
          invoice_id:
            invoice_id || null,
  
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
            client_id: client ? client.id : null,

            client_name: customerDetails.name,
            client_phone: customerDetails.phone,
            client_email: customerDetails.email,
            client_address: customerDetails.address,
            client_tax_pin: customerDetails.tax_pin,
  
          items:
            itemSnapshots,
  
          notes,
  
          terms,
  
          status:
            "pending"
  
        })
        .select()
        .single();
  
  
      if (deliveryNoteError) {
  
        console.error(
          "Create delivery note error:",
          deliveryNoteError
        );
  
        return res.status(500).json({
          success: false,
          message:
            "Unable to create delivery note"
        });
  
      }
  
  
      /* =====================================================
         SUCCESS
         ===================================================== */
  
      return res.status(201).json({
  
        success: true,
  
        message:
          "Delivery note created successfully",
  
        deliveryNote
  
      });
  
  
    } catch (error) {
  
      console.error(
        "Create delivery note error:",
        error
      );
  
      return res.status(500).json({
  
        success: false,
  
        message:
          error.message ||
          "Something went wrong while creating the delivery note"
  
      });
  
    }
  
  };
  
  
  /* =========================================================
     GET ALL DELIVERY NOTES
     ========================================================= */
  
  const getDeliveryNotes = async (req, res) => {
  
    try {
  
      const userId = req.user.id;
  
  
      const {
        data: deliveryNotes,
        error
      } = await supabaseAdmin
        .from("delivery_notes")
        .select("*")
        .eq("user_id", userId)
        .order(
          "created_at",
          {
            ascending: false
          }
        );
  
  
      if (error) {
  
        console.error(
          "Get delivery notes error:",
          error
        );
  
        return res.status(500).json({
  
          success: false,
  
          message:
            "Unable to retrieve delivery notes"
  
        });
  
      }
  
  
      return res.json({
  
        success: true,
  
        deliveryNotes
  
      });
  
  
    } catch (error) {
  
      console.error(
        "Get delivery notes error:",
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
     GET SINGLE DELIVERY NOTE
     ========================================================= */
  
  const getDeliveryNoteById = async (req, res) => {
  
    try {
  
      const userId = req.user.id;
  
      const deliveryNoteId =
        req.params.id;
  
  
      const {
        data: deliveryNote,
        error
      } = await supabaseAdmin
        .from("delivery_notes")
        .select("*")
        .eq("id", deliveryNoteId)
        .eq("user_id", userId)
        .single();
  
  
      if (error) {
  
        if (error.code === "PGRST116") {
  
          return res.status(404).json({
  
            success: false,
  
            message:
              "Delivery note not found"
  
          });
  
        }
  
  
        console.error(
          "Get delivery note error:",
          error
        );
  
        return res.status(500).json({
  
          success: false,
  
          message:
            "Unable to retrieve delivery note"
  
        });
  
      }
  
  
      return res.json({
  
        success: true,
  
        deliveryNote
  
      });
  
  
    } catch (error) {
  
      console.error(
        "Get delivery note error:",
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
     UPDATE DELIVERY NOTE
     ========================================================= */
  
  const updateDeliveryNote = async (req, res) => {
  
    try {
  
      const userId = req.user.id;

      const access = await checkDeliveryNoteAccess(userId);

        if (!access.allowed) {
          return res.status(403).json({
            success: false,
            message: access.message
          });
        }
  
      const deliveryNoteId =
        req.params.id;
  
  
        const {
          client_id,
          customer,
          invoice_id,
          items,
          delivery_date,
          notes = null,
          terms = null
        } = req.body;
  
  
      /* =====================================================
         GET EXISTING DELIVERY NOTE
         ===================================================== */
  
      const {
        data: existingDeliveryNote,
        error: existingError
      } = await supabaseAdmin
        .from("delivery_notes")
        .select("*")
        .eq("id", deliveryNoteId)
        .eq("user_id", userId)
        .single();
  
  
      if (
        existingError ||
        !existingDeliveryNote
      ) {
  
        return res.status(404).json({
  
          success: false,
  
          message:
            "Delivery note not found"
  
        });
  
      }
  
  
      /* =====================================================
         PREVENT UPDATE AFTER COMPLETION
         ===================================================== */
  
      if (
        existingDeliveryNote.status === "delivered"
      ) {
  
        return res.status(400).json({
  
          success: false,
  
          message:
            "Delivered delivery notes cannot be updated"
  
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
  
  
        if (
          clientError ||
          !clientData
        ) {
  
          return res.status(404).json({
  
            success: false,
  
            message:
              "Client not found"
  
          });
  
        }
  
  
        client = clientData;
  
      }
  
  
      // Resolve customer details
const customerDetails = client
? {
    name: client.name,
    phone: client.phone,
    email: client.email,
    address: client.address,
    tax_pin: client.tax_pin
  }
: {
    name: String(
      customer?.name ?? existingDeliveryNote.client_name ?? ""
    ).trim(),

    phone:
      customer?.phone ?? existingDeliveryNote.client_phone ?? null,

    email:
      customer?.email ?? existingDeliveryNote.client_email ?? null,

    address:
      customer?.address ?? existingDeliveryNote.client_address ?? null,

    tax_pin:
      customer?.tax_pin ?? existingDeliveryNote.client_tax_pin ?? null
  };

if (!customerDetails.name) {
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
  
  
      if (itemIds.some(id => !id)) {
  
        return res.status(400).json({
  
          success: false,
  
          message:
            "Each delivery note item must contain an item_id"
  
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
          "Get delivery note items error:",
          itemsError
        );
  
        return res.status(500).json({
  
          success: false,
  
          message:
            "Unable to load delivery note items"
  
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
  
          quantity
  
        });
  
      }
  
  
      /* =====================================================
         UPDATE DELIVERY NOTE
         ===================================================== */
  
      const {
        data: deliveryNote,
        error: updateError
      } = await supabaseAdmin
        .from("delivery_notes")
        .update({
  
          delivery_date:
            delivery_date || existingDeliveryNote.delivery_date,
  
          invoice_id:
            invoice_id || null,
  
            client_id:
            client
              ? client.id
              : (client_id === undefined
                  ? existingDeliveryNote.client_id
                  : null),
          
          client_name: customerDetails.name,
          client_phone: customerDetails.phone,
          client_email: customerDetails.email,
          client_address: customerDetails.address,
          client_tax_pin: customerDetails.tax_pin,
  
          items:
            itemSnapshots,
  
          notes,
  
          terms,
  
          updated_at:
            new Date().toISOString()
  
        })
        .eq("id", deliveryNoteId)
        .eq("user_id", userId)
        .select()
        .single();
  
  
      if (updateError) {
  
        console.error(
          "Update delivery note error:",
          updateError
        );
  
        return res.status(500).json({
  
          success: false,
  
          message:
            "Unable to update delivery note"
  
        });
  
      }
  
  
      return res.json({
  
        success: true,
  
        message:
          "Delivery note updated successfully",
  
        deliveryNote
  
      });
  
  
    } catch (error) {
  
      console.error(
        "Update delivery note error:",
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
   MARK DELIVERY NOTE AS DELIVERED
   ========================================================= */

const markDeliveryNoteAsDelivered = async (req, res) => {
  try {
    const userId = req.user.id;


    const access = await checkDeliveryNoteAccess(userId);

      if (!access.allowed) {
        return res.status(403).json({
          success: false,
          message: access.message
        });
      }

    const deliveryNoteId = req.params.id;

    // Get delivery note
    const {
      data: deliveryNote,
      error: deliveryNoteError
    } = await supabaseAdmin
      .from("delivery_notes")
      .select("id, status")
      .eq("id", deliveryNoteId)
      .eq("user_id", userId)
      .single();

    if (deliveryNoteError || !deliveryNote) {
      return res.status(404).json({
        success: false,
        message: "Delivery note not found"
      });
    }

    // Prevent changing an already delivered note
    if (deliveryNote.status === "delivered") {
      return res.status(400).json({
        success: false,
        message: "Delivery note has already been marked as delivered"
      });
    }

    // Only pending notes can be delivered
    if (deliveryNote.status !== "pending") {
      return res.status(400).json({
        success: false,
        message: "Only pending delivery notes can be marked as delivered"
      });
    }

    // Update status
    const {
      data: updatedDeliveryNote,
      error: updateError
    } = await supabaseAdmin
      .from("delivery_notes")
      .update({
        status: "delivered",
        updated_at: new Date().toISOString()
      })
      .eq("id", deliveryNoteId)
      .eq("user_id", userId)
      .eq("status", "pending")
      .select()
      .single();

    if (updateError || !updatedDeliveryNote) {
      console.error(
        "Mark delivery note as delivered error:",
        updateError
      );

      return res.status(500).json({
        success: false,
        message: "Unable to mark delivery note as delivered"
      });
    }

    return res.json({
      success: true,
      message: "Delivery note marked as delivered successfully",
      deliveryNote: updatedDeliveryNote
    });

  } catch (error) {
    console.error(
      "Mark delivery note as delivered error:",
      error
    );

    return res.status(500).json({
      success: false,
      message: "Something went wrong"
    });
  }
};
  
  /* =========================================================
     DELETE DELIVERY NOTE
     ========================================================= */
  
  const deleteDeliveryNote = async (req, res) => {
  
    try {
  
      const userId = req.user.id;

      const access = await checkDeliveryNoteAccess(userId);

        if (!access.allowed) {
          return res.status(403).json({
            success: false,
            message: access.message
          });
        }
  
      const deliveryNoteId =
        req.params.id;
  
  
      /* =====================================================
         GET DELIVERY NOTE
         ===================================================== */
  
      const {
        data: deliveryNote,
        error: deliveryNoteError
      } = await supabaseAdmin
        .from("delivery_notes")
        .select("id, status")
        .eq("id", deliveryNoteId)
        .eq("user_id", userId)
        .single();
  
  
      if (
        deliveryNoteError ||
        !deliveryNote
      ) {
  
        return res.status(404).json({
  
          success: false,
  
          message:
            "Delivery note not found"
  
        });
  
      }
  
  
      /* =====================================================
         PREVENT DELETE AFTER DELIVERY
         ===================================================== */
  
      if (
        deliveryNote.status === "delivered"
      ) {
  
        return res.status(400).json({
  
          success: false,
  
          message:
            "Delivered delivery notes cannot be deleted"
  
        });
  
      }
  
  
      /* =====================================================
         DELETE
         ===================================================== */
  
      const {
        error: deleteError
      } = await supabaseAdmin
        .from("delivery_notes")
        .delete()
        .eq("id", deliveryNoteId)
        .eq("user_id", userId);
  
  
      if (deleteError) {
  
        console.error(
          "Delete delivery note error:",
          deleteError
        );
  
        return res.status(500).json({
  
          success: false,
  
          message:
            "Unable to delete delivery note"
  
        });
  
      }
  
  
      return res.json({
  
        success: true,
  
        message:
          "Delivery note deleted successfully"
  
      });
  
  
    } catch (error) {
  
      console.error(
        "Delete delivery note error:",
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
      createDeliveryNote,
      getDeliveryNotes,
      getDeliveryNoteById,
      updateDeliveryNote,
      markDeliveryNoteAsDelivered,
      deleteDeliveryNote
    };