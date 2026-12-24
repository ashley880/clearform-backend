const express = require("express");

const {
  createClient,
  getClients,
  getClient,
  updateClient,
  deleteClient
} = require("../controllers/clientController");

const {
  authenticate
} = require("../middleware/auth");

const router = express.Router();


/* =========================================================
   CREATE CLIENT
   ========================================================= */

router.post(
  "/",
  authenticate,
  createClient
);


/* =========================================================
   GET ALL CLIENTS
   ========================================================= */

router.get(
  "/",
  authenticate,
  getClients
);


/* =========================================================
   GET SINGLE CLIENT
   ========================================================= */

router.get(
  "/:id",
  authenticate,
  getClient
);


/* =========================================================
   UPDATE CLIENT
   ========================================================= */

router.put(
  "/:id",
  authenticate,
  updateClient
);


/* =========================================================
   DELETE CLIENT
   ========================================================= */

router.delete(
  "/:id",
  authenticate,
  deleteClient
);


module.exports = router;