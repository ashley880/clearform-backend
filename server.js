
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");

const {
  supabaseAdmin
} = require("./config/supabase");

const {
  startSubscriptionReminderScheduler
} = require("./src/services/subscriptionReminderService");

const app = express();


/* =========================================================
   SECURITY
========================================================= */

app.use(helmet());


/* =========================================================
   CORS
========================================================= */

app.use(
  cors({
    origin: true,
    credentials: true
  })
);


/* =========================================================
   BODY PARSING
========================================================= */

app.use(express.json());

app.use(express.urlencoded({
  extended: true
}));


// AUTH ROUTES

const authRoutes =
  require("./src/routes/authRoutes");

app.use("/api/auth", authRoutes);


// SETTINGS ROUTES

const settingsRoutes =
  require("./src/routes/settingsRoutes");

app.use("/api/settings", settingsRoutes);


// ITEM ROUTES

const itemRoutes =
  require("./src/routes/itemRoutes");

app.use("/api/items", itemRoutes);


// CLIENT ROUTES

const clientRoutes =
  require("./src/routes/clientRoutes");

app.use("/api/clients", clientRoutes);


// INVOICE ROUTES

const invoiceRoutes =
  require("./src/routes/invoiceRoutes");

app.use("/api/invoices", invoiceRoutes);


// PAYMENT ROUTES

const paymentRoutes =
  require("./src/routes/paymentRoutes");

app.use("/api/payments", paymentRoutes);


// PAYSTACK SUBSCRIPTION ROUTES

const paystackRoutes =
  require("./src/routes/paystackRoutes");

app.use("/api/paystack", paystackRoutes);


// QUOTATION ROUTES

const quotationRoutes =
  require("./src/routes/quotationRoutes");

app.use("/api/quotations", quotationRoutes);


// PROFORMA ROUTES

const proformaRoutes =
  require("./src/routes/proformaRoutes");

app.use("/api/proformas", proformaRoutes);


// CREDIT NOTE ROUTES

const creditNoteRoutes =
  require("./src/routes/creditNoteRoutes");

app.use("/api/credit-notes", creditNoteRoutes);


// PURCHASE ORDER ROUTES

const purchaseOrderRoutes =
  require("./src/routes/purchaseOrderRoutes");

app.use("/api/purchase-orders", purchaseOrderRoutes);


// SUPPLIER ROUTES

const supplierRoutes =
  require("./src/routes/supplierRoutes");

app.use("/api/suppliers", supplierRoutes);


// DELIVERY NOTE ROUTES

const deliveryNoteRoutes =
  require("./src/routes/deliveryNoteRoutes");

app.use("/api/delivery-notes", deliveryNoteRoutes);


// INVOICE PDF

const invoicePdfRoutes =
  require("./src/routes/invoicePdfRoutes");

app.use("/api/invoices", invoicePdfRoutes);


// QUOTATION PDF

const quotationPdfRoutes =
  require("./src/routes/quotationPdfRoutes");

app.use("/api/quotations", quotationPdfRoutes);


// PROFORMA PDF

const proformaPdfRoutes =
  require("./src/routes/proformaPdfRoutes");

app.use("/api/proformas", proformaPdfRoutes);


// CREDIT NOTE PDF

const creditNotePdfRoutes =
  require("./src/routes/creditNotePdfRoutes");

app.use("/api/credit-note-pdf", creditNotePdfRoutes);


// PURCHASE ORDER PDF

const purchaseOrderPdfRoutes =
  require("./src/routes/purchaseOrderPdfRoutes");

app.use("/api/purchase-orders", purchaseOrderPdfRoutes);


// DELIVERY NOTE PDF

const deliveryNotePdfRoutes =
  require("./src/routes/deliveryNotePdfRoutes");

app.use("/api/delivery-notes", deliveryNotePdfRoutes);


// RECEIPT PDF

const receiptPdfRoutes =
  require("./src/routes/receiptPdfRoutes");

app.use("/api/invoices", receiptPdfRoutes);


// PUBLIC VERIFICATION

const publicVerificationRoutes =
  require("./src/routes/publicVerificationRoutes");

app.use("/api/public", publicVerificationRoutes);


// EXPENSES

const expenseRoutes =
  require("./src/routes/expenseRoutes");

app.use("/api/expenses", expenseRoutes);


// REPORTS

const reportRoutes =
  require("./src/routes/reportRoutes");

app.use("/api/reports", reportRoutes);


// DASHBOARD

const dashboardRoutes =
  require("./src/routes/dashboardRoutes");

app.use("/api/dashboard", dashboardRoutes);


/* =========================================================
   HEALTH CHECK
========================================================= */

app.get("/api/health", async (req, res) => {
  try {
    const { error } =
      await supabaseAdmin
        .from("users")
        .select("id")
        .limit(1);

    if (error) {
      throw error;
    }

    res.json({
      success: true,
      message: "API is running",
      database: "connected"
    });

  } catch (error) {
    console.error(
      "Health check error:",
      error
    );

    res.status(500).json({
      success: false,
      message: "API is running but database connection failed"
    });
  }
});


/* =========================================================
   404
========================================================= */

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "Route not found"
  });
});


/* =========================================================
   SERVER
========================================================= */

const PORT =
  process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(
    `Server running on port ${PORT}`
  );

  // Start subscription reminder emails.
  startSubscriptionReminderScheduler();
});
