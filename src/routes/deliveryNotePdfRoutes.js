const express = require("express");

const router = express.Router();

const {
  authenticate
} = require("../middleware/auth");

const {
  generateDeliveryNotePdf
} = require("../controllers/pdf/deliveryNotePdfController");


/* =========================================================
   GENERATE DELIVERY NOTE PDF
   ========================================================= */

router.get(
  "/:id/pdf",
  authenticate,
  generateDeliveryNotePdf
);


module.exports = router;