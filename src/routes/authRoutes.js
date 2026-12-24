
const express = require("express");

const {
  signup,
  login,
  getMe,
  requestPasswordReset,
  resetPassword
} = require("../controllers/authController");

const {
  authenticate
} = require("../middleware/auth");

const router = express.Router();


/* =========================================================
   SIGN UP
========================================================= */

router.post(
  "/signup",
  signup
);


/* =========================================================
   LOGIN
========================================================= */

router.post(
  "/login",
  login
);


/* =========================================================
   REQUEST PASSWORD RESET
========================================================= */

router.post(
  "/forgot-password",
  requestPasswordReset
);


/* =========================================================
   RESET PASSWORD
========================================================= */

router.post(
  "/reset-password",
  resetPassword
);


/* =========================================================
   CURRENT USER
========================================================= */

router.get(
  "/me",
  authenticate,
  getMe
);


module.exports = router;
