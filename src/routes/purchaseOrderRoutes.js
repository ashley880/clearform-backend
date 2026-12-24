const express = require("express");

const router = express.Router();

const {
  createPurchaseOrder,
  getPurchaseOrders,
  getPurchaseOrderById,
  updatePurchaseOrder,
  updatePurchaseOrderStatus,
  deletePurchaseOrder
} = require("../controllers/purchaseOrderController");

const {
  authenticate
} = require("../middleware/auth");


/* =========================================================
   CREATE PURCHASE ORDER
========================================================= */

router.post(
  "/",
  authenticate,
  createPurchaseOrder
);


/* =========================================================
   GET ALL PURCHASE ORDERS
========================================================= */

router.get(
  "/",
  authenticate,
  getPurchaseOrders
);


/* =========================================================
   GET SINGLE PURCHASE ORDER
========================================================= */

router.get(
  "/:id",
  authenticate,
  getPurchaseOrderById
);


/* =========================================================
   UPDATE PURCHASE ORDER
========================================================= */

router.put(
  "/:id",
  authenticate,
  updatePurchaseOrder
);

//status
router.patch("/:id/status", authenticate, updatePurchaseOrderStatus);

/* =========================================================
   DELETE PURCHASE ORDER
========================================================= */

router.delete(
  "/:id",
  authenticate,
  deletePurchaseOrder
);


module.exports = router;