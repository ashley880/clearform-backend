const express = require("express");

const {
  createItem,
  getItems,
  getItem,
  updateItem,
  deleteItem
} = require("../controllers/itemController");

const {
  authenticate
} = require("../middleware/auth");

const router = express.Router();


/* =========================================================
   CREATE ITEM
   ========================================================= */

router.post(
  "/",
  authenticate,
  createItem
);


/* =========================================================
   GET ALL ITEMS
   ========================================================= */

router.get(
  "/",
  authenticate,
  getItems
);


/* =========================================================
   GET SINGLE ITEM
   ========================================================= */

router.get(
  "/:id",
  authenticate,
  getItem
);


/* =========================================================
   UPDATE ITEM
   ========================================================= */

router.put(
  "/:id",
  authenticate,
  updateItem
);


/* =========================================================
   DELETE ITEM
   ========================================================= */

router.delete(
  "/:id",
  authenticate,
  deleteItem
);


module.exports = router;