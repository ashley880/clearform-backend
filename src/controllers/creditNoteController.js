const {
    supabaseAdmin
  } = require("../../config/supabase");
  
  const {
    calculateDocumentTotals
  } = require("../helpers/calculateDocumentTotals");
  
  
  /* =========================================================
     CREATE CREDIT NOTE
  ========================================================= */
  
  const createCreditNote = async (req, res) => {
  
    try {
  
      const userId = req.user.id;

  
      const {
        invoice_id,
        reason,
        items,
        discount = 0,
        tax_rate,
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
  
  
      if (!reason || !reason.trim()) {
  
        return res.status(400).json({
          success: false,
          message: "Credit note reason is required"
        });
  
      }
  
  
      if (!Array.isArray(items) || items.length === 0) {
  
        return res.status(400).json({
          success: false,
          message: "At least one item is required"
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
         VERIFY INVOICE STATUS
      ===================================================== */
  
      if (invoice.payment_status === "cancelled") {
  
        return res.status(400).json({
          success: false,
          message:
            "Credit notes cannot be created for cancelled invoices"
        });
  
      }
  
  
      /* =====================================================
         GET BUSINESS SETTINGS
      ===================================================== */
  
      const {
        data: settings,
        error: settingsError
      } = await supabaseAdmin
        .from("settings")
        .select("*")
        .eq("user_id", userId)
        .single();
  
  
      if (settingsError || !settings) {
  
        return res.status(400).json({
          success: false,
          message: "Business settings not found"
        });
  
      }
  
  
      /* =====================================================
         CREATE ITEM SNAPSHOTS
      ===================================================== */
  
      const invoiceItems =
        Array.isArray(invoice.items)
          ? invoice.items
          : [];
  
  
      const itemSnapshots = [];
  
  
      for (const requestedItem of items) {
  
        if (!requestedItem.item_id) {
  
          return res.status(400).json({
            success: false,
            message:
              "Each credit note item must contain an item_id"
          });
  
        }
  
  
        const invoiceItem =
          invoiceItems.find(
            item =>
              item.item_id === requestedItem.item_id
          );
  
  
        if (!invoiceItem) {
  
          return res.status(400).json({
            success: false,
            message:
              "Selected item does not exist on this invoice"
          });
  
        }
  
  
        const quantity =
          Number(requestedItem.quantity);
  
  
        const invoiceQuantity =
          Number(invoiceItem.quantity);
  
  
        if (
          !Number.isFinite(quantity) ||
          quantity <= 0
        ) {
  
          return res.status(400).json({
            success: false,
            message:
              `Invalid quantity for ${invoiceItem.name}`
          });
  
        }
  
  
        if (quantity > invoiceQuantity) {
  
          return res.status(400).json({
            success: false,
            message:
              `Credit quantity for ${invoiceItem.name} cannot exceed the invoiced quantity`
          });
  
        }
  
  
        const originalUnitPrice =
        Number(invoiceItem.unit_price);
      
      const lineTotal =
        requestedItem.amount !== undefined &&
        requestedItem.amount !== null &&
        requestedItem.amount !== ''
          ? Number(requestedItem.amount)
          : quantity * originalUnitPrice;
      
      if (
        !Number.isFinite(lineTotal) ||
        lineTotal <= 0
      ) {
        return res.status(400).json({
          success: false,
          message: `Invalid credit amount for ${invoiceItem.name}`
        });
      }
      
      const maximumAmount =
        Number((invoiceQuantity * originalUnitPrice).toFixed(2));
      
      if (lineTotal > maximumAmount) {
        return res.status(400).json({
          success: false,
          message: `Credit amount for ${invoiceItem.name} cannot exceed its original invoiced value.`
        });
      }
      
      const unitPrice =
        lineTotal / quantity;
  
  
        itemSnapshots.push({
  
          item_id:
            invoiceItem.item_id,
  
          name:
            invoiceItem.name,
  
          description:
            invoiceItem.description,
  
          unit:
            invoiceItem.unit,
  
          sku:
            invoiceItem.sku,
  
          quantity,
  
          unit_price:
            Number(unitPrice.toFixed(2)),
  
          line_total:
            Number(lineTotal.toFixed(2))
  
        });
  
      }
  
  
      /* =====================================================
         CALCULATE CREDIT NOTE TOTALS
      ===================================================== */
  
      const totals =
        calculateDocumentTotals({
  
          items: itemSnapshots,
  
          discount,
  
          taxRate:
            tax_rate !== undefined
              ? tax_rate
              : invoice.tax_rate
  
        });
  
  
      /* =====================================================
         GET EXISTING CREDIT NOTES
      ===================================================== */
  
      const {
        data: existingCredits,
        error: creditsError
      } = await supabaseAdmin
        .from("credit_notes")
        .select("total")
        .eq("invoice_id", invoice_id)
        .eq("user_id", userId)
        .eq("status", "issued");
  
  
      if (creditsError) {
  
        console.error(
          "Get existing credit notes error:",
          creditsError
        );
  
        return res.status(500).json({
          success: false,
          message:
            "Unable to calculate existing credit notes"
        });
  
      }  
  
      /* =====================================================
   CALCULATE AVAILABLE CREDIT
===================================================== */

const existingCreditTotal =
  (existingCredits || []).reduce(
    (sum, credit) =>
      sum + Number(credit.total || 0),
    0
  );

const invoiceTotal =
  Number(invoice.total || 0);

const availableCredit =
  invoiceTotal - existingCreditTotal;

if (totals.total > availableCredit) {
  return res.status(400).json({
    success: false,
    message:
      `Credit note amount exceeds the remaining creditable invoice amount of ${availableCredit.toFixed(2)}`
  });
}

      /* =====================================================
         GET NEXT CREDIT NOTE NUMBER
      ===================================================== */
  
      const {
        data: sequenceData,
        error: sequenceError
      } = await supabaseAdmin
        .rpc(
          "get_next_document_number",
          {
            p_user_id: userId,
            p_document_type: "credit_note"
          }
        );
  
  
      if (sequenceError) {
  
        console.error(
          "Credit note number error:",
          sequenceError
        );
  
        return res.status(500).json({
          success: false,
          message:
            "Unable to generate credit note number"
        });
  
      }
  
  
      /* =====================================================
         BUILD CREDIT NOTE NUMBER
      ===================================================== */
  
      const creditNoteNumber =
        `${settings.credit_note_prefix}-${String(sequenceData).padStart(5, "0")}`;
  
  
      /* =====================================================
         SAVE CREDIT NOTE
      ===================================================== */
  
      const {
        data: creditNote,
        error: creditNoteError
      } = await supabaseAdmin
        .rpc("create_credit_note_with_limit", {
          p_user_id: userId,
      
          p_credit_note: {
            credit_note_number: creditNoteNumber,
            invoice_id,
      
            reason: reason.trim(),
      
            business_name: settings.business_name,
            business_phone: settings.business_phone,
            business_email: settings.business_email,
            business_address: settings.business_address,
            business_tax_pin: settings.business_tax_pin,
            business_logo: settings.logo_url,
      
            client_name: invoice.client_name,
            client_phone: invoice.client_phone,
            client_email: invoice.client_email,
            client_address: invoice.client_address,
            client_tax_pin: invoice.client_tax_pin,
      
            items: itemSnapshots,
      
            subtotal: totals.subtotal,
            discount: totals.discount,
            tax_rate: totals.taxRate,
            tax_amount: totals.taxAmount,
            total: totals.total,
      
            notes
          }
        });
      
      if (creditNoteError) {
      
        console.error(
          "Create credit note error:",
          creditNoteError
        );
      
        if (
          creditNoteError.message.includes(
            "CREDIT_NOTE_LIMIT_REACHED"
          )
        ) {
          return res.status(403).json({
            success: false,
            message:
              "Your Starter plan allows 2 credit notes per month. Upgrade your plan for unlimited credit notes."
          });
        }
      
        if (
          creditNoteError.message.includes(
            "SUBSCRIPTION_EXPIRED"
          )
        ) {
          return res.status(403).json({
            success: false,
            message:
             "Your trial or subscription has expired. Existing credit notes remain available in read-only mode."
          });
        }
      
        if (
          creditNoteError.message.includes(
            "SUBSCRIPTION_NOT_FOUND"
          )
        ) {
          return res.status(403).json({
            success: false,
            message:
              "No active subscription was found for your account."
          });
        }
      
        return res.status(500).json({
          success: false,
          message: "Unable to create credit note"
        });
      }
      
      /* =====================================================
   RECALCULATE INVOICE BALANCE
   AFTER CREDIT NOTE
===================================================== */

/* Get all payments */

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
    message:
      "Credit note was created but invoice balance could not be calculated"
  });
}


/* Calculate total paid */

const totalPaid =
  (existingPayments || []).reduce(
    (sum, payment) =>
      sum + Number(payment.amount || 0),
    0
  );


/* Include the NEW credit note */

const totalCredits =
  existingCreditTotal +
  Number(creditNote.total || 0);


/* Calculate remaining balance */

const remainingBalance =
  invoiceTotal -
  totalPaid -
  totalCredits;


/* =====================================================
   CALCULATE REFUND DUE
===================================================== */

const refundDue =
  Math.max(0, -remainingBalance);


/* =====================================================
   CALCULATE OUTSTANDING BALANCE
===================================================== */

const outstandingBalance =
  Math.max(0, remainingBalance);


/* =====================================================
   DETERMINE PAYMENT STATUS
   BASED ONLY ON ACTUAL PAYMENTS
===================================================== */

let paymentStatus = "pending";

if (totalPaid >= invoiceTotal) {
  paymentStatus = "paid";
} else if (totalPaid > 0) {
  paymentStatus = "partially_paid";
}

/* =====================================================
   UPDATE INVOICE PAYMENT STATUS
===================================================== */

const {
  data: updatedInvoice,
  error: statusError
} = await supabaseAdmin
  .from("invoices")
.update({
  payment_status: paymentStatus,
  credit_total: Number(totalCredits.toFixed(2)),
  refund_due: Number(refundDue.toFixed(2))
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

  return res.status(500).json({
    success: false,
    message:
      "Credit note was created but invoice status could not be updated"
  });
}
  
      /* =====================================================
         SUCCESS
      ===================================================== */
  
      return res.status(201).json({

        success: true,
      
        message:
          "Credit note created successfully",
      
        creditNote,
      
        invoice: {
      
          id:
            updatedInvoice.id,
      
          invoice_number:
            updatedInvoice.invoice_number,
      
          total:
            Number(updatedInvoice.total),
      
          total_paid:
            Number(totalPaid.toFixed(2)),

          total_credited:
            Number(totalCredits.toFixed(2)),

          remaining_balance:
            Number(outstandingBalance.toFixed(2)),

          refund_due:
            Number(refundDue.toFixed(2)),

          payment_status:
            updatedInvoice.payment_status
                
     } }); 
  
    } catch (error) {
  
      console.error(
        "Create credit note error:",
        error
      );
  
      return res.status(500).json({
  
        success: false,
  
        message:
          error.message ||
          "Something went wrong while creating the credit note"
  
      });
  
    }
  
  };
  
  
  /* =========================================================
     GET ALL CREDIT NOTES
  ========================================================= */
  
  const getCreditNotes = async (req, res) => {
  
    try {
  
      const userId = req.user.id;
  
      const {
        data: creditNotes,
        error
      } = await supabaseAdmin
        .from("credit_notes")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", {
          ascending: false
        });
  
  
      if (error) {
  
        console.error(
          "Get credit notes error:",
          error
        );
  
        return res.status(500).json({
          success: false,
          message:
            "Unable to retrieve credit notes"
        });
  
      }
  
  
      return res.json({
  
        success: true,
  
        creditNotes
  
      });
  
  
    } catch (error) {
  
      console.error(
        "Get credit notes error:",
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
     GET SINGLE CREDIT NOTE
  ========================================================= */
  
  const getCreditNoteById = async (req, res) => {
  
    try {
  
      const userId = req.user.id;
  
      const creditNoteId =
        req.params.id;
  
  
      const {
        data: creditNote,
        error
      } = await supabaseAdmin
        .from("credit_notes")
        .select("*")
        .eq("id", creditNoteId)
        .eq("user_id", userId)
        .single();
  
  
      if (error) {
  
        if (error.code === "PGRST116") {
  
          return res.status(404).json({
            success: false,
            message:
              "Credit note not found"
          });
  
        }
  
  
        console.error(
          "Get credit note error:",
          error
        );
  
        return res.status(500).json({
          success: false,
          message:
            "Unable to retrieve credit note"
        });
  
      }
  
  
      return res.json({
  
        success: true,
  
        creditNote
  
      });
  
  
    } catch (error) {
  
      console.error(
        "Get credit note error:",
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
   GET CREDIT NOTES FOR A SPECIFIC INVOICE
========================================================= */

const getCreditNotesByInvoice = async (req, res) => {
  try {
    const userId = req.user.id;
    const { invoiceId } = req.params;

    const {
      data: creditNotes,
      error
    } = await supabaseAdmin
      .from("credit_notes")
      .select("*")
      .eq("user_id", userId)
      .eq("invoice_id", invoiceId)
      .order("created_at", {
        ascending: false
      });

    if (error) {
      console.error(
        "Get invoice credit notes error:",
        error
      );

      return res.status(500).json({
        success: false,
        message: "Unable to retrieve invoice credit notes"
      });
    }

    return res.json({
      success: true,
      creditNotes
    });

  } catch (error) {
    console.error(
      "Get invoice credit notes error:",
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
  createCreditNote,
  getCreditNotes,
  getCreditNotesByInvoice,
  getCreditNoteById
};