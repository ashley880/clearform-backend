const {
    supabaseAdmin
  } = require("../../config/supabase");
  
  const {
    getUserSubscription,
    getEffectivePlan
  } = require("../services/subscriptionService");


  /* CHECK SUPPLIER ACCESS */
const checkSupplierAccess = async (userId) => {
  try {
    const subscription = await getUserSubscription(userId);
    const plan = getEffectivePlan(subscription);

    if (plan === "expired") {
      return {
        allowed: false,
        message: "Your trial or subscription has expired. Existing suppliers remain available in read-only mode."
      };
    }

    if (plan !== "premium") {
      return {
        allowed: false,
        message: "Suppliers are available on the Premium plan. Upgrade to continue."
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
     CREATE SUPPLIER
  ========================================================= */
  
  const createSupplier = async (req, res) => {
    try {
  
      const userId = req.user.id;

      const access = await checkSupplierAccess(userId);

        if (!access.allowed) {
          return res.status(403).json({
            success: false,
            message: access.message
          });
        }
  
      const {
        name,
        phone,
        email,
        address,
        tax_pin
      } = req.body;
  
  
      /* =====================================================
         VALIDATION
      ===================================================== */
  
      if (!name || !name.trim()) {
  
        return res.status(400).json({
          success: false,
          message: "Supplier name is required"
        });
  
      }
  
  
      /* =====================================================
         CREATE SUPPLIER
      ===================================================== */
  
      const {
        data,
        error
      } = await supabaseAdmin
        .from("suppliers")
        .insert({
  
          user_id: userId,
  
          name:
            name.trim(),
  
          phone:
            phone?.trim() || null,
  
          email:
            email?.trim() || null,
  
          address:
            address?.trim() || null,
  
          tax_pin:
            tax_pin?.trim() || null
  
        })
        .select()
        .single();
  
  
      if (error) {
  
        console.error(
          "Create supplier error:",
          error
        );
  
        return res.status(500).json({
          success: false,
          message:
            "Unable to create supplier"
        });
  
      }
  
  
      return res.status(201).json({
  
        success: true,
  
        message:
          "Supplier created successfully",
  
        supplier: data
  
      });
  
    } catch (error) {
  
      console.error(
        "Create supplier error:",
        error
      );
  
      return res.status(500).json({
        success: false,
        message:
          "Something went wrong while creating the supplier"
      });
  
    }
  };
  
  
  /* =========================================================
     GET ALL SUPPLIERS
  ========================================================= */
  
  const getSuppliers = async (req, res) => {
    try {
  
      const userId = req.user.id;
  
  
      const {
        data,
        error
      } = await supabaseAdmin
        .from("suppliers")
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
          "Get suppliers error:",
          error
        );
  
        return res.status(500).json({
          success: false,
          message:
            "Unable to load suppliers"
        });
  
      }
  
  
      return res.status(200).json({
  
        success: true,
  
        suppliers:
          data || []
  
      });
  
    } catch (error) {
  
      console.error(
        "Get suppliers error:",
        error
      );
  
      return res.status(500).json({
        success: false,
        message:
          "Unable to load suppliers"
      });
  
    }
  };
  
  
  /* =========================================================
     GET SINGLE SUPPLIER
  ========================================================= */
  
  const getSupplier = async (req, res) => {
    try {
  
      const userId = req.user.id;
  
      const supplierId =
        req.params.id;
  
  
      const {
        data,
        error
      } = await supabaseAdmin
        .from("suppliers")
        .select("*")
        .eq("id", supplierId)
        .eq("user_id", userId)
        .single();
  
  
      if (error) {
  
        if (error.code === "PGRST116") {
  
          return res.status(404).json({
            success: false,
            message:
              "Supplier not found"
          });
  
        }
  
  
        console.error(
          "Get supplier error:",
          error
        );
  
        return res.status(500).json({
          success: false,
          message:
            "Unable to load supplier"
        });
  
      }
  
  
      return res.status(200).json({
  
        success: true,
  
        supplier: data
  
      });
  
    } catch (error) {
  
      console.error(
        "Get supplier error:",
        error
      );
  
      return res.status(500).json({
        success: false,
        message:
          "Unable to load supplier"
      });
  
    }
  };
  
  
  /* =========================================================
     UPDATE SUPPLIER
  ========================================================= */
  
  const updateSupplier = async (req, res) => {
    try {
  
      const userId = req.user.id;

      const access = await checkSupplierAccess(userId);

        if (!access.allowed) {
          return res.status(403).json({
            success: false,
            message: access.message
          });
        }
  
      const supplierId =
        req.params.id;
  
  
      const {
        name,
        phone,
        email,
        address,
        tax_pin
      } = req.body;
  
  
      /* =====================================================
         VALIDATION
      ===================================================== */
  
      if (!name || !name.trim()) {
  
        return res.status(400).json({
          success: false,
          message:
            "Supplier name is required"
        });
  
      }
  
  
      /* =====================================================
         UPDATE SUPPLIER
      ===================================================== */
  
      const {
        data,
        error
      } = await supabaseAdmin
        .from("suppliers")
        .update({
  
          name:
            name.trim(),
  
          phone:
            phone?.trim() || null,
  
          email:
            email?.trim() || null,
  
          address:
            address?.trim() || null,
  
          tax_pin:
            tax_pin?.trim() || null,
  
          updated_at:
            new Date().toISOString()
  
        })
        .eq("id", supplierId)
        .eq("user_id", userId)
        .select()
        .single();
  
  
      if (error) {
  
        if (error.code === "PGRST116") {
  
          return res.status(404).json({
            success: false,
            message:
              "Supplier not found"
          });
  
        }
  
  
        console.error(
          "Update supplier error:",
          error
        );
  
        return res.status(500).json({
          success: false,
          message:
            "Unable to update supplier"
        });
  
      }
  
  
      return res.status(200).json({
  
        success: true,
  
        message:
          "Supplier updated successfully",
  
        supplier: data
  
      });
  
    } catch (error) {
  
      console.error(
        "Update supplier error:",
        error
      );
  
      return res.status(500).json({
        success: false,
        message:
          "Unable to update supplier"
      });
  
    }
  };
  
  
  /* =========================================================
     DELETE SUPPLIER
  ========================================================= */
  
  const deleteSupplier = async (req, res) => {
    try {
  
      const userId = req.user.id;

      const access = await checkSupplierAccess(userId);

        if (!access.allowed) {
          return res.status(403).json({
            success: false,
            message: access.message
          });
        }
  
      const supplierId =
        req.params.id;
  
  
      const {
        data,
        error
      } = await supabaseAdmin
        .from("suppliers")
        .delete()
        .eq("id", supplierId)
        .eq("user_id", userId)
        .select()
        .single();
  
  
      if (error) {
  
        if (error.code === "PGRST116") {
  
          return res.status(404).json({
            success: false,
            message:
              "Supplier not found"
          });
  
        }
  
  
        console.error(
          "Delete supplier error:",
          error
        );
  
        return res.status(500).json({
          success: false,
          message:
            "Unable to delete supplier"
        });
  
      }
  
  
      return res.status(200).json({
  
        success: true,
  
        message:
          "Supplier deleted successfully",
  
        supplier: data
  
      });
  
    } catch (error) {
  
      console.error(
        "Delete supplier error:",
        error
      );
  
      return res.status(500).json({
        success: false,
        message:
          "Unable to delete supplier"
      });
  
    }
  };
  
  
  /* =========================================================
     EXPORT
  ========================================================= */
  
  module.exports = {
  
    createSupplier,
    getSuppliers,
    getSupplier,
    updateSupplier,
    deleteSupplier
  
  };