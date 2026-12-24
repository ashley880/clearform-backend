const {
  supabaseAdmin
} = require("../../../config/supabase");

const {
  generatePdf
} = require("../../services/pdf/pdfService");

const {
  purchaseOrderTemplate
} = require("../../services/pdf/templates/purchaseOrderTemplate");


/* =========================================================
   GENERATE PURCHASE ORDER PDF
   ========================================================= */

const generatePurchaseOrderPdf = async (req, res) => {
  try {

    const userId = req.user.id;
    const purchaseOrderId = req.params.id;


    /* =====================================================
       VALIDATION
       ===================================================== */

    if (!purchaseOrderId) {
      return res.status(400).json({
        success: false,
        message: "Purchase Order ID is required"
      });
    }


    /* =====================================================
       GET PURCHASE ORDER SNAPSHOT
       ===================================================== */

    const {
      data: purchaseOrder,
      error
    } = await supabaseAdmin

      .from("purchase_orders")

      .select("*")

      .eq("id", purchaseOrderId)

      .eq("user_id", userId)

      .single();


    /* =====================================================
       PURCHASE ORDER NOT FOUND
       ===================================================== */

    if (error) {

      if (error.code === "PGRST116") {

        return res.status(404).json({
          success: false,
          message: "Purchase Order not found"
        });

      }


      console.error(
        "Get purchase order for PDF error:",
        error
      );


      return res.status(500).json({
        success: false,
        message: "Unable to load purchase order"
      });

    }


    /* =====================================================
       NORMALIZE ITEMS
       ===================================================== */

    if (typeof purchaseOrder.items === "string") {

      try {

        purchaseOrder.items =
          JSON.parse(purchaseOrder.items);

      } catch (parseError) {

        console.error(
          "Parse purchase order items error:",
          parseError
        );

        purchaseOrder.items = [];

      }

    }


    /* =====================================================
       GENERATE HTML
       ===================================================== */

    const html =
      purchaseOrderTemplate(purchaseOrder);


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
        `inline; filename="${purchaseOrder.purchase_order_number}.pdf"`,

      "Content-Length":
        pdfBuffer.length

    });


    /* =====================================================
       SEND PDF
       ===================================================== */

    return res.send(pdfBuffer);


  } catch (error) {

    console.error(
      "Generate purchase order PDF error:",
      error
    );


    return res.status(500).json({

      success: false,

      message:
        "Unable to generate purchase order PDF"

    });

  }
};


module.exports = {
  generatePurchaseOrderPdf
};