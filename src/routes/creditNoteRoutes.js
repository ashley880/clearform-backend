const express = require("express");

const router = express.Router();

const {
  createCreditNote,
  getCreditNotes,
  getCreditNotesByInvoice,
  getCreditNoteById
} = require("../controllers/creditNoteController");

const {
  authenticate
} = require("../middleware/auth");


/* =========================================================
   CREATE CREDIT NOTE
========================================================= */

router.post(
  "/",
  authenticate,
  createCreditNote
);


/* =========================================================
   GET ALL CREDIT NOTES
========================================================= */

router.get(
  "/",
  authenticate,
  getCreditNotes
);


/* =========================================================
   GET CREDIT NOTES FOR AN INVOICE
========================================================= */

router.get(
  "/invoice/:invoiceId",
  authenticate,
  getCreditNotesByInvoice
);


/* =========================================================
   GET SINGLE CREDIT NOTE
========================================================= */

router.get(
  "/:id",
  authenticate,
  getCreditNoteById
);


module.exports = router;