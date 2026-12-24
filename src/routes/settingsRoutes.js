
const express = require("express");
const multer = require("multer");

const {
  getSettings,
  updateSettings,
  uploadBusinessLogo
} = require("../controllers/settingsController");

const { authenticate } = require("../middleware/auth");

const router = express.Router();


/* =========================================================
   LOGO UPLOAD CONFIGURATION
   ========================================================= */

const upload = multer({

  storage: multer.memoryStorage(),

  limits: {
    fileSize: 3 * 1024 * 1024
  }

});


/* =========================================================
   SETTINGS ROUTES
   ========================================================= */

router.get("/", authenticate, getSettings);

router.put("/", authenticate, updateSettings);

router.post(
  "/logo",
  authenticate,
  upload.single("logo"),
  uploadBusinessLogo
);


module.exports = router;
