const express = require("express");

const router = express.Router();

const {
  createProforma,
  getProformas,
  getProformaById,
  convertProformaToInvoice,
  updateProforma,
  deleteProforma,
} = require("../controllers/proformaController");

const {
  authenticate
} = require("../middleware/auth");


/* =========================================================
   CREATE PROFORMA
========================================================= */

router.post(
  "/",
  authenticate,
  createProforma
);


/* =========================================================
   GET ALL PROFORMAS
========================================================= */

router.get(
  "/",
  authenticate,
  getProformas
);


/* =========================================================
   GET SINGLE PROFORMA
========================================================= */

router.get(
  "/:id",
  authenticate,
  getProformaById
);


/* =========================================================
   CONVERT PROFORMA TO INVOICE
========================================================= */

router.post(
    "/:id/convert",
    authenticate,
    convertProformaToInvoice
  );


  /* =========================================================
   UPDATE PROFORMA
========================================================= */

router.put(
    "/:id",
    authenticate,
    updateProforma
  );
  
  
  /* =========================================================
     DELETE PROFORMA
  ========================================================= */
  
  router.delete(
    "/:id",
    authenticate,
    deleteProforma
  );
  
module.exports = router;