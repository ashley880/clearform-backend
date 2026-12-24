const express = require("express");

const router = express.Router();

const {
  createSupplier,
  getSuppliers,
  getSupplier,
  updateSupplier,
  deleteSupplier
} = require("../controllers/supplierController");

const {
  authenticate
} = require("../middleware/auth");


/* =========================================================
   CREATE SUPPLIER
========================================================= */

router.post(
  "/",
  authenticate,
  createSupplier
);


/* =========================================================
   GET ALL SUPPLIERS
========================================================= */

router.get(
  "/",
  authenticate,
  getSuppliers
);


/* =========================================================
   GET SINGLE SUPPLIER
========================================================= */

router.get(
  "/:id",
  authenticate,
  getSupplier
);


/* =========================================================
   UPDATE SUPPLIER
========================================================= */

router.put(
  "/:id",
  authenticate,
  updateSupplier
);


/* =========================================================
   DELETE SUPPLIER
========================================================= */

router.delete(
  "/:id",
  authenticate,
  deleteSupplier
);


module.exports = router;