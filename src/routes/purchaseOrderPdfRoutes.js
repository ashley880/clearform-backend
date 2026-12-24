const express = require("express");

const router = express.Router();

const {
  authenticate
} = require("../middleware/auth");

const {
  generatePurchaseOrderPdf
} = require("../controllers/pdf/purchaseOrderPdfController");


/* =========================================================
   GENERATE PURCHASE ORDER PDF
   ========================================================= */

router.get(
  "/:id/pdf",
  authenticate,
  generatePurchaseOrderPdf
);


module.exports = router;