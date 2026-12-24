const {
    supabaseAdmin
  } = require("../../config/supabase");
  
  const ExcelJS = require("exceljs");

  const {
    getUserSubscription,
    getEffectivePlan
  } = require("../services/subscriptionService");


  /* CHECK REPORT ACCESS */
const checkReportAccess = async (userId, requiredPlans) => {
  try {
    const subscription = await getUserSubscription(userId);
    const plan = getEffectivePlan(subscription);

    if (plan === "expired") {
      return {
        allowed: false,
        message: "Your trial or subscription has expired. Please upgrade to continue."
      };
    }

    if (!requiredPlans.includes(plan)) {
      return {
        allowed: false,
        message: "This report is not available on your current plan. Upgrade to access it."
      };
    }

    return { allowed: true };

  } catch (error) {
    return {
      allowed: false,
      message: "No active subscription was found for your account."
    };
  }
};
  
  /* =========================================================
     GET REPORT SUMMARY
     ========================================================= */
  
  const getReportSummary = async (req, res) => {
  
    try {
  
      const userId = req.user.id;

      const access = await checkReportAccess(userId, ["starter", "business", "premium"]);

        if (!access.allowed) {
          return res.status(403).json({
            success: false,
            message: access.message
          });
        }
  
      const {
        from,
        to
      } = req.query;
  
  
      /* =====================================================
         VALIDATE DATE RANGE
         ===================================================== */
  
      if (from) {
  
        const parsedFrom =
          new Date(from);
  
        if (
          Number.isNaN(
            parsedFrom.getTime()
          )
        ) {
  
          return res.status(400).json({
            success: false,
            message:
              "Invalid from date"
          });
  
        }
  
      }
  
  
      if (to) {
  
        const parsedTo =
          new Date(to);
  
        if (
          Number.isNaN(
            parsedTo.getTime()
          )
        ) {
  
          return res.status(400).json({
            success: false,
            message:
              "Invalid to date"
          });
  
        }
  
      }
  
  
      if (
        from &&
        to &&
        new Date(from) > new Date(to)
      ) {
  
        return res.status(400).json({
          success: false,
          message:
            "From date cannot be after to date"
        });
  
      }
  
  
      /* =====================================================
         BUILD DATE RANGES
         ===================================================== */
  
      const fromDate =
        from || null;
  
      const toDate =
        to || null;
  
  
      /* =====================================================
         GET INVOICES
         ===================================================== */
  
      let invoiceQuery =
        supabaseAdmin
          .from("invoices")
          .select(
            "id, total, payment_status, credit_total, refund_due, invoice_date"
          )
          .eq(
            "user_id",
            userId
          );
  
  
      if (fromDate) {
  
        invoiceQuery =
          invoiceQuery.gte(
            "invoice_date",
            fromDate
          );
  
      }
  
  
      if (toDate) {
  
        invoiceQuery =
          invoiceQuery.lte(
            "invoice_date",
            toDate
          );
  
      }
  
  
      const {
        data: invoices,
        error: invoiceError
      } = await invoiceQuery;
  
  
      if (invoiceError) {
  
        console.error(
          "Report invoice error:",
          invoiceError
        );
  
        return res.status(500).json({
          success: false,
          message:
            "Unable to retrieve invoice report data"
        });
  
      }
  
  
      /* =====================================================
         GET PAYMENTS
         ===================================================== */
  
      let paymentQuery =
        supabaseAdmin
          .from("invoice_payments")
          .select(
            "id, invoice_id, amount, payment_date"
          )
          .eq(
            "user_id",
            userId
          );
  
  
      if (fromDate) {
  
        paymentQuery =
          paymentQuery.gte(
            "payment_date",
            fromDate
          );
  
      }
  
  
      if (toDate) {
  
        paymentQuery =
          paymentQuery.lte(
            "payment_date",
            toDate
          );
  
      }
  
  
      const {
        data: payments,
        error: paymentError
      } = await paymentQuery;
  
  
      if (paymentError) {
  
        console.error(
          "Report payment error:",
          paymentError
        );
  
        return res.status(500).json({
          success: false,
          message:
            "Unable to retrieve payment report data"
        });
  
      }
  
  
      /* =====================================================
         GET EXPENSES
         ===================================================== */
  
      let expenseQuery =
        supabaseAdmin
          .from("expenses")
          .select(
            "id, amount, expense_date, category"
          )
          .eq(
            "user_id",
            userId
          );
  
  
      if (fromDate) {
  
        expenseQuery =
          expenseQuery.gte(
            "expense_date",
            fromDate
          );
  
      }
  
  
      if (toDate) {
  
        expenseQuery =
          expenseQuery.lte(
            "expense_date",
            toDate
          );
  
      }
  
  
      const {
        data: expenses,
        error: expenseError
      } = await expenseQuery;
  
  
      if (expenseError) {
  
        console.error(
          "Report expense error:",
          expenseError
        );
  
        return res.status(500).json({
          success: false,
          message:
            "Unable to retrieve expense report data"
        });
  
      }
  
  
      /* =====================================================
         CALCULATE REVENUE
         ===================================================== */
  
      const revenue =
        payments.reduce(
          (sum, payment) => {
  
            return (
              sum +
              Number(
                payment.amount || 0
              )
            );
  
          },
          0
        );
  
  
      /* =====================================================
         CALCULATE EXPENSES
         ===================================================== */
  
      const totalExpenses =
        expenses.reduce(
          (sum, expense) => {
  
            return (
              sum +
              Number(
                expense.amount || 0
              )
            );
  
          },
          0
        );
  
  
      /* =====================================================
         CALCULATE INVOICE SALES
         ===================================================== */
  
      const invoiceSales =
        invoices.reduce(
          (sum, invoice) => {
  
            return (
              sum +
              Number(
                invoice.total || 0
              )
            );
  
          },
          0
        );
  
  
      /* =====================================================
         CALCULATE OUTSTANDING
         ===================================================== */
  
      let outstanding = 0;
  
  
      for (const invoice of invoices) {
  
        const invoiceTotal =
          Number(
            invoice.total || 0
          );
  
  
        const creditTotal =
          Number(
            invoice.credit_total || 0
          );
  
  
        const invoicePayments =
          payments
            .filter(
              payment =>
                payment.invoice_id ===
                invoice.id
            )
            .reduce(
              (sum, payment) => {
  
                return (
                  sum +
                  Number(
                    payment.amount || 0
                  )
                );
  
              },
              0
            );
  
  
        const balance =
          invoiceTotal -
          invoicePayments -
          creditTotal;
  
  
        if (balance > 0) {
  
          outstanding += balance;
  
        }
  
      }
  
  
      /* =====================================================
         CALCULATE NET INCOME
         ===================================================== */
  
      const netIncome =
        revenue -
        totalExpenses;
  
  
      /* =====================================================
         INVOICE COUNTS
         ===================================================== */
  
      const invoiceCount =
        invoices.length;
  
  
      const paidInvoices =
        invoices.filter(
          invoice =>
            invoice.payment_status ===
            "paid"
        ).length;
  
  
      const partiallyPaidInvoices =
        invoices.filter(
          invoice =>
            invoice.payment_status ===
            "partially_paid"
        ).length;
  
  
      const pendingInvoices =
        invoices.filter(
          invoice =>
            invoice.payment_status ===
            "pending"
        ).length;
  
  
      const cancelledInvoices =
        invoices.filter(
          invoice =>
            invoice.cancelled === true
        ).length;
  
  
      /* =====================================================
         ROUND FINANCIAL VALUES
         ===================================================== */
  
      const roundMoney = (value) => {
  
        return Number(
          value.toFixed(2)
        );
  
      };
  
  
      /* =====================================================
         SUCCESS
         ===================================================== */
  
      return res.status(200).json({
  
        success: true,
  
        period: {
  
          from:
            fromDate,
  
          to:
            toDate
  
        },
  
        summary: {
  
          revenue:
            roundMoney(revenue),
  
          expenses:
            roundMoney(totalExpenses),
  
          net_income:
            roundMoney(netIncome),
  
          invoice_sales:
            roundMoney(invoiceSales),
  
          outstanding:
            roundMoney(outstanding)
  
        },
  
        invoices: {
  
          total:
            invoiceCount,
  
          paid:
            paidInvoices,
  
          partially_paid:
            partiallyPaidInvoices,
  
          pending:
            pendingInvoices,
  
          cancelled:
            cancelledInvoices
  
        }
  
      });
  
  
    } catch (error) {
  
      console.error(
        "Get report summary error:",
        error
      );
  
      return res.status(500).json({
  
        success: false,
  
        message:
          error.message ||
          "Something went wrong while generating the report summary"
  
      });
  
    }
  
  };
  

  /* =========================================================
   GET REVENUE REPORT
   ========================================================= */

