/* =====================================================
   DASHBOARD CONTROLLER
   ===================================================== */

   const {
    supabaseAdmin
  } = require("../../config/supabase");
  
  
  /* =====================================================
     GET DASHBOARD
     ===================================================== */
  
  const getDashboard = async (req, res) => {
    try {
  
      const userId = req.user.id;
  
  
      /* =================================================
         GET DOCUMENT COUNTS
         ================================================= */
  
      const [
        invoicesResult,
        quotationsResult,
        proformasResult,
        creditNotesResult,
        purchaseOrdersResult,
        deliveryNotesResult
      ] = await Promise.all([
  
        supabaseAdmin
          .from("invoices")
          .select("id", { count: "exact", head: true })
          .eq("user_id", userId),
  
        supabaseAdmin
          .from("quotations")
          .select("id", { count: "exact", head: true })
          .eq("user_id", userId),
  
        supabaseAdmin
          .from("proformas")
          .select("id", { count: "exact", head: true })
          .eq("user_id", userId),
  
        supabaseAdmin
          .from("credit_notes")
          .select("id", { count: "exact", head: true })
          .eq("user_id", userId),
  
        supabaseAdmin
          .from("purchase_orders")
          .select("id", { count: "exact", head: true })
          .eq("user_id", userId),
  
        supabaseAdmin
          .from("delivery_notes")
          .select("id", { count: "exact", head: true })
          .eq("user_id", userId)
  
      ]);
  
  
      /* =================================================
         GET INVOICE SUMMARY
         ================================================= */
  
      const [
        paidInvoicesResult,
        partiallyPaidInvoicesResult,
        pendingInvoicesResult,
        paymentsResult
      ] = await Promise.all([
  
        supabaseAdmin
          .from("invoices")
          .select("id", { count: "exact", head: true })
          .eq("user_id", userId)
          .eq("payment_status", "paid"),
  
        supabaseAdmin
          .from("invoices")
          .select("id", { count: "exact", head: true })
          .eq("user_id", userId)
          .eq("payment_status", "partially_paid"),
  
        supabaseAdmin
          .from("invoices")
          .select("id", { count: "exact", head: true })
          .eq("user_id", userId)
          .eq("payment_status", "pending"),
  
        supabaseAdmin
          .from("invoice_payments")
          .select("amount")
          .eq("user_id", userId)
  
      ]);
  
      /* =================================================
   GET BUSINESS INFORMATION
   ================================================= */

const [
  userResult,
  settingsResult
] = await Promise.all([

  supabaseAdmin
    .from("users")
    .select("full_name, email")
    .eq("id", userId)
    .single(),

  supabaseAdmin
    .from("settings")
    .select(`
      business_name,
      logo_url
    `)
    .eq("user_id", userId)
    .single()

]);
  
      /* =================================================
   GET RECENT INVOICES
   ================================================= */

const recentInvoicesResult = await supabaseAdmin
.from("invoices")
.select(`
  id,
  invoice_number,
  client_name,
  total,
  payment_status,
  invoice_date
`)
.eq("user_id", userId)
.order("invoice_date", { ascending: false })
.limit(5);


/* =================================================
   GET RECENT ACTIVITY
   ================================================= */

   const [
    recentInvoicesActivity,
    recentQuotationsActivity,
    recentProformasActivity,
    recentCreditNotesActivity,
    recentPurchaseOrdersActivity,
    recentDeliveryNotesActivity,
    recentPaymentsActivity,
    recentExpensesActivity
  ] = await Promise.all([
  
    supabaseAdmin
      .from("invoices")
      .select(
        "id, invoice_number, client_name, created_at"
      )
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(5),
  
    supabaseAdmin
      .from("quotations")
      .select(
        "id, quotation_number, client_name, created_at"
      )
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(5),
  
    supabaseAdmin
      .from("proformas")
      .select(
        "id, proforma_number, client_name, created_at"
      )
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(5),
  
    supabaseAdmin
      .from("credit_notes")
      .select(
        "id, credit_note_number, client_name, created_at"
      )
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(5),
  
    supabaseAdmin
      .from("purchase_orders")
      .select(
        "id, purchase_order_number, supplier_name, created_at"
      )
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(5),
  
    supabaseAdmin
      .from("delivery_notes")
      .select(
        "id, delivery_note_number, client_name, created_at"
      )
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(5),
  
    supabaseAdmin
      .from("invoice_payments")
      .select(
        "id, invoice_id, amount, payment_method, created_at"
      )
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(5),
  
    supabaseAdmin
      .from("expenses")
      .select(
        "id, expense_number, category, amount, created_at"
      )
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(5)
  
  ]);

      /* =================================================
         CHECK FOR QUERY ERRORS
         ================================================= */
  
         const queryResults = [

          invoicesResult,
          quotationsResult,
          proformasResult,
          creditNotesResult,
          purchaseOrdersResult,
          deliveryNotesResult,
        
          paidInvoicesResult,
          partiallyPaidInvoicesResult,
          pendingInvoicesResult,
          paymentsResult,
        
          userResult,
          settingsResult,
        
          recentInvoicesResult,
        
          recentInvoicesActivity,
          recentQuotationsActivity,
          recentProformasActivity,
          recentCreditNotesActivity,
          recentPurchaseOrdersActivity,
          recentDeliveryNotesActivity,
          recentPaymentsActivity,
          recentExpensesActivity
        
        ];
  
      const failedQuery = queryResults.find(
        result => result.error
      );
  
      if (failedQuery) {
  
        console.error(
          "Dashboard query error:",
          failedQuery.error
        );
  
        return res.status(500).json({
          success: false,
          message:
            "Failed to retrieve dashboard data",
          error:
            failedQuery.error.message
        });
  
      }
  
      /* =================================================
   BUILD RECENT ACTIVITY
   ================================================= */

const recentActivity = [

  ...(recentInvoicesActivity.data || []).map(
    invoice => ({
      type: "invoice",
      message:
        `Invoice ${invoice.invoice_number} created`,
      reference:
        invoice.invoice_number,
      name:
        invoice.client_name,
      date:
        invoice.created_at
    })
  ),

  ...(recentQuotationsActivity.data || []).map(
    quotation => ({
      type: "quotation",
      message:
        `Quotation ${quotation.quotation_number} created`,
      reference:
        quotation.quotation_number,
      name:
        quotation.client_name,
      date:
        quotation.created_at
    })
  ),

  ...(recentProformasActivity.data || []).map(
    proforma => ({
      type: "proforma",
      message:
        `Proforma ${proforma.proforma_number} created`,
      reference:
        proforma.proforma_number,
      name:
        proforma.client_name,
      date:
        proforma.created_at
    })
  ),

  ...(recentCreditNotesActivity.data || []).map(
    creditNote => ({
      type: "credit_note",
      message:
        `Credit note ${creditNote.credit_note_number} issued`,
      reference:
        creditNote.credit_note_number,
      name:
        creditNote.client_name,
      date:
        creditNote.created_at
    })
  ),

  ...(recentPurchaseOrdersActivity.data || []).map(
    purchaseOrder => ({
      type: "purchase_order",
      message:
        `Purchase order ${purchaseOrder.purchase_order_number} created`,
      reference:
        purchaseOrder.purchase_order_number,
      name:
        purchaseOrder.supplier_name,
      date:
        purchaseOrder.created_at
    })
  ),

  ...(recentDeliveryNotesActivity.data || []).map(
    deliveryNote => ({
      type: "delivery_note",
      message:
        `Delivery note ${deliveryNote.delivery_note_number} created`,
      reference:
        deliveryNote.delivery_note_number,
      name:
        deliveryNote.client_name,
      date:
        deliveryNote.created_at
    })
  ),

  ...(recentPaymentsActivity.data || []).map(
    payment => ({
      type: "payment",
      message:
        `Payment of ${Number(payment.amount).toFixed(2)} received`,
      reference:
        payment.payment_method,
      name:
        null,
      date:
        payment.created_at
    })
  ),

  ...(recentExpensesActivity.data || []).map(
    expense => ({
      type: "expense",
      message:
        `Expense ${expense.expense_number} recorded`,
      reference:
        expense.expense_number,
      name:
        expense.category,
      date:
        expense.created_at
    })
  )

]
  .sort(
    (a, b) =>
      new Date(b.date) -
      new Date(a.date)
  )
  .slice(0, 10);
  
      /* =================================================
         CALCULATE TOTAL PAYMENTS RECEIVED
         ================================================= */
  
      const paymentsReceived =
        (paymentsResult.data || []).reduce(
          (total, payment) => {
  
            return (
              total +
              Number(payment.amount || 0)
            );
  
          },
          0
        );
  
  
      /* =================================================
         RESPONSE
         ================================================= */
  
      return res.status(200).json({
  
        success: true,
  
        message:
          "Dashboard data retrieved successfully",
  
        dashboard: {
  
          user_id: userId,

          business: {
            name:
              settingsResult.data?.business_name || null,
          
            logo:
              settingsResult.data?.logo_url || null,
          
            user_name:
              userResult.data?.full_name || null,
          
            email:
              userResult.data?.email || null
          },  
  
          document_counts: {
  
            invoices:
              invoicesResult.count || 0,
  
            quotations:
              quotationsResult.count || 0,
  
            proformas:
              proformasResult.count || 0,
  
            credit_notes:
              creditNotesResult.count || 0,
  
            purchase_orders:
              purchaseOrdersResult.count || 0,
  
            delivery_notes:
              deliveryNotesResult.count || 0
  
          },
  
          invoice_summary: {
  
            paid:
              paidInvoicesResult.count || 0,
  
            partially_paid:
              partiallyPaidInvoicesResult.count || 0,
  
            pending:
              pendingInvoicesResult.count || 0
  
          },
  
          payment_summary: {

            received:
              Math.round(
                paymentsReceived * 100
              ) / 100
          
          },
          
          recent_invoices:
            recentInvoicesResult.data || [],

            recent_activity:
             recentActivity
  
        }
  
      });
  
    } catch (error) {
  
      console.error(
        "Get dashboard error:",
        error
      );
  
      return res.status(500).json({
  
        success: false,
  
        message:
          "Failed to retrieve dashboard data",
  
        error:
          error.message
  
      });
  
    }
  };
  

  /* =====================================================
     EXPORTS
     ===================================================== */
  
  module.exports = {
    getDashboard
  };