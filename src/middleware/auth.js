const {
    supabase
  } = require("../../config/supabase");
  
  
  /* =========================================================
     AUTHENTICATION MIDDLEWARE
     ========================================================= */
  
  const authenticate = async (req, res, next) => {
  
    try {
  
      /* =====================================================
         GET AUTHORIZATION HEADER
         ===================================================== */
  
      const authHeader =
        req.headers.authorization;
  
  
      if (!authHeader) {
  
        return res.status(401).json({
          success: false,
          message:
            "Authorization token is required"
        });
  
      }
  
  
      /* =====================================================
         CHECK BEARER FORMAT
         ===================================================== */
  
      if (
        !authHeader.startsWith("Bearer ")
      ) {
  
        return res.status(401).json({
          success: false,
          message:
            "Invalid authorization format"
        });
  
      }
  
  
      /* =====================================================
         EXTRACT TOKEN
         ===================================================== */
  
      const token =
        authHeader.split(" ")[1];
  
  
      if (!token) {
  
        return res.status(401).json({
          success: false,
          message:
            "Authorization token is required"
        });
  
      }
  
  
      /* =====================================================
         VERIFY TOKEN WITH SUPABASE
         ===================================================== */
  
      const {
        data: {
          user
        },
        error
      } = await supabase.auth.getUser(
        token
      );
  
  
      if (error || !user) {
  
        return res.status(401).json({
          success: false,
          message:
            "Invalid or expired authorization token"
        });
  
      }
  
  
      /* =====================================================
         ATTACH USER TO REQUEST
         ===================================================== */
  
      req.user = user;
  
  
      /* =====================================================
         CONTINUE
         ===================================================== */
  
      next();
  
    } catch (error) {
  
      console.error(
        "Authentication error:",
        error
      );
  
      return res.status(401).json({
        success: false,
        message:
          "Authentication failed"
      });
  
    }
  
  };
  
  
  module.exports = {
    authenticate
  };