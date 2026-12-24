const express = require("express");

const router = express.Router();

const {
  createQuotation,
  getQuotations,
  getQuotationById,
  convertQuotationToInvoice,
  updateQuotationStatus,
  updateQuotation,
  deleteQuotation
} = require("../controllers/quotationController");

const {
  authenticate
} = require("../middleware/auth");


/* =========================================================
   CREATE QUOTATION
========================================================= */

router.post(
  "/",
  authenticate,
  createQuotation
);


/* =========================================================
   GET ALL QUOTATIONS
========================================================= */

router.get(
  "/",
  authenticate,
  getQuotations
);


/* =========================================================
   GET SINGLE QUOTATION
========================================================= */

router.get(
  "/:id",
  authenticate,
  getQuotationById
);

//convert

router.post(
    "/:id/convert",
    authenticate,
    convertQuotationToInvoice
  );

//status

router.patch(
  "/:id/status",
  authenticate,
  updateQuotationStatus
);

  /* =========================================================
   UPDATE QUOTATION
========================================================= */

router.put(
    "/:id",
    authenticate,
    updateQuotation
  );
  
  
  /* =========================================================
     DELETE QUOTATION
  ========================================================= */
  
  router.delete(
    "/:id",
    authenticate,
    deleteQuotation
  );
  
module.exports = router;