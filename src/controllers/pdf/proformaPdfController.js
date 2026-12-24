const {
  supabaseAdmin
} = require("../../../config/supabase");

const {
  generatePdf
} = require("../../services/pdf/pdfService");

const {
  proformaTemplate
} = require("../../services/pdf/templates/proformaTemplate");


/* =========================================================
   GENERATE PROFORMA PDF
   ========================================================= */

const generateProformaPdf = async (req, res) => {

  try {

    const userId = req.user.id;

    const proformaId = req.params.id;


    /* =====================================================
       VALIDATION
       ===================================================== */

    if (!proformaId) {

      return res.status(400).json({

        success: false,

        message: "Proforma ID is required"

      });

    }


    /* =====================================================
       GET PROFORMA SNAPSHOT
       ===================================================== */

    const {
      data: proforma,
      error
    } = await supabaseAdmin

      .from("proformas")

      .select("*")

      .eq("id", proformaId)

      .eq("user_id", userId)

      .single();


    /* =====================================================
       PROFORMA NOT FOUND
       ===================================================== */

    if (error) {

      if (error.code === "PGRST116") {

        return res.status(404).json({

          success: false,

          message: "Proforma not found"

        });

      }


      console.error(

        "Get proforma for PDF error:",

        error

      );


      return res.status(500).json({

        success: false,

        message: "Unable to load proforma"

      });

    }


    /* =====================================================
       NORMALIZE ITEMS
       ===================================================== */

    if (typeof proforma.items === "string") {

      try {

        proforma.items =
          JSON.parse(proforma.items);

      } catch (parseError) {

        console.error(

          "Parse proforma items error:",

          parseError

        );

        proforma.items = [];

      }

    }


    /* =====================================================
       GENERATE HTML
       ===================================================== */

    const html =
      proformaTemplate(proforma);


    /* =====================================================
       GENERATE PDF
       ===================================================== */

    const pdfBuffer =
      await generatePdf(html);


    /* =====================================================
       RESPONSE HEADERS
       ===================================================== */

    res.set({

      "Content-Type":
        "application/pdf",

      "Content-Disposition":
        `inline; filename="${proforma.proforma_number}.pdf"`,

      "Content-Length":
        pdfBuffer.length

    });


    /* =====================================================
       SEND PDF
       ===================================================== */

    return res.send(pdfBuffer);


  } catch (error) {

    console.error(

      "Generate proforma PDF error:",

      error

    );


    return res.status(500).json({

      success: false,

      message:
        "Unable to generate proforma PDF"

    });

  }

};


module.exports = {

  generateProformaPdf

};