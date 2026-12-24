const express = require("express");

const router = express.Router();

const {
  createDeliveryNote,
  getDeliveryNotes,
  getDeliveryNoteById,
  updateDeliveryNote,
  markDeliveryNoteAsDelivered,
  deleteDeliveryNote
} = require("../controllers/deliveryNoteController");

const {
  authenticate
} = require("../middleware/auth");


/* =========================================================
   CREATE DELIVERY NOTE
   ========================================================= */

router.post(
  "/",
  authenticate,
  createDeliveryNote
);


/* =========================================================
   MARK DELIVERY NOTE AS DELIVERED
   ========================================================= */

   router.patch(
    "/:id/status",
    authenticate,
    markDeliveryNoteAsDelivered
  );

/* =========================================================
   GET ALL DELIVERY NOTES
   ========================================================= */

router.get(
  "/",
  authenticate,
  getDeliveryNotes
);


/* =========================================================
   GET SINGLE DELIVERY NOTE
   ========================================================= */

router.get(
  "/:id",
  authenticate,
  getDeliveryNoteById
);


/* =========================================================
   UPDATE DELIVERY NOTE
   ========================================================= */

router.put(
  "/:id",
  authenticate,
  updateDeliveryNote
);


/* =========================================================
   DELETE DELIVERY NOTE
   ========================================================= */

router.delete(
  "/:id",
  authenticate,
  deleteDeliveryNote
);


module.exports = router;