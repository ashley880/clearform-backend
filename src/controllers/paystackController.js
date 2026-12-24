
const crypto = require("crypto");

const { supabaseAdmin } = require("../../config/supabase");
const { sendPaymentReceipt } = require("../services/emailService");


/* =========================================================
   PLAN PRICES
========================================================= */

const PLAN_PRICES = {
  starter: {
    monthly: 499,
    annual: 4990
  },

  business: {
    monthly: 999,
    annual: 9990
  },

  premium: {
    monthly: 1999,
    annual: 19990
  }
};


/* =========================================================
   SEND PAYMENT RECEIPT
   Email failure must never reverse a successful payment.
========================================================= */

const sendReceiptIfNeeded = async ({
  transaction,
  subscription,
  email,
  paidAt,
  paymentChannel
}) => {

  if (transaction.receipt_email_sent_at) {
    return true;
  }

  try {

    if (!email) {
      throw new Error("Customer email address is unavailable");
    }

    await sendPaymentReceipt({
      to: email,
      plan: transaction.plan,
      billingCycle: transaction.billing_cycle,
      amountKes: Number(transaction.amount_kes),
      reference: transaction.reference,
      paidAt,
      periodEnd: subscription.current_period_end,
      paymentChannel
    });

    const { error: updateError } = await supabaseAdmin
      .from("payment_transactions")
      .update({
        receipt_email_sent_at: new Date().toISOString()
      })
      .eq("reference", transaction.reference)
      .eq("user_id", transaction.user_id)
      .is("receipt_email_sent_at", null);

    if (updateError) {
      throw updateError;
    }

    console.log(
      `Payment receipt sent for ${transaction.reference}`
    );

    return true;

  } catch (error) {

    console.error(
      `Payment receipt email failed for ${transaction.reference}:`,
      error.message
    );

    return false;
  }

};


/* =========================================================
   INITIALIZE PAYSTACK CHECKOUT
========================================================= */