const getRevenueReport = async (req, res) => {

    try {
  
      const userId = req.user.id;


      const access = await checkReportAccess(userId, ["business", "premium"]);

        if (!access.allowed) {
          return res.status(403).json({
            success: false,
            message: access.message
          });
        }
  
      const {
        from,
        to
      } = req.query;
  
  
      /* =====================================================
         VALIDATE DATE RANGE
         ===================================================== */
  
      if (from) {
  
        const parsedFrom =
          new Date(from);
  
        if (
          Number.isNaN(
            parsedFrom.getTime()
          )
        ) {
  
          return res.status(400).json({
            success: false,
            message:
              "Invalid from date"
          });
  
        }
  
      }
  
  
      if (to) {
  
        const parsedTo =
          new Date(to);
  
        if (
          Number.isNaN(
            parsedTo.getTime()
          )
        ) {
  
          return res.status(400).json({
            success: false,
            message:
              "Invalid to date"
          });
  
        }
  
      }
  
  
      if (
        from &&
        to &&
        new Date(from) > new Date(to)
      ) {
  
        return res.status(400).json({
          success: false,
          message:
            "From date cannot be after to date"
        });
  
      }
  
  
      /* =====================================================
         GET PAYMENTS
         ===================================================== */
  
      let paymentQuery =
        supabaseAdmin
          .from("invoice_payments")
          .select(
            "id, amount, payment_method, payment_date"
          )
          .eq(
            "user_id",
            userId
          );
  
  
      if (from) {
  
        paymentQuery =
          paymentQuery.gte(
            "payment_date",
            from
          );
  
      }
  
  
      if (to) {
  
        paymentQuery =
          paymentQuery.lte(
            "payment_date",
            to
          );
  
      }
  
  
      const {
        data: payments,
        error: paymentError
      } = await paymentQuery;
  
  
      if (paymentError) {
  
        console.error(
          "Revenue report payment error:",
          paymentError
        );
  
        return res.status(500).json({
          success: false,
          message:
            "Unable to retrieve revenue data"
        });
  
      }
  
  
      /* =====================================================
         CALCULATE TOTAL REVENUE
         ===================================================== */
  
      const totalRevenue =
        payments.reduce(
          (sum, payment) => {
  
            return (
              sum +
              Number(
                payment.amount || 0
              )
            );
  
          },
          0
        );
  
  
      /* =====================================================
         REVENUE BY PAYMENT METHOD
         ===================================================== */
  
      const paymentMethodTotals = {};
  
  
      for (const payment of payments) {
  
        const method =
          payment.payment_method ||
          "Other";
  
        const amount =
          Number(
            payment.amount || 0
          );
  
  
        if (
          !paymentMethodTotals[method]
        ) {
  
          paymentMethodTotals[method] =
            0;
  
        }
  
  
        paymentMethodTotals[method] +=
          amount;
  
      }
  
  
      const revenueByMethod =
        Object.entries(
          paymentMethodTotals
        )
        .map(
          ([
            payment_method,
            amount
          ]) => ({
  
            payment_method,
  
            amount:
              Number(
                amount.toFixed(2)
              )
  
          })
        )
        .sort(
          (a, b) =>
            b.amount -
            a.amount
        );
  
  
      /* =====================================================
         REVENUE BY MONTH
         ===================================================== */
  
      const monthlyTotals = {};
  
  
      for (const payment of payments) {
  
        if (!payment.payment_date) {
          continue;
        }
  
  
        const month =
          payment.payment_date
            .slice(0, 7);
  
        const amount =
          Number(
            payment.amount || 0
          );
  
  
        if (!monthlyTotals[month]) {
  
          monthlyTotals[month] =
            0;
  
        }
  
  
        monthlyTotals[month] +=
          amount;
  
      }
  
  
      const revenueByMonth =
        Object.entries(
          monthlyTotals
        )
        .map(
          ([
            month,
            amount
          ]) => ({
  
            month,
  
            amount:
              Number(
                amount.toFixed(2)
              )
  
          })
        )
        .sort(
          (a, b) =>
            a.month.localeCompare(
              b.month
            )
        );
  
  
      /* =====================================================
         ROUND TOTAL
         ===================================================== */
  
      const normalizedRevenue =
        Number(
          totalRevenue.toFixed(2)
        );
  
  
      /* =====================================================
         SUCCESS
         ===================================================== */
  
      return res.status(200).json({
  
        success: true,
  
        period: {
  
          from:
            from || null,
  
          to:
            to || null
  
        },
  
        summary: {
  
          total_revenue:
            normalizedRevenue,
  
          payment_count:
            payments.length
  
        },
  
        revenue_by_method:
          revenueByMethod,
  
        revenue_by_month:
          revenueByMonth
  
      });
  
  
    } catch (error) {
  
      console.error(
        "Get revenue report error:",
        error
      );
  
      return res.status(500).json({
  
        success: false,
  
        message:
          error.message ||
          "Something went wrong while generating the revenue report"
  
      });
  
    }
  
  };

  /* =========================================================
   GET EXPENSE REPORT
   ========================================================= */

