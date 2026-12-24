const express = require("express");

const router = express.Router();

const {
    createInvoice,
    getInvoices,
    getInvoiceById,
    updateInvoice,
    deleteInvoice
  } = require("../controllers/invoiceController");

const {
  authenticate
} = require("../middleware/auth");

const {
  getInvoicePayments
} = require("../controllers/paymentController");

/* =========================================================
   CREATE INVOICE
========================================================= */

router.post(
  "/",
  authenticate,
  createInvoice
);

/* =========================
   GET ALL INVOICES
========================= */

router.get(
    "/",
    authenticate,
    getInvoices
  );
  
  
  /* =========================
     GET SINGLE INVOICE
  ========================= */
  
  router.get(
    "/:id",
    authenticate,
    getInvoiceById
  );

  /* =========================================================
   UPDATE
========================================================= */

router.put(
    "/:id",
    authenticate,
    updateInvoice
  );
  
  
  /* =========================================================
     DELETE
  ========================================================= */
  
  router.delete(
    "/:id",
    authenticate,
    deleteInvoice
  );

  /* =========================================================
   GET PAYMENTS FOR INVOICE
========================================================= */

router.get(
  "/:id/payments",
  authenticate,
  getInvoicePayments
);

module.exports = router;