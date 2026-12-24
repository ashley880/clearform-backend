const { supabaseAdmin } = require("../../../config/supabase");

const { generatePdf } = require("../../services/pdf/pdfService");

const {
  receiptTemplate
} = require("../../services/receipt/receiptTemplate");

const QRCode = require("qrcode");


// =====================================================
// GENERATE THERMAL RECEIPT PDF
// GET /api/invoices/:id/receipt
// =====================================================

const generateReceiptPdf = async (req, res) => {
  try {

    const userId = req.user.id;
    const invoiceId = req.params.id;


    // -------------------------------------------------
    // VALIDATE INVOICE ID
    // -------------------------------------------------

    if (!invoiceId) {
      return res.status(400).json({
        success: false,
        message: "Invoice ID is required"
      });
    }


    // -------------------------------------------------
    // GET INVOICE
    // -------------------------------------------------

    const { data: invoice, error: invoiceError } =
      await supabaseAdmin
        .from("invoices")
        .select("*")
        .eq("id", invoiceId)
        .eq("user_id", userId)
        .single();


    if (invoiceError) {

      if (invoiceError.code === "PGRST116") {
        return res.status(404).json({
          success: false,
          message: "Invoice not found"
        });
      }

      console.error(
        "Get invoice for receipt PDF error:",
        invoiceError
      );

      return res.status(500).json({
        success: false,
        message: "Unable to load invoice"
      });
    }


    // -------------------------------------------------
    // PARSE ITEMS
    // -------------------------------------------------

    if (typeof invoice.items === "string") {

      try {

        invoice.items = JSON.parse(invoice.items);

      } catch (parseError) {

        console.error(
          "Parse invoice items error:",
          parseError
        );

        invoice.items = [];
      }
    }


    // -------------------------------------------------
    // GET PAYMENTS
    // -------------------------------------------------

    const { data: payments, error: paymentsError } =
      await supabaseAdmin
        .from("invoice_payments")
        .select("*")
        .eq("invoice_id", invoiceId)
        .eq("user_id", userId)
        .order("payment_date", {
          ascending: false
        })
        .order("created_at", {
          ascending: false
        });


    if (paymentsError) {

      console.error(
        "Get invoice payments for receipt error:",
        paymentsError
      );

      return res.status(500).json({
        success: false,
        message: "Unable to load invoice payments"
      });
    }


    // -------------------------------------------------
    // GET ISSUED CREDIT NOTES
    // -------------------------------------------------

    const { data: creditNotes, error: creditNotesError } =
      await supabaseAdmin
        .from("credit_notes")
        .select("total")
        .eq("invoice_id", invoiceId)
        .eq("user_id", userId)
        .eq("status", "issued");


    if (creditNotesError) {

      console.error(
        "Get credit notes for receipt error:",
        creditNotesError
      );

      return res.status(500).json({
        success: false,
        message: "Unable to load invoice credit notes"
      });
    }


    // -------------------------------------------------
    // CALCULATE TOTAL CREDITS
    // -------------------------------------------------

    const totalCredits = (creditNotes || []).reduce(
      (sum, creditNote) => {
        return sum + Number(creditNote.total || 0);
      },
      0
    );


    invoice.total_credits = totalCredits;


    // -------------------------------------------------
    // GENERATE VERIFICATION QR CODE
    // -------------------------------------------------

    let qrDataUrl = null;


    if (invoice.verification_token) {

      const appUrl =
        process.env.APP_URL ||
        "http://localhost:5500";


      const qrPayload =
        `${appUrl}/verify/${invoice.verification_token}`;


      qrDataUrl = await QRCode.toDataURL(
        qrPayload,
        {
          margin: 1,
          width: 300
        }
      );
    }


    // -------------------------------------------------
    // GENERATE RECEIPT HTML
    // -------------------------------------------------

    const html = receiptTemplate(
      invoice,
      payments || [],
      qrDataUrl
    );


    // -------------------------------------------------
    // GENERATE PDF
    // -------------------------------------------------

    const pdfBuffer = await generatePdf(html);


    // -------------------------------------------------
    // SEND PDF
    // -------------------------------------------------

    res.set({
      "Content-Type": "application/pdf",

      "Content-Disposition":
        `inline; filename="${invoice.invoice_number}-receipt.pdf"`,

      "Content-Length":
        pdfBuffer.length
    });


    return res.send(pdfBuffer);


  } catch (error) {

    console.error(
      "Generate thermal receipt error:",
      error
    );

    return res.status(500).json({
      success: false,
      message: "Unable to generate thermal receipt"
    });
  }
};


module.exports = {
  generateReceiptPdf
};