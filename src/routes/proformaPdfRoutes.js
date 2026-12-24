const express = require("express");

const router = express.Router();

const {
  authenticate
} = require("../middleware/auth");

const {
  generateProformaPdf
} = require("../controllers/pdf/proformaPdfController");


/* =========================================================
   GENERATE PROFORMA PDF
   ========================================================= */

router.get(
  "/:id/pdf",
  authenticate,
  generateProformaPdf
);


module.exports = router;