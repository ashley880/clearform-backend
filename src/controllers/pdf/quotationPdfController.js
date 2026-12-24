const {
    supabaseAdmin
  } = require("../../../config/supabase");
  
  const {
    generatePdf
  } = require("../../services/pdf/pdfService");
  
  const {
    quotationTemplate
  } = require("../../services/pdf/templates/quotationTemplate");
  
  
  /* =========================================================
     GENERATE QUOTATION PDF
     ========================================================= */
  
  const generateQuotationPdf = async (req, res) => {
  
    try {
  
      const userId = req.user.id;
  
      const quotationId = req.params.id;
  
  
      /* =====================================================
         VALIDATION
         ===================================================== */
  
      if (!quotationId) {
  
        return res.status(400).json({
  
          success: false,
  
          message: "Quotation ID is required"
  
        });
  
      }
  
  
      /* =====================================================
         GET QUOTATION SNAPSHOT
         ===================================================== */
  
      const {
        data: quotation,
        error
      } = await supabaseAdmin
  
        .from("quotations")
  
        .select("*")
  
        .eq("id", quotationId)
  
        .eq("user_id", userId)
  
        .single();
  
  
      /* =====================================================
         QUOTATION NOT FOUND
         ===================================================== */
  
      if (error) {
  
        if (error.code === "PGRST116") {
  
          return res.status(404).json({
  
            success: false,
  
            message: "Quotation not found"
  
          });
  
        }
  
  
        console.error(
          "Get quotation for PDF error:",
          error
        );
  
  
        return res.status(500).json({
  
          success: false,
  
          message: "Unable to load quotation"
  
        });
  
      }
  
  
      /* =====================================================
         GENERATE HTML
         ===================================================== */
  
      const html = quotationTemplate(quotation);
  
  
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
          `inline; filename="${quotation.quotation_number}.pdf"`,
  
        "Content-Length":
          pdfBuffer.length
  
      });
  
  
      /* =====================================================
         SEND PDF
         ===================================================== */
  
      return res.send(pdfBuffer);
  
  
    } catch (error) {
  
      console.error(
        "Generate quotation PDF error:",
        error
      );
  
  
      return res.status(500).json({
  
        success: false,
  
        message: "Unable to generate quotation PDF"
  
      });
  
    }
  
  };
  
  
  module.exports = {
  
    generateQuotationPdf
  
  };