const getExpenseReport = async (req, res) => {

    try {
  
      const userId = req.user.id;

      const access = await checkReportAccess(userId, ["business", "premium"]);

        if (!access.allowed) {
          return res.status(403).json({
            success: false,
            message: access.message
          });
        }
  
      const {
        from,
        to
      } = req.query;
  
  
      /* =====================================================
         VALIDATE DATE RANGE
         ===================================================== */
  
      if (from) {
  
        const parsedFrom =
          new Date(from);
  
        if (
          Number.isNaN(
            parsedFrom.getTime()
          )
        ) {
  
          return res.status(400).json({
            success: false,
            message:
              "Invalid from date"
          });
  
        }
  
      }
  
  
      if (to) {
  
        const parsedTo =
          new Date(to);
  
        if (
          Number.isNaN(
            parsedTo.getTime()
          )
        ) {
  
          return res.status(400).json({
            success: false,
            message:
              "Invalid to date"
          });
  
        }
  
      }
  
  
      if (
        from &&
        to &&
        new Date(from) > new Date(to)
      ) {
  
        return res.status(400).json({
          success: false,
          message:
            "From date cannot be after to date"
        });
  
      }
  
  
      /* =====================================================
         GET EXPENSES
         ===================================================== */
  
      let expenseQuery =
        supabaseAdmin
          .from("expenses")
          .select(
            "id, expense_number, expense_date, category, description, amount, payment_method"
          )
          .eq(
            "user_id",
            userId
          );
  
  
      if (from) {
  
        expenseQuery =
          expenseQuery.gte(
            "expense_date",
            from
          );
  
      }
  
  
      if (to) {
  
        expenseQuery =
          expenseQuery.lte(
            "expense_date",
            to
          );
  
      }
  
  
      const {
        data: expenses,
        error: expenseError
      } = await expenseQuery;
  
  
      if (expenseError) {
  
        console.error(
          "Expense report error:",
          expenseError
        );
  
        return res.status(500).json({
          success: false,
          message:
            "Unable to retrieve expense report data"
        });
  
      }
  
  
      /* =====================================================
         CALCULATE TOTAL EXPENSES
         ===================================================== */
  
      const totalExpenses =
        expenses.reduce(
          (sum, expense) => {
  
            return (
              sum +
              Number(
                expense.amount || 0
              )
            );
  
          },
          0
        );
  
  
      /* =====================================================
         EXPENSES BY CATEGORY
         ===================================================== */
  
      const categoryTotals = {};
  
  
      for (const expense of expenses) {
  
        const category =
          expense.category ||
          "Other";
  
        const amount =
          Number(
            expense.amount || 0
          );
  
  
        if (!categoryTotals[category]) {
  
          categoryTotals[category] =
            0;
  
        }
  
  
        categoryTotals[category] +=
          amount;
  
      }
  
  
      const expensesByCategory =
        Object.entries(
          categoryTotals
        )
        .map(
          ([
            category,
            amount
          ]) => ({
  
            category,
  
            amount:
              Number(
                amount.toFixed(2)
              )
  
          })
        )
        .sort(
          (a, b) =>
            b.amount -
            a.amount
        );
  
  
      /* =====================================================
         EXPENSES BY PAYMENT METHOD
         ===================================================== */
  
      const paymentMethodTotals = {};
  
  
      for (const expense of expenses) {
  
        const paymentMethod =
          expense.payment_method ||
          "Other";
  
        const amount =
          Number(
            expense.amount || 0
          );
  
  
        if (
          !paymentMethodTotals[paymentMethod]
        ) {
  
          paymentMethodTotals[paymentMethod] =
            0;
  
        }
  
  
        paymentMethodTotals[paymentMethod] +=
          amount;
  
      }
  
  
      const expensesByPaymentMethod =
        Object.entries(
          paymentMethodTotals
        )
        .map(
          ([
            payment_method,
            amount
          ]) => ({
  
            payment_method,
  
            amount:
              Number(
                amount.toFixed(2)
              )
  
          })
        )
        .sort(
          (a, b) =>
            b.amount -
            a.amount
        );
  
  
      /* =====================================================
         EXPENSES BY MONTH
         ===================================================== */
  
      const monthlyTotals = {};
  
  
      for (const expense of expenses) {
  
        if (!expense.expense_date) {
          continue;
        }
  
  
        const month =
          expense.expense_date
            .slice(0, 7);
  
        const amount =
          Number(
            expense.amount || 0
          );
  
  
        if (!monthlyTotals[month]) {
  
          monthlyTotals[month] =
            0;
  
        }
  
  
        monthlyTotals[month] +=
          amount;
  
      }
  
  
      const expensesByMonth =
        Object.entries(
          monthlyTotals
        )
        .map(
          ([
            month,
            amount
          ]) => ({
  
            month,
  
            amount:
              Number(
                amount.toFixed(2)
              )
  
          })
        )
        .sort(
          (a, b) =>
            a.month.localeCompare(
              b.month
            )
        );
  
  
      /* =====================================================
         SUCCESS
         ===================================================== */
  
      return res.status(200).json({
  
        success: true,
  
        period: {
  
          from:
            from || null,
  
          to:
            to || null
  
        },
  
        summary: {
  
          total_expenses:
            Number(
              totalExpenses.toFixed(2)
            ),
  
          expense_count:
            expenses.length
  
        },
  
        expenses_by_category:
          expensesByCategory,
  
        expenses_by_payment_method:
          expensesByPaymentMethod,
  
        expenses_by_month:
          expensesByMonth
  
      });
  
  
    } catch (error) {
  
      console.error(
        "Get expense report error:",
        error
      );
  
      return res.status(500).json({
  
        success: false,
  
        message:
          error.message ||
          "Something went wrong while generating the expense report"
  
      });
  
    }
  
  };
  
  /* =========================================================
   GET INVOICE REPORT
   ========================================================= */

const getInvoiceReport = async (req, res) => {

    try {
  
      const userId = req.user.id;

      const access = await checkReportAccess(userId, ["business", "premium"]);

        if (!access.allowed) {
          return res.status(403).json({
            success: false,
            message: access.message
          });
        }
  
      const {
        from,
        to
      } = req.query;
  
  
      /* =====================================================
         VALIDATE DATE RANGE
         ===================================================== */
  
      if (from) {
  
        const parsedFrom =
          new Date(from);
  
        if (
          Number.isNaN(
            parsedFrom.getTime()
          )
        ) {
  
          return res.status(400).json({
            success: false,
            message:
              "Invalid from date"
          });
  
        }
  
      }
  
  
      if (to) {
  
        const parsedTo =
          new Date(to);
  
        if (
          Number.isNaN(
            parsedTo.getTime()
          )
        ) {
  
          return res.status(400).json({
            success: false,
            message:
              "Invalid to date"
          });
  
        }
  
      }
  
  
      if (
        from &&
        to &&
        new Date(from) > new Date(to)
      ) {
  
        return res.status(400).json({
          success: false,
          message:
            "From date cannot be after to date"
        });
  
      }
  
  
      /* =====================================================
         GET INVOICES
         ===================================================== */
  
      let invoiceQuery =
        supabaseAdmin
          .from("invoices")
          .select(
            "id, invoice_number, invoice_date, total, payment_status, credit_total, refund_due"
          )
          .eq(
            "user_id",
            userId
          );
  
  
      if (from) {
  
        invoiceQuery =
          invoiceQuery.gte(
            "invoice_date",
            from
          );
  
      }
  
  
      if (to) {
  
        invoiceQuery =
          invoiceQuery.lte(
            "invoice_date",
            to
          );
  
      }
  
  
      const {
        data: invoices,
        error: invoiceError
      } = await invoiceQuery;
  
  
      if (invoiceError) {
  
        console.error(
          "Invoice report error:",
          invoiceError
        );
  
        return res.status(500).json({
          success: false,
          message:
            "Unable to retrieve invoice report data"
        });
  
      }
  
  
      /* =====================================================
         CALCULATE TOTAL SALES
         ===================================================== */
  
      const totalSales =
        invoices.reduce(
          (sum, invoice) => {
  
            return (
              sum +
              Number(
                invoice.total || 0
              )
            );
  
          },
          0
        );
  
  
      /* =====================================================
         CALCULATE CREDIT TOTAL
         ===================================================== */
  
      const totalCredits =
        invoices.reduce(
          (sum, invoice) => {
  
            return (
              sum +
              Number(
                invoice.credit_total || 0
              )
            );
  
          },
          0
        );
  
  
      /* =====================================================
         CALCULATE REFUNDS DUE
         ===================================================== */
  
      const totalRefundDue =
        invoices.reduce(
          (sum, invoice) => {
  
            return (
              sum +
              Number(
                invoice.refund_due || 0
              )
            );
  
          },
          0
        );
  
  
      /* =====================================================
         COUNT PAYMENT STATUSES
         ===================================================== */
  
      let paid = 0;
      let partiallyPaid = 0;
      let pending = 0;
      let cancelled = 0;
  
  
      for (const invoice of invoices) {
  
        const status =
          invoice.payment_status;
  
  
        if (status === "paid") {
  
          paid++;
  
        }
        else if (
          status === "partially_paid"
        ) {
  
          partiallyPaid++;
  
        }
        else if (
          status === "pending"
        ) {
  
          pending++;
  
        }
        else if (
          status === "cancelled"
        ) {
  
          cancelled++;
  
        }
  
      }
  
  
      /* =====================================================
         SALES BY PAYMENT STATUS
         ===================================================== */
  
      const statusTotals = {};
  
  
      for (const invoice of invoices) {
  
        const status =
          invoice.payment_status ||
          "pending";
  
        const amount =
          Number(
            invoice.total || 0
          );
  
  
        if (!statusTotals[status]) {
  
          statusTotals[status] =
            0;
  
        }
  
  
        statusTotals[status] +=
          amount;
  
      }
  
  
      const salesByStatus =
        Object.entries(
          statusTotals
        )
        .map(
          ([
            payment_status,
            amount
          ]) => ({
  
            payment_status,
  
            amount:
              Number(
                amount.toFixed(2)
              )
  
          })
        )
        .sort(
          (a, b) =>
            b.amount -
            a.amount
        );
  
  
      /* =====================================================
         SALES BY MONTH
         ===================================================== */
  
      const monthlyTotals = {};
  
  
      for (const invoice of invoices) {
  
        if (!invoice.invoice_date) {
          continue;
        }
  
  
        const month =
          invoice.invoice_date
            .slice(0, 7);
  
        const amount =
          Number(
            invoice.total || 0
          );
  
  
        if (!monthlyTotals[month]) {
  
          monthlyTotals[month] =
            0;
  
        }
  
  
        monthlyTotals[month] +=
          amount;
  
      }
  
  
      const salesByMonth =
        Object.entries(
          monthlyTotals
        )
        .map(
          ([
            month,
            amount
          ]) => ({
  
            month,
  
            amount:
              Number(
                amount.toFixed(2)
              )
  
          })
        )
        .sort(
          (a, b) =>
            a.month.localeCompare(
              b.month
            )
        );
  
  
      /* =====================================================
         SUCCESS
         ===================================================== */
  
      return res.status(200).json({
  
        success: true,
  
        period: {
  
          from:
            from || null,
  
          to:
            to || null
  
        },
  
        summary: {
  
          total_sales:
            Number(
              totalSales.toFixed(2)
            ),
  
          invoice_count:
            invoices.length,
  
          total_credits:
            Number(
              totalCredits.toFixed(2)
            ),
  
          total_refund_due:
            Number(
              totalRefundDue.toFixed(2)
            )
  
        },
  
        status_counts: {
  
          paid,
  
          partially_paid:
            partiallyPaid,
  
          pending,
  
          cancelled
  
        },
  
        sales_by_status:
          salesByStatus,
  
        sales_by_month:
          salesByMonth
  
      });
  
  
    } catch (error) {
  
      console.error(
        "Get invoice report error:",
        error
      );
  
      return res.status(500).json({
  
        success: false,
  
        message:
          error.message ||
          "Something went wrong while generating the invoice report"
  
      });
  
    }
  
  };

  /* =========================================================
   GET BUSINESS PERFORMANCE REPORT
   ========================================================= */