const initializePayment = async (req, res) => {

  try {

    const userId = req.user.id;
    const email = req.user.email;

    const { plan, billing_cycle } = req.body;

    if (!PLAN_PRICES[plan]) {
      return res.status(400).json({
        success: false,
        message: "Invalid subscription plan"
      });
    }

    if (!["monthly", "annual"].includes(billing_cycle)) {
      return res.status(400).json({
        success: false,
        message: "Invalid billing cycle"
      });
    }

    if (!process.env.PAYSTACK_SECRET_KEY) {
      throw new Error("Paystack secret key is not configured");
    }

    const amountKes = PLAN_PRICES[plan][billing_cycle];

    const reference = `CF-${crypto.randomUUID()}`;

    const amountSubunits = amountKes * 100;


    /* SAVE PENDING TRANSACTION */

    const { error: insertError } = await supabaseAdmin
      .from("payment_transactions")
      .insert({
        user_id: userId,
        reference,
        plan,
        billing_cycle,
        amount_kes: amountKes,
        currency: "KES",
        status: "pending"
      });

    if (insertError) {
      throw insertError;
    }


    /* INITIALIZE PAYSTACK TRANSACTION */

    const response = await fetch(
      "https://api.paystack.co/transaction/initialize",
      {
        method: "POST",

        headers: {
          Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`,
          "Content-Type": "application/json"
        },

        body: JSON.stringify({
          email,
          amount: amountSubunits,
          currency: "KES",
          reference,

          callback_url:
            `${process.env.FRONTEND_URL}/subscription`,

          channels: [
            "card",
            "mobile_money"
          ],

          metadata: {
            user_id: userId,
            plan,
            billing_cycle
          }
        })
      }
    );

    const data = await response.json();

    if (!response.ok || !data.status) {

      console.error("Paystack initialization error:", data);

      await supabaseAdmin
        .from("payment_transactions")
        .update({ status: "failed" })
        .eq("reference", reference);

      throw new Error(
        data.message || "Unable to initialize payment"
      );
    }

    return res.json({
      success: true,
      authorization_url: data.data.authorization_url,
      reference
    });

  } catch (error) {

    console.error("Initialize payment error:", error);

    return res.status(500).json({
      success: false,
      message: error.message || "Payment initialization failed"
    });

  }

};


/* =========================================================
   VERIFY PAYSTACK PAYMENT
========================================================= */

const verifyPayment = async (req, res) => {

  try {

    const userId = req.user.id;
    const email = req.user.email;
    const { reference } = req.params;

    if (!reference) {
      return res.status(400).json({
        success: false,
        message: "Payment reference is required"
      });
    }

    if (!process.env.PAYSTACK_SECRET_KEY) {
      throw new Error("Paystack secret key is not configured");
    }


    /* FIND USER'S TRANSACTION */

    const {
      data: transaction,
      error: transactionError
    } = await supabaseAdmin
      .from("payment_transactions")
      .select("*")
      .eq("reference", reference)
      .eq("user_id", userId)
      .single();

    if (transactionError || !transaction) {
      return res.status(404).json({
        success: false,
        message: "Payment transaction not found"
      });
    }


    /* ALREADY PROCESSED - RETRY RECEIPT IF NECESSARY */

    if (transaction.status === "success") {

      const {
        data: subscription,
        error: existingSubscriptionError
      } = await supabaseAdmin
        .from("subscriptions")
        .select("*")
        .eq("user_id", userId)
        .single();

      if (existingSubscriptionError) {
        throw existingSubscriptionError;
      }

      const emailSent = await sendReceiptIfNeeded({
        transaction,
        subscription,
        email,
        paidAt: transaction.paid_at,
        paymentChannel: transaction.payment_channel
      });

      return res.json({
        success: true,
        message: "Payment already verified",
        subscription,
        receipt_email_sent: emailSent
      });
    }

    if (transaction.status !== "pending") {
      return res.status(400).json({
        success: false,
        message: "This payment transaction cannot be processed"
      });
    }


    /* VERIFY WITH PAYSTACK */

    const response = await fetch(
      `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
      {
        method: "GET",

        headers: {
          Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`
        }
      }
    );

    const result = await response.json();

    if (!response.ok || !result.status) {
      return res.status(400).json({
        success: false,
        message: "Unable to verify payment with Paystack"
      });
    }


    /* MARK EXPLICITLY FAILED PAYMENTS */

    if (result.data.status === "failed") {

      const { error: failedUpdateError } = await supabaseAdmin
        .from("payment_transactions")
        .update({
          status: "failed",
          updated_at: new Date().toISOString()
        })
        .eq("reference", reference)
        .eq("user_id", userId)
        .eq("status", "pending");

      if (failedUpdateError) {
        throw failedUpdateError;
      }

      return res.status(400).json({
        success: false,
        message: "Payment was declined or failed"
      });
    }


    /* LEAVE OTHER NON-SUCCESS STATUSES PENDING */

    if (result.data.status !== "success") {
      return res.status(400).json({
        success: false,
        message: "Payment has not been completed"
      });
    }


    /* VALIDATE PAYMENT DETAILS */

    const paidAmount = Number(result.data.amount);
    const expectedAmount = Number(transaction.amount_kes) * 100;

    const metadata = result.data.metadata || {};

    if (
      paidAmount !== expectedAmount ||
      result.data.currency !== "KES" ||
      result.data.reference !== reference ||
      String(metadata.user_id) !== String(userId) ||
      metadata.plan !== transaction.plan ||
      metadata.billing_cycle !== transaction.billing_cycle
    ) {
      return res.status(400).json({
        success: false,
        message: "Payment details do not match the transaction"
      });
    }


    /* PROCESS PAYMENT ATOMICALLY */

    const paidAt =
      result.data.paid_at || new Date().toISOString();

    const paymentChannel = result.data.channel || null;

    const {
      data: paymentResult,
      error: processError
    } = await supabaseAdmin.rpc("process_verified_payment", {
      p_reference: reference,
      p_paid_at: paidAt,
      p_payment_channel: paymentChannel
    });

    if (processError) {
      throw processError;
    }


    /* SEND RECEIPT AFTER SUCCESSFUL SUBSCRIPTION ACTIVATION */

    const emailSent = await sendReceiptIfNeeded({
      transaction,
      subscription: paymentResult.subscription,
      email,
      paidAt,
      paymentChannel
    });


    /* RETURN SUCCESS */

    return res.json({
      success: true,
      message: paymentResult.already_processed
        ? "Payment already verified"
        : "Subscription activated successfully",
      subscription: paymentResult.subscription,
      receipt_email_sent: emailSent
    });

  } catch (error) {

    console.error("Verify payment error:", error);

    return res.status(500).json({
      success: false,
      message: error.message || "Payment verification failed"
    });

  }

};


module.exports = {
  initializePayment,
  verifyPayment
};
