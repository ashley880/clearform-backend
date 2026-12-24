const {
  supabaseAdmin
} = require("../../../config/supabase");
  
const {
  generatePdf
} = require("../../services/pdf/pdfService");
  
const creditNoteTemplate =
  require("../../services/pdf/templates/creditNoteTemplate");
  
  
  /* =========================================================
     GENERATE CREDIT NOTE PDF
     ========================================================= */
  
  const generateCreditNotePdf = async (req, res) => {
  
    try {
  
      const userId = req.user.id;
  
      const creditNoteId =
        req.params.id;
  
  
      /* =====================================================
         GET CREDIT NOTE
         ===================================================== */
  
      const {
        data: creditNote,
        error: creditNoteError
      } = await supabaseAdmin
  
        .from("credit_notes")
  
        .select("*")
  
        .eq("id", creditNoteId)
  
        .eq("user_id", userId)
  
        .single();
  
  
      if (
        creditNoteError ||
        !creditNote
      ) {
  
        if (
          creditNoteError?.code === "PGRST116"
        ) {
  
          return res.status(404).json({
  
            success: false,
  
            message:
              "Credit note not found"
  
          });
  
        }
  
  
        console.error(
          "Get credit note for PDF error:",
          creditNoteError
        );
  
  
        return res.status(500).json({
  
          success: false,
  
          message:
            "Unable to retrieve credit note"
  
        });
  
      }
  
  
      /* =====================================================
         GET ORIGINAL INVOICE
         ===================================================== */
  
      const {
        data: invoice,
        error: invoiceError
      } = await supabaseAdmin
  
        .from("invoices")
  
        .select("*")
  
        .eq(
          "id",
          creditNote.invoice_id
        )
  
        .eq(
          "user_id",
          userId
        )
  
        .single();
  
  
      if (
        invoiceError ||
        !invoice
      ) {
  
        if (
          invoiceError?.code === "PGRST116"
        ) {
  
          return res.status(404).json({
  
            success: false,
  
            message:
              "Original invoice not found"
  
          });
  
        }
  
  
        console.error(
          "Get original invoice for credit note PDF error:",
          invoiceError
        );
  
  
        return res.status(500).json({
  
          success: false,
  
          message:
            "Unable to retrieve original invoice"
  
        });
  
      }
  
  
      /* =====================================================
         BUILD HTML
         ===================================================== */
  
      const html =
        creditNoteTemplate({
  
          creditNote,
  
          invoice
  
        });
  
  
      /* =====================================================
         GENERATE PDF
         ===================================================== */
  
      const pdfBuffer =
        await generatePdf(html);
  
  
      /* =====================================================
         SEND PDF
         ===================================================== */
  
      res.set({
  
        "Content-Type":
          "application/pdf",
  
        "Content-Disposition":
          `inline; filename="${creditNote.credit_note_number}.pdf"`,
  
        "Content-Length":
          pdfBuffer.length
  
      });
  
  
      return res.send(pdfBuffer);
  
  
    } catch (error) {
  
      console.error(
        "Generate credit note PDF error:",
        error
      );
  
  
      return res.status(500).json({
  
        success: false,
  
        message:
          error.message ||
          "Something went wrong while generating the credit note PDF"
  
      });
  
    }
  
  };
  
  
  module.exports = {
  
    generateCreditNotePdf
  
  };