const {
    supabaseAdmin
  } = require("../../config/supabase");
  
  
  const {
    getUserSubscription,
    getEffectivePlan
  } = require("../services/subscriptionService");


  /* =========================================================
   CHECK CLIENT SUBSCRIPTION ACCESS
   ========================================================= */

const checkClientAccess = async (userId) => {
  try {
    const subscription = await getUserSubscription(userId);
    const plan = getEffectivePlan(subscription);

    if (plan === "expired") {
      return {
        allowed: false,
        message:
          "Your trial or subscription has expired. Existing clients remain available in read-only mode."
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
     CREATE CLIENT
     ========================================================= */
  
  const createClient = async (req, res) => {
  
    try {
  
      const userId = req.user.id;

      const access = await checkClientAccess(userId);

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
          message: "Client name is required"
        });
  
      }
  
  
      /* =====================================================
         CREATE CLIENT
         ===================================================== */
  
      const {
        data,
        error
      } = await supabaseAdmin
        .from("clients")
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
          "Create client error:",
          error
        );
  
        return res.status(500).json({
          success: false,
          message:
            "Unable to create client"
        });
  
      }
  
  
      return res.status(201).json({
  
        success: true,
  
        message:
          "Client created successfully",
  
        client: data
  
      });
  
    } catch (error) {
  
      console.error(
        "Create client error:",
        error
      );
  
      return res.status(500).json({
        success: false,
        message:
          "Something went wrong while creating the client"
      });
  
    }
  
  };
  
  
  /* =========================================================
     GET ALL CLIENTS
     ========================================================= */
  
  const getClients = async (req, res) => {
  
    try {
  
      const userId = req.user.id;
  
  
      const {
        data,
        error
      } = await supabaseAdmin
        .from("clients")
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
          "Get clients error:",
          error
        );
  
        return res.status(500).json({
          success: false,
          message:
            "Unable to load clients"
        });
  
      }
  
  
      return res.status(200).json({
  
        success: true,
  
        clients: data || []
  
      });
  
    } catch (error) {
  
      console.error(
        "Get clients error:",
        error
      );
  
      return res.status(500).json({
        success: false,
        message:
          "Unable to load clients"
      });
  
    }
  
  };
  
  
  /* =========================================================
     GET SINGLE CLIENT
     ========================================================= */
  
  const getClient = async (req, res) => {
  
    try {
  
      const userId = req.user.id;
  
      const clientId =
        req.params.id;
  
  
      const {
        data,
        error
      } = await supabaseAdmin
        .from("clients")
        .select("*")
        .eq("id", clientId)
        .eq("user_id", userId)
        .single();
  
  
      if (error) {
  
        if (error.code === "PGRST116") {
  
          return res.status(404).json({
            success: false,
            message:
              "Client not found"
          });
  
        }
  
  
        console.error(
          "Get client error:",
          error
        );
  
        return res.status(500).json({
          success: false,
          message:
            "Unable to load client"
        });
  
      }
  
  
      return res.status(200).json({
  
        success: true,
  
        client: data
  
      });
  
    } catch (error) {
  
      console.error(
        "Get client error:",
        error
      );
  
      return res.status(500).json({
        success: false,
        message:
          "Unable to load client"
      });
  
    }
  
  };
  
  
  /* =========================================================
     UPDATE CLIENT
     ========================================================= */
  
  const updateClient = async (req, res) => {
  
    try {
  
      const userId = req.user.id;
  
      const clientId =
        req.params.id;

        const access = await checkClientAccess(userId);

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
          message:
            "Client name is required"
        });
  
      }
  
  
      /* =====================================================
         UPDATE CLIENT
         ===================================================== */
  
      const {
        data,
        error
      } = await supabaseAdmin
        .from("clients")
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
        .eq("id", clientId)
        .eq("user_id", userId)
        .select()
        .single();
  
  
      if (error) {
  
        if (error.code === "PGRST116") {
  
          return res.status(404).json({
            success: false,
            message:
              "Client not found"
          });
  
        }
  
  
        console.error(
          "Update client error:",
          error
        );
  
        return res.status(500).json({
          success: false,
          message:
            "Unable to update client"
        });
  
      }
  
  
      return res.status(200).json({
  
        success: true,
  
        message:
          "Client updated successfully",
  
        client: data
  
      });
  
    } catch (error) {
  
      console.error(
        "Update client error:",
        error
      );
  
      return res.status(500).json({
        success: false,
        message:
          "Unable to update client"
      });
  
    }
  
  };
  
  
  /* =========================================================
     DELETE CLIENT
     ========================================================= */
  
  const deleteClient = async (req, res) => {
  
    try {
  
      const userId = req.user.id;
  
      const clientId =
        req.params.id;

        const access = await checkClientAccess(userId);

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
        .from("clients")
        .delete()
        .eq("id", clientId)
        .eq("user_id", userId)
        .select()
        .single();
  
  
      if (error) {
  
        if (error.code === "PGRST116") {
  
          return res.status(404).json({
            success: false,
            message:
              "Client not found"
          });
  
        }
  
  
        console.error(
          "Delete client error:",
          error
        );
  
        return res.status(500).json({
          success: false,
          message:
            "Unable to delete client"
        });
  
      }
  
  
      return res.status(200).json({
  
        success: true,
  
        message:
          "Client deleted successfully",
  
        client: data
  
      });
  
    } catch (error) {
  
      console.error(
        "Delete client error:",
        error
      );
  
      return res.status(500).json({
        success: false,
        message:
          "Unable to delete client"
      });
  
    }
  
  };
  
  
  module.exports = {
    createClient,
    getClients,
    getClient,
    updateClient,
    deleteClient
  };