const express = require("express");

const router = express.Router();

const {
    createExpense,
    getExpenses,
    getExpenseById,
    updateExpense,
    deleteExpense
  } = require("../controllers/expenseController");

const {
  authenticate
} = require("../middleware/auth");


/* =========================================================
   CREATE EXPENSE
   ========================================================= */

router.post(
  "/",
  authenticate,
  createExpense
);

/* =========================================================
   GET ALL EXPENSES
   ========================================================= */

   router.get(
    "/",
    authenticate,
    getExpenses
  );

  /* =========================================================
   GET SINGLE EXPENSE
   ========================================================= */

router.get(
    "/:id",
    authenticate,
    getExpenseById
  );

  /* =========================================================
   UPDATE EXPENSE
   ========================================================= */

router.put(
    "/:id",
    authenticate,
    updateExpense
  );

  /* =========================================================
   DELETE EXPENSE
   ========================================================= */

router.delete(
    "/:id",
    authenticate,
    deleteExpense
  );
  
module.exports = router;