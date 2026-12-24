const express = require("express");

const router = express.Router();

const {
  getReportSummary,
  getRevenueReport,
  getExpenseReport,
  getInvoiceReport,
  getPerformanceReport,
  getReportCsv,
  getReportExcel
} = require("../controllers/reportController");

const {
  authenticate
} = require("../middleware/auth");


/* =========================================================
   GET REPORT SUMMARY
   ========================================================= */

router.get(
  "/summary",
  authenticate,
  getReportSummary
);


/* =========================================================
   GET REVENUE REPORT
   ========================================================= */

   router.get(
    "/revenue",
    authenticate,
    getRevenueReport
  );

  /* =========================================================
   GET EXPENSE REPORT
   ========================================================= */

router.get(
    "/expenses",
    authenticate,
    getExpenseReport
  );

  /* =========================================================
   GET INVOICE REPORT
   ========================================================= */

router.get(
    "/invoices",
    authenticate,
    getInvoiceReport
  );


  /* =========================================================
   GET BUSINESS PERFORMANCE REPORT
   ========================================================= */

router.get(
    "/performance",
    authenticate,
    getPerformanceReport
  );

  /* =========================================================
   EXPORT REPORT AS CSV
   ========================================================= */

router.get(
    "/export/csv",
    authenticate,
    getReportCsv
  );

  router.get(
    "/export/excel",
    authenticate,
    getReportExcel
  );
  
module.exports = router;