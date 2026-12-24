const express = require("express");

const router = express.Router();

const {
  generateCreditNotePdf
} = require("../controllers/pdf/creditNotePdfController");

const {
  authenticate
} = require("../middleware/auth");


/* =========================================================
   GENERATE CREDIT NOTE PDF
   ========================================================= */

router.get(
  "/:id",
  authenticate,
  generateCreditNotePdf
);


module.exports = router;