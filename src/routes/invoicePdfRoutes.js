const express = require("express");

const router = express.Router();

const {
  generateInvoicePdf
} = require("../controllers/pdf/invoicePdfController");

const {
  authenticate
} = require("../middleware/auth");


/* =========================================================
   GENERATE INVOICE PDF
   ========================================================= */

router.get(
  "/:id/pdf",
  authenticate,
  generateInvoicePdf
);


module.exports = router;