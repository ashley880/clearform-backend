const express = require("express");

const router = express.Router();

const {
  verifyInvoice
} = require("../controllers/verificationController");


// =====================================================
// PUBLIC INVOICE VERIFICATION
// GET /api/public/verify/:token
// =====================================================

router.get(
  "/verify/:token",
  verifyInvoice
);


module.exports = router;