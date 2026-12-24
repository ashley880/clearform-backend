const express = require("express");

const router = express.Router();

const {
  createPayment,
  getPayments,
  getPaymentById,
 
} = require("../controllers/paymentController");

const {
  authenticate
} = require("../middleware/auth");


/* =========================================================
   CREATE PAYMENT
========================================================= */

router.post(
  "/",
  authenticate,
  createPayment
);


/* =========================================================
   GET ALL PAYMENTS
========================================================= */

router.get(
  "/",
  authenticate,
  getPayments
);


/* =========================================================
   GET SINGLE PAYMENT
========================================================= */

router.get(
  "/:id",
  authenticate,
  getPaymentById
);



module.exports = router;