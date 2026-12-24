const {
    supabaseAdmin
  } = require("../../../config/supabase");
const {
  generatePdf
} = require("../../services/pdf/pdfService");

const {
  invoiceTemplate
} = require("../../services/pdf/templates/invoiceTemplate");


/* =========================================================
   GENERATE INVOICE PDF
   ========================================================= */

const generateInvoicePdf = async (req, res) => {

  try {

    const userId = req.user.id;

    const invoiceId = req.params.id;


    /* =====================================================
       VALIDATION
       ===================================================== */

    if (!invoiceId) {

      return res.status(400).json({

        success: false,

        message: "Invoice ID is required"

      });

    }


    /* =====================================================
       GET INVOICE SNAPSHOT
       ===================================================== */

    const {
      data: invoice,
      error
    } = await supabaseAdmin

      .from("invoices")

      .select("*")

      .eq("id", invoiceId)

      .eq("user_id", userId)

      .single();


    /* =====================================================
       INVOICE NOT FOUND
       ===================================================== */

    if (error) {

      if (error.code === "PGRST116") {

        return res.status(404).json({

          success: false,

          message: "Invoice not found"

        });

      }


      console.error(
        "Get invoice for PDF error:",
        error
      );


      return res.status(500).json({

        success: false,

        message: "Unable to load invoice"

      });

    }


    /* =====================================================
       GENERATE HTML
       ===================================================== */

    const html = invoiceTemplate(invoice);


    /* =====================================================
       GENERATE PDF
       ===================================================== */

    const pdfBuffer = await generatePdf(html);


    /* =====================================================
       RESPONSE HEADERS
       ===================================================== */

    res.set({

      "Content-Type": "application/pdf",

      "Content-Disposition":
        `inline; filename="${invoice.invoice_number}.pdf"`,

      "Content-Length":
        pdfBuffer.length

    });


    /* =====================================================
       SEND PDF
       ===================================================== */

    return res.send(pdfBuffer);


  } catch (error) {

    console.error(
      "Generate invoice PDF error:",
      error
    );


    return res.status(500).json({

      success: false,

      message: "Unable to generate invoice PDF"

    });

  }

};


module.exports = {

  generateInvoicePdf

};