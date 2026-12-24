const {
    supabaseAdmin
  } = require("../../../config/supabase");
  
  const {
    generatePdf
  } = require("../../services/pdf/pdfService");
  
  const {
    deliveryNoteTemplate
  } = require("../../services/pdf/templates/deliveryNoteTemplate");
  
  
  /* =========================================================
     GENERATE DELIVERY NOTE PDF
     ========================================================= */
  
  const generateDeliveryNotePdf = async (req, res) => {
  
    try {
  
      const userId = req.user.id;
      const deliveryNoteId = req.params.id;
  
  
      /* =====================================================
         VALIDATION
         ===================================================== */
  
      if (!deliveryNoteId) {
  
        return res.status(400).json({
          success: false,
          message: "Delivery Note ID is required"
        });
  
      }
  
  
      /* =====================================================
         GET DELIVERY NOTE SNAPSHOT
         ===================================================== */
  
      const {
        data: deliveryNote,
        error
      } = await supabaseAdmin
  
        .from("delivery_notes")
  
        .select("*")
  
        .eq("id", deliveryNoteId)
  
        .eq("user_id", userId)
  
        .single();
  
  
      /* =====================================================
         DELIVERY NOTE NOT FOUND
         ===================================================== */
  
      if (error) {
  
        if (error.code === "PGRST116") {
  
          return res.status(404).json({
            success: false,
            message: "Delivery Note not found"
          });
  
        }
  
  
        console.error(
          "Get delivery note for PDF error:",
          error
        );
  
  
        return res.status(500).json({
          success: false,
          message: "Unable to load delivery note"
        });
  
      }
  
  
      /* =====================================================
         NORMALIZE ITEMS
         ===================================================== */
  
      if (typeof deliveryNote.items === "string") {
  
        try {
  
          deliveryNote.items =
            JSON.parse(deliveryNote.items);
  
        } catch (parseError) {
  
          console.error(
            "Parse delivery note items error:",
            parseError
          );
  
          deliveryNote.items = [];
  
        }
  
      }
  
  
      /* =====================================================
         GENERATE HTML
         ===================================================== */
  
      const html =
        deliveryNoteTemplate(deliveryNote);
  
  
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
          `inline; filename="${deliveryNote.delivery_note_number}.pdf"`,
  
        "Content-Length":
          pdfBuffer.length
  
      });
  
  
      /* =====================================================
         SEND PDF
         ===================================================== */
  
      return res.send(pdfBuffer);
  
  
    } catch (error) {
  
      console.error(
        "Generate delivery note PDF error:",
        error
      );
  
  
      return res.status(500).json({
  
        success: false,
  
        message:
          "Unable to generate delivery note PDF"
  
      });
  
    }
  
  };
  
  
  module.exports = {
    generateDeliveryNotePdf
  };