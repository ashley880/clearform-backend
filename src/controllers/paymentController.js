const {
    supabaseAdmin
  } = require("../../config/supabase");
  
  
  /* =========================================================
     CREATE PAYMENT
  ========================================================= */
  
  const createPayment = async (req, res) => {
  
    try {
  
      const userId = req.user.id;
  
      const {
        invoice_id,
        amount,
        payment_method = "cash",
        payment_date,
        reference = null,
        notes = null
      } = req.body;
  
  
      /* =====================================================
         VALIDATION
      ===================================================== */
  
      if (!invoice_id) {
  
        return res.status(400).json({
          success: false,
          message: "Invoice ID is required"
        });
  
      }
  
  
      const paymentAmount = Number(amount);
  
  
      if (
        !Number.isFinite(paymentAmount) ||
        paymentAmount <= 0
      ) {
  
        return res.status(400).json({
          success: false,
          message: "Payment amount must be greater than zero"
        });
  
      }
  
  
      /* =====================================================
         GET INVOICE
      ===================================================== */
  
      const {
        data: invoice,
        error: invoiceError
      } = await supabaseAdmin
        .from("invoices")
        .select("*")
        .eq("id", invoice_id)
        .eq("user_id", userId)
        .single();
  
  
      if (invoiceError || !invoice) {
  
        return res.status(404).json({
          success: false,
          message: "Invoice not found"
        });
  
      }
  
  
      /* =====================================================
         CHECK INVOICE STATUS
      ===================================================== */
  
      if (invoice.payment_status === "paid") {
  
        return res.status(400).json({
          success: false,
          message: "This invoice has already been fully paid"
        });
  
      }
  
  
      /* =====================================================
         GET EXISTING PAYMENTS
      ===================================================== */
  
      const {
        data: existingPayments,
        error: paymentsError
      } = await supabaseAdmin
        .from("invoice_payments")
        .select("amount")
        .eq("invoice_id", invoice_id)
        .eq("user_id", userId);
  
  
      if (paymentsError) {
  
        console.error(
          "Get invoice payments error:",
          paymentsError
        );
  
        return res.status(500).json({
          success: false,
          message: "Unable to calculate invoice balance"
        });
  
      }
  
      /* =====================================================
   GET EXISTING CREDIT NOTES
===================================================== */

const {
  data: existingCreditNotes,
  error: creditNotesError
} = await supabaseAdmin
  .from("credit_notes")
  .select("total")
  .eq("invoice_id", invoice_id)
  .eq("user_id", userId)
  .eq("status", "issued");


if (creditNotesError) {

  console.error(
    "Get invoice credit notes error:",
    creditNotesError
  );

  return res.status(500).json({
    success: false,
    message: "Unable to calculate invoice credit balance"
  });

}
  
      /* =====================================================
         CALCULATE TOTAL PAID
      ===================================================== */
  
      const totalPaid = existingPayments.reduce(
        (sum, payment) =>
          sum + Number(payment.amount || 0),
        0
      );
      
      
      /* =====================================================
         CALCULATE TOTAL CREDITED
      ===================================================== */
      
      const totalCredits = existingCreditNotes.reduce(
        (sum, creditNote) =>
          sum + Number(creditNote.total || 0),
        0
      );
      
      
      const invoiceTotal =
        Number(invoice.total);
      
      
      const remainingBalance =
        invoiceTotal -
        totalPaid -
        totalCredits;
  
  
      /* =====================================================
         PREVENT OVERPAYMENT
      ===================================================== */
  
      if (paymentAmount > remainingBalance) {
  
        return res.status(400).json({
          success: false,
          message:
            `Payment exceeds the remaining invoice balance of ${remainingBalance.toFixed(2)}`
        });
  
      }
  
  
      /* =====================================================
         CREATE PAYMENT
      ===================================================== */
  
      const paymentData = {
  
        user_id:
          userId,
  
        invoice_id:
          invoice_id,
  
        amount:
          Number(paymentAmount.toFixed(2)),
  
        payment_method:
          payment_method,
  
        reference,
  
        notes
  
      };
  
  
      if (payment_date) {
  
        paymentData.payment_date =
          payment_date;
  
      }
  
  
      const {
        data: payment,
        error: paymentError
      } = await supabaseAdmin
        .from("invoice_payments")
        .insert(paymentData)
        .select()
        .single();
  
  
      if (paymentError) {
  
        console.error(
          "Create payment error:",
          paymentError
        );
  
        return res.status(500).json({
          success: false,
          message: "Unable to record payment"
        });
  
      }
  
  
      /* =====================================================
   CALCULATE NEW PAYMENT STATUS
===================================================== */

const newTotalPaid =
totalPaid + paymentAmount;


const newRemainingBalance =
invoiceTotal -
newTotalPaid -
totalCredits;


let paymentStatus = "pending";


if (newRemainingBalance <= 0) {

paymentStatus = "paid";

} else if (
newTotalPaid > 0 ||
totalCredits > 0
) {

paymentStatus = "partially_paid";

}
  
  
      /* =====================================================
         UPDATE INVOICE STATUS
      ===================================================== */
  
      const {
        data: updatedInvoice,
        error: statusError
      } = await supabaseAdmin
        .from("invoices")
        .update({
          payment_status:
            paymentStatus
        })
        .eq("id", invoice_id)
        .eq("user_id", userId)
        .select()
        .single();
  
  
      if (statusError) {
  
        console.error(
          "Update invoice payment status error:",
          statusError
        );
  
        /*
          Payment was created but invoice status
          could not be updated.
        */
  
        return res.status(500).json({
          success: false,
          message:
            "Payment was recorded but invoice status could not be updated"
        });
  
      }
  
  
      /* =====================================================
         SUCCESS
      ===================================================== */
  
      return res.status(201).json({
  
        success: true,
  
        message:
          "Payment recorded successfully",
  
        payment,
  
        invoice: {
  
          id:
            updatedInvoice.id,
  
          invoice_number:
            updatedInvoice.invoice_number,
  
          total:
            Number(updatedInvoice.total),
  
          total_paid:
            Number(newTotalPaid.toFixed(2)),
  
            remaining_balance:
            Number(
              newRemainingBalance.toFixed(2)
            ),
            
          payment_status:
            updatedInvoice.payment_status
  
        }
  
      });
  
  
    } catch (error) {
  
      console.error(
        "Create payment error:",
        error
      );
  
      return res.status(500).json({
  
        success: false,
  
        message:
          error.message ||
          "Something went wrong while recording the payment"
  
      });
  
    }
  
  };
  
  
  /* =========================================================
     GET ALL PAYMENTS
  ========================================================= */
  
  const getPayments = async (req, res) => {
  
    try {
  
      const userId = req.user.id;
  
  
      const {
        data: payments,
        error
      } = await supabaseAdmin
        .from("invoice_payments")
        .select(`
          *,
          invoices (
            invoice_number,
            client_name,
            total,
            payment_status
          )
        `)
        .eq("user_id", userId)
        .order("created_at", {
          ascending: false
        });
  
  
      if (error) {
  
        console.error(
          "Get payments error:",
          error
        );
  
        return res.status(500).json({
          success: false,
          message: "Unable to retrieve payments"
        });
  
      }
  
  
      return res.json({
  
        success: true,
  
        payments
  
      });
  
  
    } catch (error) {
  
      console.error(
        "Get payments error:",
        error
      );
  
      return res.status(500).json({
  
        success: false,
  
        message:
          "Something went wrong"
  
      });
  
    }
  
  };
  
  
  /* =========================================================
     GET SINGLE PAYMENT
  ========================================================= */
  
  const getPaymentById = async (req, res) => {
  
    try {
  
      const userId = req.user.id;
      const paymentId = req.params.id;
  
  
      const {
        data: payment,
        error
      } = await supabaseAdmin
        .from("invoice_payments")
        .select(`
          *,
          invoices (
            invoice_number,
            client_name,
            total,
            payment_status
          )
        `)
        .eq("id", paymentId)
        .eq("user_id", userId)
        .single();
  
  
      if (error) {
  
        if (error.code === "PGRST116") {
  
          return res.status(404).json({
            success: false,
            message: "Payment not found"
          });
  
        }
  
  
        console.error(
          "Get payment error:",
          error
        );
  
        return res.status(500).json({
          success: false,
          message: "Unable to retrieve payment"
        });
  
      }
  
  
      return res.json({
  
        success: true,
  
        payment
  
      });
  
  
    } catch (error) {
  
      console.error(
        "Get payment error:",
        error
      );
  
      return res.status(500).json({
  
        success: false,
  
        message:
          "Something went wrong"
  
      });
  
    }
  
  };
  
  
  
  /* =========================================================
     GET PAYMENTS FOR INVOICE
  ========================================================= */
  
  const getInvoicePayments = async (req, res) => {
  
    try {
  
      const userId = req.user.id;
      const invoiceId = req.params.id;
  
  
      /* =====================================================
         VERIFY INVOICE BELONGS TO USER
      ===================================================== */
  
      const {
        data: invoice,
        error: invoiceError
      } = await supabaseAdmin
        .from("invoices")
        .select("id")
        .eq("id", invoiceId)
        .eq("user_id", userId)
        .single();
  
  
      if (invoiceError || !invoice) {
  
        return res.status(404).json({
          success: false,
          message: "Invoice not found"
        });
  
      }
  
  
      /* =====================================================
         GET PAYMENTS
      ===================================================== */
  
      const {
        data: payments,
        error
      } = await supabaseAdmin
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
  
  
      if (error) {
  
        console.error(
          "Get invoice payments error:",
          error
        );
  
        return res.status(500).json({
          success: false,
          message: "Unable to retrieve invoice payments"
        });
  
      }
  
  
      return res.json({
        success: true,
        payments
      });
  
  
    } catch (error) {
  
      console.error(
        "Get invoice payments error:",
        error
      );
  
      return res.status(500).json({
        success: false,
        message: "Something went wrong"
      });
  
    }
  
  };
  
  
  /* =========================================================
     EXPORT
  ========================================================= */
  
  module.exports = {
  
    // keep your existing exports
    createPayment,
  
    getPayments,
    getPaymentById,
    getInvoicePayments
  
  };

  