const getPerformanceReport = async (req, res) => {

    try {
  
      const userId = req.user.id;

      const access = await checkReportAccess(userId, ["premium"]);

        if (!access.allowed) {
          return res.status(403).json({
            success: false,
            message: access.message
          });
        }
  
      const {
        from,
        to
      } = req.query;
  
  
      /* =====================================================
         VALIDATE DATE RANGE
         ===================================================== */
  
      if (from) {
  
        const parsedFrom =
          new Date(from);
  
        if (
          Number.isNaN(
            parsedFrom.getTime()
          )
        ) {
  
          return res.status(400).json({
            success: false,
            message:
              "Invalid from date"
          });
  
        }
  
      }
  
  
      if (to) {
  
        const parsedTo =
          new Date(to);
  
        if (
          Number.isNaN(
            parsedTo.getTime()
          )
        ) {
  
          return res.status(400).json({
            success: false,
            message:
              "Invalid to date"
          });
  
        }
  
      }
  
  
      if (
        from &&
        to &&
        new Date(from) > new Date(to)
      ) {
  
        return res.status(400).json({
          success: false,
          message:
            "From date cannot be after to date"
        });
  
      }
  
  
      /* =====================================================
         GET INVOICE SALES
         ===================================================== */
  
      let invoiceQuery =
        supabaseAdmin
          .from("invoices")
          .select(
            "invoice_date, total"
          )
          .eq(
            "user_id",
            userId
          );
  
  
      if (from) {
  
        invoiceQuery =
          invoiceQuery.gte(
            "invoice_date",
            from
          );
  
      }
  
  
      if (to) {
  
        invoiceQuery =
          invoiceQuery.lte(
            "invoice_date",
            to
          );
  
      }
  
  
      const {
        data: invoices,
        error: invoiceError
      } = await invoiceQuery;
  
  
      if (invoiceError) {
  
        console.error(
          "Performance invoice error:",
          invoiceError
        );
  
        return res.status(500).json({
          success: false,
          message:
            "Unable to retrieve invoice performance data"
        });
  
      }
  
  
      /* =====================================================
         GET REVENUE
         ===================================================== */
  
      let paymentQuery =
        supabaseAdmin
          .from("invoice_payments")
          .select(
            "payment_date, amount"
          )
          .eq(
            "user_id",
            userId
          );
  
  
      if (from) {
  
        paymentQuery =
          paymentQuery.gte(
            "payment_date",
            from
          );
  
      }
  
  
      if (to) {
  
        paymentQuery =
          paymentQuery.lte(
            "payment_date",
            to
          );
  
      }
  
  
      const {
        data: payments,
        error: paymentError
      } = await paymentQuery;
  
  
      if (paymentError) {
  
        console.error(
          "Performance payment error:",
          paymentError
        );
  
        return res.status(500).json({
          success: false,
          message:
            "Unable to retrieve revenue performance data"
        });
  
      }
  
  
      /* =====================================================
         GET EXPENSES
         ===================================================== */
  
      let expenseQuery =
        supabaseAdmin
          .from("expenses")
          .select(
            "expense_date, amount"
          )
          .eq(
            "user_id",
            userId
          );
  
  
      if (from) {
  
        expenseQuery =
          expenseQuery.gte(
            "expense_date",
            from
          );
  
      }
  
  
      if (to) {
  
        expenseQuery =
          expenseQuery.lte(
            "expense_date",
            to
          );
  
      }
  
  
      const {
        data: expenses,
        error: expenseError
      } = await expenseQuery;
  
  
      if (expenseError) {
  
        console.error(
          "Performance expense error:",
          expenseError
        );
  
        return res.status(500).json({
          success: false,
          message:
            "Unable to retrieve expense performance data"
        });
  
      }
  
  
      /* =====================================================
         GROUP INVOICE SALES BY MONTH
         ===================================================== */
  
      const salesByMonth = {};
  
  
      for (const invoice of invoices) {
  
        if (!invoice.invoice_date) {
          continue;
        }
  
  
        const month =
          invoice.invoice_date
            .slice(0, 7);
  
        const amount =
          Number(
            invoice.total || 0
          );
  
  
        if (!salesByMonth[month]) {
  
          salesByMonth[month] =
            0;
  
        }
  
  
        salesByMonth[month] +=
          amount;
  
      }
  
  
      /* =====================================================
         GROUP REVENUE BY MONTH
         ===================================================== */
  
      const revenueByMonth = {};
  
  
      for (const payment of payments) {
  
        if (!payment.payment_date) {
          continue;
        }
  
  
        const month =
          payment.payment_date
            .slice(0, 7);
  
        const amount =
          Number(
            payment.amount || 0
          );
  
  
        if (!revenueByMonth[month]) {
  
          revenueByMonth[month] =
            0;
  
        }
  
  
        revenueByMonth[month] +=
          amount;
  
      }
  
  
      /* =====================================================
         GROUP EXPENSES BY MONTH
         ===================================================== */
  
      const expensesByMonth = {};
  
  
      for (const expense of expenses) {
  
        if (!expense.expense_date) {
          continue;
        }
  
  
        const month =
          expense.expense_date
            .slice(0, 7);
  
        const amount =
          Number(
            expense.amount || 0
          );
  
  
        if (!expensesByMonth[month]) {
  
          expensesByMonth[month] =
            0;
  
        }
  
  
        expensesByMonth[month] +=
          amount;
  
      }
  
  
      /* =====================================================
         BUILD MONTH LIST
         ===================================================== */
  
      const months = new Set([
        ...Object.keys(
          salesByMonth
        ),
        ...Object.keys(
          revenueByMonth
        ),
        ...Object.keys(
          expensesByMonth
        )
      ]);
  
  
      const performance =
        Array.from(months)
          .sort()
          .map(
            (month) => {
  
              const sales =
                salesByMonth[month] ||
                0;
  
              const revenue =
                revenueByMonth[month] ||
                0;
  
              const expenses =
                expensesByMonth[month] ||
                0;
  
              const netIncome =
                revenue -
                expenses;
  
  
              return {
  
                month,
  
                sales:
                  Number(
                    sales.toFixed(2)
                  ),
  
                revenue:
                  Number(
                    revenue.toFixed(2)
                  ),
  
                expenses:
                  Number(
                    expenses.toFixed(2)
                  ),
  
                net_income:
                  Number(
                    netIncome.toFixed(2)
                  )
  
              };
  
            }
          );
  
  
      /* =====================================================
         CALCULATE TOTALS
         ===================================================== */
  
      const totalSales =
        invoices.reduce(
          (sum, invoice) =>
            sum +
            Number(
              invoice.total || 0
            ),
          0
        );
  
  
      const totalRevenue =
        payments.reduce(
          (sum, payment) =>
            sum +
            Number(
              payment.amount || 0
            ),
          0
        );
  
  
      const totalExpenses =
        expenses.reduce(
          (sum, expense) =>
            sum +
            Number(
              expense.amount || 0
            ),
          0
        );
  
  
      const netIncome =
        totalRevenue -
        totalExpenses;
  
  
      /* =====================================================
         SUCCESS
         ===================================================== */
  
      return res.status(200).json({
  
        success: true,
  
        period: {
  
          from:
            from || null,
  
          to:
            to || null
  
        },
  
        summary: {
  
          total_sales:
            Number(
              totalSales.toFixed(2)
            ),
  
          total_revenue:
            Number(
              totalRevenue.toFixed(2)
            ),
  
          total_expenses:
            Number(
              totalExpenses.toFixed(2)
            ),
  
          net_income:
            Number(
              netIncome.toFixed(2)
            )
  
        },
  
        performance
  
      });
  
  
    } catch (error) {
  
      console.error(
        "Get performance report error:",
        error
      );
  
      return res.status(500).json({
  
        success: false,
  
        message:
          error.message ||
          "Something went wrong while generating the performance report"
  
      });
  
    }
  
  };

  /* =========================================================
   EXPORT REPORT AS CSV
   ========================================================= */

