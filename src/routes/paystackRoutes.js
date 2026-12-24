
const express = require("express");

const {
  initializePayment,
  verifyPayment
} = require("../controllers/paystackController");

const {
  authenticate
} = require("../middleware/auth");

const router = express.Router();


/* =========================================================
   INITIALIZE SUBSCRIPTION PAYMENT
========================================================= */

router.post(
  "/initialize",
  authenticate,
  initializePayment
);


/* =========================================================
   VERIFY SUBSCRIPTION PAYMENT
========================================================= */

router.get(
  "/verify/:reference",
  authenticate,
  verifyPayment
);


module.exports = router;
