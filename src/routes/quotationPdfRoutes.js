const express = require("express");

const router = express.Router();

const {
  generateQuotationPdf
} = require("../controllers/pdf/quotationPdfController");

const {
  authenticate
} = require("../middleware/auth");


/* =========================================================
   GENERATE QUOTATION PDF
   ========================================================= */

router.get(
  "/:id/pdf",
  authenticate,
  generateQuotationPdf
);


module.exports = router;