const getReportCsv = async (req, res) => {

    try {
  
      const userId = req.user.id;
  
      const {
        type,
        from,
        to
      } = req.query;
  
  
      /* =====================================================
         VALIDATE REPORT TYPE
         ===================================================== */
  
      const allowedTypes = [
        "summary",
        "revenue",
        "expenses",
        "invoices",
        "performance"
      ];
  
  
      if (!type) {
  
        return res.status(400).json({
          success: false,
          message:
            "Report type is required"
        });
  
      }
  
  
      if (
        !allowedTypes.includes(type)
      ) {
  
        return res.status(400).json({
          success: false,
          message:
            "Invalid report type"
        });
  
      }
  
  
  

      const requiredPlans = {
        summary: ["business", "premium"],
        revenue: ["business", "premium"],
        expenses: ["business", "premium"],
        invoices: ["business", "premium"],
        performance: ["premium"]
      };
      
      const access = await checkReportAccess(
        userId,
        requiredPlans[type]
      );
      
      if (!access.allowed) {
        return res.status(403).json({
          success: false,
          message: access.message
        });
      }
      /* =====================================================
         VALIDATE DATE RANGE
         ===================================================== */
  
      if (from) {
  
        const parsedFrom =
          new Date(from);
  
        if (
          Number.isNaN(
            parsedFrom.getTime()
          )
        ) {
  
          return res.status(400).json({
            success: false,
            message:
              "Invalid from date"
          });
  
        }
  
      }
  
  
      if (to) {
  
        const parsedTo =
          new Date(to);
  
        if (
          Number.isNaN(
            parsedTo.getTime()
          )
        ) {
  
          return res.status(400).json({
            success: false,
            message:
              "Invalid to date"
          });
  
        }
  
      }
  
  
      if (
        from &&
        to &&
        new Date(from) > new Date(to)
      ) {
  
        return res.status(400).json({
          success: false,
          message:
            "From date cannot be after to date"
        });
  
      }
  
  
      /* =====================================================
         CSV ESCAPE HELPER
         ===================================================== */
  
      const escapeCsv = (value) => {
  
        if (
          value === null ||
          value === undefined
        ) {
  
          return "";
  
        }
  
  
        const stringValue =
          String(value);
  
  
        if (
          stringValue.includes(",") ||
          stringValue.includes('"') ||
          stringValue.includes("\n")
        ) {
  
          return `"${stringValue.replace(
            /"/g,
            '""'
          )}"`;
  
        }
  
  
        return stringValue;
  
      };
  
  
      /* =====================================================
         SUMMARY REPORT
         ===================================================== */
  
      if (type === "summary") {
  
        let invoiceQuery =
          supabaseAdmin
            .from("invoices")
            .select(
              "id, total, payment_status, credit_total, refund_due, invoice_date"
            )
            .eq(
              "user_id",
              userId
            );
  
  
        if (from) {
  
          invoiceQuery =
            invoiceQuery.gte(
              "invoice_date",
              from
            );
  
        }
  
  
        if (to) {
  
          invoiceQuery =
            invoiceQuery.lte(
              "invoice_date",
              to
            );
  
        }
  
  
        const {
          data: invoices,
          error: invoiceError
        } = await invoiceQuery;
  
  
        if (invoiceError) {
  
          throw invoiceError;
  
        }
  
  
        let paymentQuery =
          supabaseAdmin
            .from("invoice_payments")
            .select(
              "id, invoice_id, amount, payment_date"
            )
            .eq(
              "user_id",
              userId
            );
  
  
        if (from) {
  
          paymentQuery =
            paymentQuery.gte(
              "payment_date",
              from
            );
  
        }
  
  
        if (to) {
  
          paymentQuery =
            paymentQuery.lte(
              "payment_date",
              to
            );
  
        }
  
  
        const {
          data: payments,
          error: paymentError
        } = await paymentQuery;
  
  
        if (paymentError) {
  
          throw paymentError;
  
        }
  
  
        let expenseQuery =
          supabaseAdmin
            .from("expenses")
            .select(
              "id, amount, expense_date, category"
            )
            .eq(
              "user_id",
              userId
            );
  
  
        if (from) {
  
          expenseQuery =
            expenseQuery.gte(
              "expense_date",
              from
            );
  
        }
  
  
        if (to) {
  
          expenseQuery =
            expenseQuery.lte(
              "expense_date",
              to
            );
  
        }
  
  
        const {
          data: expenses,
          error: expenseError
        } = await expenseQuery;
  
  
        if (expenseError) {
  
          throw expenseError;
  
        }
  
  
        const revenue =
          payments.reduce(
            (sum, payment) =>
              sum +
              Number(
                payment.amount || 0
              ),
            0
          );
  
  
        const totalExpenses =
          expenses.reduce(
            (sum, expense) =>
              sum +
              Number(
                expense.amount || 0
              ),
            0
          );
  
  
        const invoiceSales =
          invoices.reduce(
            (sum, invoice) =>
              sum +
              Number(
                invoice.total || 0
              ),
            0
          );
  
  
        const netIncome =
          revenue -
          totalExpenses;
  
  
        const rows = [
  
          [
            "Metric",
            "Amount"
          ],
  
          [
            "Revenue",
            revenue.toFixed(2)
          ],
  
          [
            "Expenses",
            totalExpenses.toFixed(2)
          ],
  
          [
            "Net Income",
            netIncome.toFixed(2)
          ],
  
          [
            "Invoice Sales",
            invoiceSales.toFixed(2)
          ],
  
          [
            "Invoice Count",
            invoices.length
          ]
  
        ];
  
  
        const csv =
          rows
            .map(
              row =>
                row
                  .map(escapeCsv)
                  .join(",")
            )
            .join("\n");
  
  
        res.setHeader(
          "Content-Type",
          "text/csv"
        );
  
        res.setHeader(
          "Content-Disposition",
          'attachment; filename="summary-report.csv"'
        );
  
  
        return res.status(200).send(
          csv
        );
  
      }
  
  
      /* =====================================================
         REVENUE REPORT
         ===================================================== */
  
      if (type === "revenue") {
  
        let query =
          supabaseAdmin
            .from("invoice_payments")
            .select(
              "amount, payment_method, payment_date"
            )
            .eq(
              "user_id",
              userId
            );
  
  
        if (from) {
  
          query =
            query.gte(
              "payment_date",
              from
            );
  
        }
  
  
        if (to) {
  
          query =
            query.lte(
              "payment_date",
              to
            );
  
        }
  
  
        const {
          data,
          error
        } = await query;
  
  
        if (error) {
  
          throw error;
  
        }
  
  
        const rows = [
  
          [
            "Payment Date",
            "Payment Method",
            "Amount"
          ]
  
        ];
  
  
        for (const payment of data) {
  
          rows.push([
  
            payment.payment_date,
  
            payment.payment_method,
  
            Number(
              payment.amount || 0
            ).toFixed(2)
  
          ]);
  
        }
  
  
        const csv =
          rows
            .map(
              row =>
                row
                  .map(escapeCsv)
                  .join(",")
            )
            .join("\n");
  
  
        res.setHeader(
          "Content-Type",
          "text/csv"
        );
  
        res.setHeader(
          "Content-Disposition",
          'attachment; filename="revenue-report.csv"'
        );
  
  
        return res.status(200).send(
          csv
        );
  
      }
  
  
      /* =====================================================
         EXPENSE REPORT
         ===================================================== */
  
      if (type === "expenses") {
  
        let query =
          supabaseAdmin
            .from("expenses")
            .select(
              "expense_number, expense_date, category, description, amount, payment_method, reference"
            )
            .eq(
              "user_id",
              userId
            );
  
  
        if (from) {
  
          query =
            query.gte(
              "expense_date",
              from
            );
  
        }
  
  
        if (to) {
  
          query =
            query.lte(
              "expense_date",
              to
            );
  
        }
  
  
        const {
          data,
          error
        } = await query;
  
  
        if (error) {
  
          throw error;
  
        }
  
  
        const rows = [
  
          [
            "Expense Number",
            "Expense Date",
            "Category",
            "Description",
            "Amount",
            "Payment Method",
            "Reference"
          ]
  
        ];
  
  
        for (const expense of data) {
  
          rows.push([
  
            expense.expense_number,
  
            expense.expense_date,
  
            expense.category,
  
            expense.description,
  
            Number(
              expense.amount || 0
            ).toFixed(2),
  
            expense.payment_method,
  
            expense.reference
  
          ]);
  
        }
  
  
        const csv =
          rows
            .map(
              row =>
                row
                  .map(escapeCsv)
                  .join(",")
            )
            .join("\n");
  
  
        res.setHeader(
          "Content-Type",
          "text/csv"
        );
  
        res.setHeader(
          "Content-Disposition",
          'attachment; filename="expenses-report.csv"'
        );
  
  
        return res.status(200).send(
          csv
        );
  
      }
  
  
      /* =====================================================
         INVOICE REPORT
         ===================================================== */
  
      if (type === "invoices") {
  
        let query =
          supabaseAdmin
            .from("invoices")
            .select(
              "invoice_number, invoice_date, total, payment_status, credit_total, refund_due"
            )
            .eq(
              "user_id",
              userId
            );
  
  
        if (from) {
  
          query =
            query.gte(
              "invoice_date",
              from
            );
  
        }
  
  
        if (to) {
  
          query =
            query.lte(
              "invoice_date",
              to
            );
  
        }
  
  
        const {
          data,
          error
        } = await query;
  
  
        if (error) {
  
          throw error;
  
        }
  
  
        const rows = [
  
          [
            "Invoice Number",
            "Invoice Date",
            "Total",
            "Payment Status",
            "Credit Total",
            "Refund Due"
          ]
  
        ];
  
  
        for (const invoice of data) {
  
          rows.push([
  
            invoice.invoice_number,
  
            invoice.invoice_date,
  
            Number(
              invoice.total || 0
            ).toFixed(2),
  
            invoice.payment_status,
  
            Number(
              invoice.credit_total || 0
            ).toFixed(2),
  
            Number(
              invoice.refund_due || 0
            ).toFixed(2)
  
          ]);
  
        }
  
  
        const csv =
          rows
            .map(
              row =>
                row
                  .map(escapeCsv)
                  .join(",")
            )
            .join("\n");
  
  
        res.setHeader(
          "Content-Type",
          "text/csv"
        );
  
        res.setHeader(
          "Content-Disposition",
          'attachment; filename="invoices-report.csv"'
        );
  
  
        return res.status(200).send(
          csv
        );
  
      }
  
  
      /* =====================================================
         PERFORMANCE REPORT
         ===================================================== */
  
      if (type === "performance") {
  
        let invoiceQuery =
          supabaseAdmin
            .from("invoices")
            .select(
              "invoice_date, total"
            )
            .eq(
              "user_id",
              userId
            );
  
  
        if (from) {
  
          invoiceQuery =
            invoiceQuery.gte(
              "invoice_date",
              from
            );
  
        }
  
  
        if (to) {
  
          invoiceQuery =
            invoiceQuery.lte(
              "invoice_date",
              to
            );
  
        }
  
  
        const {
          data: invoices,
          error: invoiceError
        } = await invoiceQuery;
  
  
        if (invoiceError) {
  
          throw invoiceError;
  
        }
  
  
        let paymentQuery =
          supabaseAdmin
            .from("invoice_payments")
            .select(
              "payment_date, amount"
            )
            .eq(
              "user_id",
              userId
            );
  
  
        if (from) {
  
          paymentQuery =
            paymentQuery.gte(
              "payment_date",
              from
            );
  
        }
  
  
        if (to) {
  
          paymentQuery =
            paymentQuery.lte(
              "payment_date",
              to
            );
  
        }
  
  
        const {
          data: payments,
          error: paymentError
        } = await paymentQuery;
  
  
        if (paymentError) {
  
          throw paymentError;
  
        }
  
  
        let expenseQuery =
          supabaseAdmin
            .from("expenses")
            .select(
              "expense_date, amount"
            )
            .eq(
              "user_id",
              userId
            );
  
  
        if (from) {
  
          expenseQuery =
            expenseQuery.gte(
              "expense_date",
              from
            );
  
        }
  
  
        if (to) {
  
          expenseQuery =
            expenseQuery.lte(
              "expense_date",
              to
            );
  
        }
  
  
        const {
          data: expenses,
          error: expenseError
        } = await expenseQuery;
  
  
        if (expenseError) {
  
          throw expenseError;
  
        }
  
  
        const monthlySales = {};
        const monthlyRevenue = {};
        const monthlyExpenses = {};
  
  
        for (const invoice of invoices) {
  
          if (!invoice.invoice_date) {
            continue;
          }
  
  
          const month =
            invoice.invoice_date
              .slice(0, 7);
  
  
          if (!monthlySales[month]) {
            monthlySales[month] = 0;
          }
  
  
          monthlySales[month] +=
            Number(
              invoice.total || 0
            );
  
        }
  
  
        for (const payment of payments) {
  
          if (!payment.payment_date) {
            continue;
          }
  
  
          const month =
            payment.payment_date
              .slice(0, 7);
  
  
          if (!monthlyRevenue[month]) {
            monthlyRevenue[month] = 0;
          }
  
  
          monthlyRevenue[month] +=
            Number(
              payment.amount || 0
            );
  
        }
  
  
        for (const expense of expenses) {
  
          if (!expense.expense_date) {
            continue;
          }
  
  
          const month =
            expense.expense_date
              .slice(0, 7);
  
  
          if (!monthlyExpenses[month]) {
            monthlyExpenses[month] = 0;
          }
  
  
          monthlyExpenses[month] +=
            Number(
              expense.amount || 0
            );
  
        }
  
  
        const months = new Set([
  
          ...Object.keys(
            monthlySales
          ),
  
          ...Object.keys(
            monthlyRevenue
          ),
  
          ...Object.keys(
            monthlyExpenses
          )
  
        ]);
  
  
        const rows = [
  
          [
            "Month",
            "Sales",
            "Revenue",
            "Expenses",
            "Net Income"
          ]
  
        ];
  
  
        Array.from(months)
          .sort()
          .forEach(
            (month) => {
  
              const sales =
                monthlySales[month] ||
                0;
  
              const revenue =
                monthlyRevenue[month] ||
                0;
  
              const expensesAmount =
                monthlyExpenses[month] ||
                0;
  
              const netIncome =
                revenue -
                expensesAmount;
  
  
              rows.push([
  
                month,
  
                sales.toFixed(2),
  
                revenue.toFixed(2),
  
                expensesAmount.toFixed(2),
  
                netIncome.toFixed(2)
  
              ]);
  
            }
          );
  
  
        const csv =
          rows
            .map(
              row =>
                row
                  .map(escapeCsv)
                  .join(",")
            )
            .join("\n");
  
  
        res.setHeader(
          "Content-Type",
          "text/csv"
        );
  
        res.setHeader(
          "Content-Disposition",
          'attachment; filename="performance-report.csv"'
        );
  
  
        return res.status(200).send(
          csv
        );
  
      }
  
  
    } catch (error) {
  
      console.error(
        "Export report CSV error:",
        error
      );
  
      return res.status(500).json({
  
        success: false,
  
        message:
          error.message ||
          "Something went wrong while exporting the report"
  
      });
  
    }
  
  };

  /* =====================================================
   EXPORT REPORT TO EXCEL
   ===================================================== */

