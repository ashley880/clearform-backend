const express = require("express");
const router = express.Router();

const { authenticate } = require("../middleware/auth");
const {
  generateReceiptPdf
} = require("../controllers/pdf/receiptPdfController");


// =====================================================
// THERMAL RECEIPT PDF
// GET /api/invoices/:id/receipt
// =====================================================

router.get(
  "/:id/receipt",
  authenticate,
  generateReceiptPdf
);


module.exports = router;