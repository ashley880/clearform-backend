
const {
  supabaseAdmin
} = require("../../config/supabase");


/* =========================================================
   GET SETTINGS
   ========================================================= */

const getSettings = async (req, res) => {

  try {

    const userId = req.user.id;

    const {
      data,
      error
    } = await supabaseAdmin
      .from("settings")
      .select("*")
      .eq("user_id", userId)
      .single();

    if (error) {

      console.error("Get settings error:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to load business settings"
      });

    }

    return res.status(200).json({
      success: true,
      settings: data
    });

  } catch (error) {

    console.error("Get settings error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load business settings"
    });

  }

};


/* =========================================================
   UPDATE SETTINGS
   ========================================================= */

const updateSettings = async (req, res) => {

  try {

    const userId = req.user.id;

    const {
      business_name,
      business_email,
      business_phone,
      business_address,
      business_tax_pin,
      logo_url,
      default_tax_rate,
      default_notes,
      default_terms
    } = req.body;


    if (!business_name || !business_name.trim()) {

      return res.status(400).json({
        success: false,
        message: "Business name is required"
      });

    }


    const {
      data,
      error
    } = await supabaseAdmin
      .from("settings")
      .update({

        business_name: business_name.trim(),

        business_email: business_email?.trim() || null,

        business_phone: business_phone?.trim() || null,

        business_address: business_address?.trim() || null,

        business_tax_pin: business_tax_pin?.trim() || null,

        logo_url: logo_url?.trim() || null,

        default_tax_rate:
          default_tax_rate !== undefined &&
          default_tax_rate !== null &&
          default_tax_rate !== ""
            ? Number(default_tax_rate)
            : 0,

        default_notes: default_notes?.trim() || null,

        default_terms: default_terms?.trim() || null,

        updated_at: new Date().toISOString()

      })
      .eq("user_id", userId)
      .select()
      .single();


    if (error) {

      console.error("Update settings error:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to save business settings"
      });

    }


    return res.status(200).json({

      success: true,

      message: "Business settings saved successfully",

      settings: data

    });

  } catch (error) {

    console.error("Update settings error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to save business settings"
    });

  }

};


/* =========================================================
   UPLOAD BUSINESS LOGO
   ========================================================= */

const uploadBusinessLogo = async (req, res) => {

  try {

    const userId = req.user.id;

    const file = req.file;


    if (!file) {

      return res.status(400).json({
        success: false,
        message: "Please select a logo image"
      });

    }


    const allowedTypes = {
      "image/jpeg": "jpg",
      "image/png": "png",
      "image/webp": "webp"
    };


    const extension = allowedTypes[file.mimetype];


    if (!extension) {

      return res.status(400).json({
        success: false,
        message: "Only JPG, PNG and WebP images are allowed"
      });

    }


    const filePath = `${userId}/business-logo.${extension}`;


    /* =====================================================
       UPLOAD TO SUPABASE STORAGE
       ===================================================== */

    const {
      error: uploadError
    } = await supabaseAdmin
      .storage
      .from("logos")
      .upload(filePath, file.buffer, {

        contentType: file.mimetype,

        upsert: true

      });


    if (uploadError) {

      console.error("Logo upload error:", uploadError);

      return res.status(500).json({
        success: false,
        message: "Unable to upload business logo"
      });

    }


    /* =====================================================
       GET PUBLIC URL
       ===================================================== */

    const {
      data: publicUrlData
    } = supabaseAdmin
      .storage
      .from("logos")
      .getPublicUrl(filePath);


    const logoUrl = publicUrlData.publicUrl;


    /* =====================================================
       SAVE LOGO URL TO SETTINGS
       ===================================================== */

    const {
      data,
      error: updateError
    } = await supabaseAdmin
      .from("settings")
      .update({

        logo_url: logoUrl,

        updated_at: new Date().toISOString()

      })
      .eq("user_id", userId)
      .select()
      .single();


    if (updateError) {

      console.error("Save logo URL error:", updateError);

      return res.status(500).json({
        success: false,
        message: "Logo uploaded but could not be saved to business settings"
      });

    }


    return res.status(200).json({

      success: true,

      message: "Business logo uploaded successfully",

      settings: data

    });

  } catch (error) {

    console.error("Upload business logo error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to upload business logo"
    });

  }

};


module.exports = {
  getSettings,
  updateSettings,
  uploadBusinessLogo
};