const getReportExcel = async (req, res) => {
    try {
      const userId = req.user.id;
  
      const {
        type,
        from,
        to
      } = req.query;
  
      if (!type) {
        return res.status(400).json({
          success: false,
          message:
            "Report type is required"
        });
      }
  
      const allowedTypes = [
        "summary",
        "revenue",
        "expenses",
        "invoices",
        "performance"
      ];
  
      if (!allowedTypes.includes(type)) {
        return res.status(400).json({
          success: false,
          message:
            "Invalid report type"
        });
      }


      const access = await checkReportAccess(
        userId,
        ["premium"]
      );
      
      if (!access.allowed) {
        return res.status(403).json({
          success: false,
          message: access.message
        });
      }
  
      /* =====================================================
         CREATE WORKBOOK
         ===================================================== */
  
      const workbook =
        new ExcelJS.Workbook();
  
      workbook.creator =
        "Clearform";
  
      workbook.created =
        new Date();
  
      /* =====================================================
         SUMMARY
         ===================================================== */
  
      if (type === "summary") {
  
        const worksheet =
          workbook.addWorksheet(
            "Summary"
          );
  
        /* -----------------------------------------------------
           FETCH INVOICES
           ----------------------------------------------------- */
  
        let invoiceQuery =
          supabaseAdmin
            .from("invoices")
            .select(
              "id, invoice_date, total, payment_status, credit_total, refund_due"
            )
            .eq(
              "user_id",
              userId
            );
  
        if (from) {
          invoiceQuery =
            invoiceQuery.gte(
              "invoice_date",
              from
            );
        }
  
        if (to) {
          invoiceQuery =
            invoiceQuery.lte(
              "invoice_date",
              to
            );
        }
  
        const {
          data: invoices,
          error: invoiceError
        } = await invoiceQuery;
  
        if (invoiceError) {
          throw invoiceError;
        }
  
        /* -----------------------------------------------------
           FETCH PAYMENTS
           ----------------------------------------------------- */
  
        let paymentQuery =
          supabaseAdmin
            .from("invoice_payments")
            .select(
              "amount, payment_date"
            )
            .eq(
              "user_id",
              userId
            );
  
        if (from) {
          paymentQuery =
            paymentQuery.gte(
              "payment_date",
              from
            );
        }
  
        if (to) {
          paymentQuery =
            paymentQuery.lte(
              "payment_date",
              to
            );
        }
  
        const {
          data: payments,
          error: paymentError
        } = await paymentQuery;
  
        if (paymentError) {
          throw paymentError;
        }
  
        /* -----------------------------------------------------
           FETCH EXPENSES
           ----------------------------------------------------- */
  
        let expenseQuery =
          supabaseAdmin
            .from("expenses")
            .select(
              "amount, expense_date"
            )
            .eq(
              "user_id",
              userId
            );
  
        if (from) {
          expenseQuery =
            expenseQuery.gte(
              "expense_date",
              from
            );
        }
  
        if (to) {
          expenseQuery =
            expenseQuery.lte(
              "expense_date",
              to
            );
        }
  
        const {
          data: expenses,
          error: expenseError
        } = await expenseQuery;
  
        if (expenseError) {
          throw expenseError;
        }
  
        const revenue =
          (payments || []).reduce(
            (
              sum,
              payment
            ) =>
              sum +
              Number(
                payment.amount || 0
              ),
            0
          );
  
        const expensesTotal =
          (expenses || []).reduce(
            (
              sum,
              expense
            ) =>
              sum +
              Number(
                expense.amount || 0
              ),
            0
          );
  
        const invoiceSales =
          (invoices || []).reduce(
            (
              sum,
              invoice
            ) =>
              sum +
              Number(
                invoice.total || 0
              ),
            0
          );
  
        const outstanding =
          (invoices || []).reduce(
            (
              sum,
              invoice
            ) => {
  
              if (
                invoice.payment_status ===
                "paid"
              ) {
                return sum;
              }
  
              return (
                sum +
                Number(
                  invoice.total || 0
                )
              );
            },
            0
          );
  
        const netIncome =
          revenue -
          expensesTotal;
  
        const paid =
          (invoices || []).filter(
            invoice =>
              invoice.payment_status ===
              "paid"
          ).length;
  
        const partiallyPaid =
          (invoices || []).filter(
            invoice =>
              invoice.payment_status ===
              "partially_paid"
          ).length;
  
        const pending =
          (invoices || []).filter(
            invoice =>
              invoice.payment_status ===
              "pending"
          ).length;
  
        const cancelled =
          (invoices || []).filter(
            invoice =>
              invoice.payment_status ===
              "cancelled"
          ).length;
  
        worksheet.columns = [
          {
            header: "Metric",
            key: "metric",
            width: 28
          },
          {
            header: "Value",
            key: "value",
            width: 20
          }
        ];
  
        worksheet.addRows([
          {
            metric:
              "Revenue",
            value:
              revenue
          },
          {
            metric:
              "Expenses",
            value:
              expensesTotal
          },
          {
            metric:
              "Net Income",
            value:
              netIncome
          },
          {
            metric:
              "Invoice Sales",
            value:
              invoiceSales
          },
          {
            metric:
              "Outstanding",
            value:
              outstanding
          },
          {
            metric:
              "Total Invoices",
            value:
              (invoices || []).length
          },
          {
            metric:
              "Paid Invoices",
            value:
              paid
          },
          {
            metric:
              "Partially Paid",
            value:
              partiallyPaid
          },
          {
            metric:
              "Pending Invoices",
            value:
              pending
          },
          {
            metric:
              "Cancelled Invoices",
            value:
              cancelled
          }
        ]);
      }
  
      /* =====================================================
         REVENUE
         ===================================================== */
  
      if (type === "revenue") {
  
        const worksheet =
          workbook.addWorksheet(
            "Revenue"
          );
  
        let query =
          supabaseAdmin
            .from("invoice_payments")
            .select(
              "amount, payment_method, payment_date, reference"
            )
            .eq(
              "user_id",
              userId
            )
            .order(
              "payment_date",
              {
                ascending: true
              }
            );
  
        if (from) {
          query =
            query.gte(
              "payment_date",
              from
            );
        }
  
        if (to) {
          query =
            query.lte(
              "payment_date",
              to
            );
        }
  
        const {
          data,
          error
        } = await query;
  
        if (error) {
          throw error;
        }
  
        worksheet.columns = [
          {
            header: "Payment Date",
            key: "payment_date",
            width: 18
          },
          {
            header: "Payment Method",
            key: "payment_method",
            width: 20
          },
          {
            header: "Amount",
            key: "amount",
            width: 16
          },
          {
            header: "Reference",
            key: "reference",
            width: 25
          }
        ];
  
        (data || []).forEach(
          payment => {
  
            worksheet.addRow({
              payment_date:
                payment.payment_date,
              payment_method:
                payment.payment_method,
              amount:
                Number(
                  payment.amount || 0
                ),
              reference:
                payment.reference || ""
            });
          }
        );
      }
  
      /* =====================================================
         EXPENSES
         ===================================================== */
  
      if (type === "expenses") {
  
        const worksheet =
          workbook.addWorksheet(
            "Expenses"
          );
  
        let query =
          supabaseAdmin
            .from("expenses")
            .select(
              "expense_number, expense_date, category, description, amount, payment_method, reference"
            )
            .eq(
              "user_id",
              userId
            )
            .order(
              "expense_date",
              {
                ascending: true
              }
            );
  
        if (from) {
          query =
            query.gte(
              "expense_date",
              from
            );
        }
  
        if (to) {
          query =
            query.lte(
              "expense_date",
              to
            );
        }
  
        const {
          data,
          error
        } = await query;
  
        if (error) {
          throw error;
        }
  
        worksheet.columns = [
          {
            header: "Expense Number",
            key: "expense_number",
            width: 20
          },
          {
            header: "Expense Date",
            key: "expense_date",
            width: 18
          },
          {
            header: "Category",
            key: "category",
            width: 18
          },
          {
            header: "Description",
            key: "description",
            width: 30
          },
          {
            header: "Amount",
            key: "amount",
            width: 16
          },
          {
            header: "Payment Method",
            key: "payment_method",
            width: 20
          },
          {
            header: "Reference",
            key: "reference",
            width: 25
          }
        ];
  
        (data || []).forEach(
          expense => {
  
            worksheet.addRow({
              expense_number:
                expense.expense_number,
              expense_date:
                expense.expense_date,
              category:
                expense.category,
              description:
                expense.description,
              amount:
                Number(
                  expense.amount || 0
                ),
              payment_method:
                expense.payment_method,
              reference:
                expense.reference || ""
            });
          }
        );
      }
  
      /* =====================================================
         INVOICES
         ===================================================== */
  
      if (type === "invoices") {
  
        const worksheet =
          workbook.addWorksheet(
            "Invoices"
          );
  
        let query =
          supabaseAdmin
            .from("invoices")
            .select(
              "invoice_number, invoice_date, client_name, total, payment_status, credit_total, refund_due"
            )
            .eq(
              "user_id",
              userId
            )
            .order(
              "invoice_date",
              {
                ascending: true
              }
            );
  
        if (from) {
          query =
            query.gte(
              "invoice_date",
              from
            );
        }
  
        if (to) {
          query =
            query.lte(
              "invoice_date",
              to
            );
        }
  
        const {
          data,
          error
        } = await query;
  
        if (error) {
          throw error;
        }
  
        worksheet.columns = [
          {
            header: "Invoice Number",
            key: "invoice_number",
            width: 20
          },
          {
            header: "Invoice Date",
            key: "invoice_date",
            width: 18
          },
          {
            header: "Client",
            key: "client_name",
            width: 28
          },
          {
            header: "Total",
            key: "total",
            width: 16
          },
          {
            header: "Payment Status",
            key: "payment_status",
            width: 20
          },
          {
            header: "Credit Total",
            key: "credit_total",
            width: 16
          },
          {
            header: "Refund Due",
            key: "refund_due",
            width: 16
          }
        ];
  
        (data || []).forEach(
          invoice => {
  
            worksheet.addRow({
              invoice_number:
                invoice.invoice_number,
              invoice_date:
                invoice.invoice_date,
              client_name:
                invoice.client_name,
              total:
                Number(
                  invoice.total || 0
                ),
              payment_status:
                invoice.payment_status,
              credit_total:
                Number(
                  invoice.credit_total || 0
                ),
              refund_due:
                Number(
                  invoice.refund_due || 0
                )
            });
          }
        );
      }
  
      /* =====================================================
         PERFORMANCE
         ===================================================== */
  
      if (type === "performance") {
  
        const worksheet =
          workbook.addWorksheet(
            "Performance"
          );
  
        let invoiceQuery =
          supabaseAdmin
            .from("invoices")
            .select(
              "invoice_date, total"
            )
            .eq(
              "user_id",
              userId
            );
  
        let paymentQuery =
          supabaseAdmin
            .from("invoice_payments")
            .select(
              "payment_date, amount"
            )
            .eq(
              "user_id",
              userId
            );
  
        let expenseQuery =
          supabaseAdmin
            .from("expenses")
            .select(
              "expense_date, amount"
            )
            .eq(
              "user_id",
              userId
            );
  
        if (from) {
          invoiceQuery =
            invoiceQuery.gte(
              "invoice_date",
              from
            );
  
          paymentQuery =
            paymentQuery.gte(
              "payment_date",
              from
            );
  
          expenseQuery =
            expenseQuery.gte(
              "expense_date",
              from
            );
        }
  
        if (to) {
          invoiceQuery =
            invoiceQuery.lte(
              "invoice_date",
              to
            );
  
          paymentQuery =
            paymentQuery.lte(
              "payment_date",
              to
            );
  
          expenseQuery =
            expenseQuery.lte(
              "expense_date",
              to
            );
        }
  
        const [
          invoiceResult,
          paymentResult,
          expenseResult
        ] = await Promise.all([
          invoiceQuery,
          paymentQuery,
          expenseQuery
        ]);
  
        if (
          invoiceResult.error
        ) {
          throw invoiceResult.error;
        }
  
        if (
          paymentResult.error
        ) {
          throw paymentResult.error;
        }
  
        if (
          expenseResult.error
        ) {
          throw expenseResult.error;
        }
  
        const months = {};
  
        (invoiceResult.data || [])
          .forEach(invoice => {
  
            const month =
              String(
                invoice.invoice_date
              ).slice(0, 7);
  
            if (!months[month]) {
              months[month] = {
                sales: 0,
                revenue: 0,
                expenses: 0
              };
            }
  
            months[month].sales +=
              Number(
                invoice.total || 0
              );
          });
  
        (paymentResult.data || [])
          .forEach(payment => {
  
            const month =
              String(
                payment.payment_date
              ).slice(0, 7);
  
            if (!months[month]) {
              months[month] = {
                sales: 0,
                revenue: 0,
                expenses: 0
              };
            }
  
            months[month].revenue +=
              Number(
                payment.amount || 0
              );
          });
  
        (expenseResult.data || [])
          .forEach(expense => {
  
            const month =
              String(
                expense.expense_date
              ).slice(0, 7);
  
            if (!months[month]) {
              months[month] = {
                sales: 0,
                revenue: 0,
                expenses: 0
              };
            }
  
            months[month].expenses +=
              Number(
                expense.amount || 0
              );
          });
  
        worksheet.columns = [
          {
            header: "Month",
            key: "month",
            width: 15
          },
          {
            header: "Sales",
            key: "sales",
            width: 16
          },
          {
            header: "Revenue",
            key: "revenue",
            width: 16
          },
          {
            header: "Expenses",
            key: "expenses",
            width: 16
          },
          {
            header: "Net Income",
            key: "net_income",
            width: 18
          }
        ];
  
        Object.keys(months)
          .sort()
          .forEach(month => {
  
            const data =
              months[month];
  
            worksheet.addRow({
              month,
              sales:
                data.sales,
              revenue:
                data.revenue,
              expenses:
                data.expenses,
              net_income:
                data.revenue -
                data.expenses
            });
          });
      }
  
      /* =====================================================
         FORMAT WORKSHEET
         ===================================================== */
  
      workbook.worksheets.forEach(
        worksheet => {
  
          worksheet.getRow(1).font = {
            bold: true
          };
  
          worksheet.getRow(1).alignment = {
            vertical: "middle"
          };
  
          worksheet.views = [
            {
              state: "frozen",
              ySplit: 1
            }
          ];
  
          worksheet.eachRow(
            row => {
  
              row.eachCell(
                cell => {
  
                  if (
                    typeof cell.value ===
                    "number"
                  ) {
                    cell.numFmt =
                      '#,##0.00';
                  }
                }
              );
            }
          );
        }
      );
  
      /* =====================================================
         SEND EXCEL FILE
         ===================================================== */
  
      const filename =
        `clearform-${type}-report.xlsx`;
  
      res.setHeader(
        "Content-Type",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      );
  
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${filename}"`
      );
  
      await workbook.xlsx.write(
        res
      );
  
      res.end();
  
    } catch (error) {
  
      console.error(
        "Get report Excel error:",
        error
      );
  
      return res.status(500).json({
        success: false,
        message:
          "Failed to export report to Excel",
        error:
          error.message
      });
    }
  };

  module.exports = {
    getReportSummary,
    getRevenueReport,
    getExpenseReport,
    getInvoiceReport,
    getPerformanceReport,
    getReportCsv,
    getReportExcel
  };