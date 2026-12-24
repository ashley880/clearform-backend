const { supabaseAdmin } = require("../../config/supabase");


// =====================================================
// VERIFY INVOICE
// GET /api/public/verify/:token
// =====================================================

const verifyInvoice = async (req, res) => {
  try {

    const { token } = req.params;


    // -------------------------------------------------
    // VALIDATE TOKEN
    // -------------------------------------------------

    if (!token) {
      return res.status(400).json({
        success: false,
        message: "Verification token is required"
      });
    }


    // -------------------------------------------------
    // FIND INVOICE
    // -------------------------------------------------

    const {
      data: invoice,
      error: invoiceError
    } = await supabaseAdmin
      .from("invoices")
      .select(`
        id,
        invoice_number,
        invoice_date,
        business_name,
        business_phone,
        business_email,
        business_address,
        business_tax_pin,
        client_name,
        subtotal,
        discount,
        tax_rate,
        tax_amount,
        total,
        payment_status,
        credit_total,
        refund_due,
        verification_token
      `)
      .eq("verification_token", token)
      .single();


    // -------------------------------------------------
    // HANDLE NOT FOUND
    // -------------------------------------------------

    if (invoiceError) {

      if (invoiceError.code === "PGRST116") {
        return res.status(404).json({
          success: false,
          verified: false,
          message: "Invoice not found or verification token is invalid"
        });
      }

      console.error(
        "Verify invoice error:",
        invoiceError
      );

      return res.status(500).json({
        success: false,
        message: "Unable to verify invoice"
      });
    }


    // -------------------------------------------------
    // SUCCESS
    // -------------------------------------------------

    return res.status(200).json({
      success: true,
      verified: true,
      message: "Invoice verified successfully",
      invoice
    });


  } catch (error) {

    console.error(
      "Verify invoice error:",
      error
    );

    return res.status(500).json({
      success: false,
      message: "Something went wrong while verifying the invoice"
    });
  }
};


module.exports = {
  verifyInvoice
};