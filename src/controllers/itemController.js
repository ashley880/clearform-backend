const {
    supabaseAdmin
  } = require("../../config/supabase");
  
  const {
    getUserSubscription,
    getEffectivePlan
  } = require("../services/subscriptionService");


  /* =========================================================
   CHECK ITEM SUBSCRIPTION ACCESS
   ========================================================= */

const checkItemAccess = async (userId) => {
  try {
    const subscription = await getUserSubscription(userId);
    const plan = getEffectivePlan(subscription);

    if (plan === "expired") {
      return {
        allowed: false,
        message:
          "Your trial or subscription has expired. Existing items remain available in read-only mode."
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
     CREATE ITEM
     ========================================================= */
  
  const createItem = async (req, res) => {
  
    try {
  
      const userId = req.user.id;

      const access = await checkItemAccess(userId);

        if (!access.allowed) {
          return res.status(403).json({
            success: false,
            message: access.message
          });
        }
  
      const {
        name,
        description,
        price,
        unit,
        sku
      } = req.body;
  
  
      /* =====================================================
         VALIDATION
         ===================================================== */
  
      if (!name || !name.trim()) {
  
        return res.status(400).json({
          success: false,
          message: "Item name is required"
        });
  
      }
  
  
      if (
        price === undefined ||
        price === null ||
        price === ""
      ) {
  
        return res.status(400).json({
          success: false,
          message: "Item price is required"
        });
  
      }
  
  
      const numericPrice =
        Number(price);
  
  
      if (
        !Number.isFinite(numericPrice) ||
        numericPrice < 0
      ) {
  
        return res.status(400).json({
          success: false,
          message:
            "Item price must be a valid positive number"
        });
  
      }
  
  
      /* =====================================================
         CREATE ITEM
         ===================================================== */
  
      const {
        data,
        error
      } = await supabaseAdmin
        .from("items")
        .insert({
  
          user_id: userId,
  
          name:
            name.trim(),
  
          description:
            description?.trim() || null,
  
          price:
            numericPrice,
  
          unit:
            unit?.trim() || null,
  
          sku:
            sku?.trim() || null
  
        })
        .select()
        .single();
  
  
      if (error) {
  
        console.error(
          "Create item error:",
          error
        );
  
        return res.status(500).json({
          success: false,
          message:
            "Unable to create item"
        });
  
      }
  
  
      return res.status(201).json({
  
        success: true,
  
        message:
          "Item created successfully",
  
        item: data
  
      });
  
    } catch (error) {
  
      console.error(
        "Create item error:",
        error
      );
  
      return res.status(500).json({
        success: false,
        message:
          "Something went wrong while creating the item"
      });
  
    }
  
  };
  
  
  /* =========================================================
     GET ALL ITEMS
     ========================================================= */
  
  const getItems = async (req, res) => {
  
    try {
  
      const userId = req.user.id;
  
  
      const {
        data,
        error
      } = await supabaseAdmin
        .from("items")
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
          "Get items error:",
          error
        );
  
        return res.status(500).json({
          success: false,
          message:
            "Unable to load items"
        });
  
      }
  
  
      return res.status(200).json({
  
        success: true,
  
        items: data || []
  
      });
  
    } catch (error) {
  
      console.error(
        "Get items error:",
        error
      );
  
      return res.status(500).json({
        success: false,
        message:
          "Unable to load items"
      });
  
    }
  
  };
  
  
  /* =========================================================
     GET SINGLE ITEM
     ========================================================= */
  
  const getItem = async (req, res) => {
  
    try {
  
      const userId = req.user.id;
  
      const itemId =
        req.params.id;
  
  
      const {
        data,
        error
      } = await supabaseAdmin
        .from("items")
        .select("*")
        .eq("id", itemId)
        .eq("user_id", userId)
        .single();
  
  
      if (error) {
  
        if (error.code === "PGRST116") {
  
          return res.status(404).json({
            success: false,
            message:
              "Item not found"
          });
  
        }
  
  
        console.error(
          "Get item error:",
          error
        );
  
        return res.status(500).json({
          success: false,
          message:
            "Unable to load item"
        });
  
      }
  
  
      return res.status(200).json({
  
        success: true,
  
        item: data
  
      });
  
    } catch (error) {
  
      console.error(
        "Get item error:",
        error
      );
  
      return res.status(500).json({
        success: false,
        message:
          "Unable to load item"
      });
  
    }
  
  };
  
  
  /* =========================================================
     UPDATE ITEM
     ========================================================= */
  
  const updateItem = async (req, res) => {
  
    try {
  
      const userId = req.user.id;
  
      const itemId =
        req.params.id;

        const access = await checkItemAccess(userId);

        if (!access.allowed) {
          return res.status(403).json({
            success: false,
            message: access.message
          });
        }
  
      const {
        name,
        description,
        price,
        unit,
        sku
      } = req.body;
  
  
      /* =====================================================
         VALIDATION
         ===================================================== */
  
      if (!name || !name.trim()) {
  
        return res.status(400).json({
          success: false,
          message:
            "Item name is required"
        });
  
      }
  
  
      if (
        price === undefined ||
        price === null ||
        price === ""
      ) {
  
        return res.status(400).json({
          success: false,
          message:
            "Item price is required"
        });
  
      }
  
  
      const numericPrice =
        Number(price);
  
  
      if (
        !Number.isFinite(numericPrice) ||
        numericPrice < 0
      ) {
  
        return res.status(400).json({
          success: false,
          message:
            "Item price must be a valid positive number"
        });
  
      }
  
  
      /* =====================================================
         UPDATE
         ===================================================== */
  
      const {
        data,
        error
      } = await supabaseAdmin
        .from("items")
        .update({
  
          name:
            name.trim(),
  
          description:
            description?.trim() || null,
  
          price:
            numericPrice,
  
          unit:
            unit?.trim() || null,
  
          sku:
            sku?.trim() || null,
  
          updated_at:
            new Date().toISOString()
  
        })
        .eq("id", itemId)
        .eq("user_id", userId)
        .select()
        .single();
  
  
      if (error) {
  
        if (error.code === "PGRST116") {
  
          return res.status(404).json({
            success: false,
            message:
              "Item not found"
          });
  
        }
  
  
        console.error(
          "Update item error:",
          error
        );
  
        return res.status(500).json({
          success: false,
          message:
            "Unable to update item"
        });
  
      }
  
  
      return res.status(200).json({
  
        success: true,
  
        message:
          "Item updated successfully",
  
        item: data
  
      });
  
    } catch (error) {
  
      console.error(
        "Update item error:",
        error
      );
  
      return res.status(500).json({
        success: false,
        message:
          "Unable to update item"
      });
  
    }
  
  };
  
  
  /* =========================================================
     DELETE ITEM
     ========================================================= */
  
  const deleteItem = async (req, res) => {
  
    try {
  
      const userId = req.user.id;
  
      const itemId =
        req.params.id;

        const access = await checkItemAccess(userId);

        if (!access.allowed) {
          return res.status(403).json({
            success: false,
            message: access.message
          });
        }
  
  
      const {
        data,
        error
      } = await supabaseAdmin
        .from("items")
        .delete()
        .eq("id", itemId)
        .eq("user_id", userId)
        .select()
        .single();
  
  
      if (error) {
  
        if (error.code === "PGRST116") {
  
          return res.status(404).json({
            success: false,
            message:
              "Item not found"
          });
  
        }
  
  
        console.error(
          "Delete item error:",
          error
        );
  
        return res.status(500).json({
          success: false,
          message:
            "Unable to delete item"
        });
  
      }
  
  
      return res.status(200).json({
  
        success: true,
  
        message:
          "Item deleted successfully",
  
        item: data
  
      });
  
    } catch (error) {
  
      console.error(
        "Delete item error:",
        error
      );
  
      return res.status(500).json({
        success: false,
        message:
          "Unable to delete item"
      });
  
    }
  
  };
  
  
  module.exports = {
    createItem,
    getItems,
    getItem,
    updateItem,
    deleteItem
  };