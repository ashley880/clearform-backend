const {
  supabaseAdmin
} = require("../../config/supabase");

const {
  getUserSubscription,
  getEffectivePlan
} = require("../services/subscriptionService");


/* =========================================================
   CHECK EXPENSE SUBSCRIPTION ACCESS
========================================================= */

const checkExpenseAccess = async (userId) => {
  try {
    const subscription = await getUserSubscription(userId);
    const plan = getEffectivePlan(subscription);

    if (plan === "expired") {
      return {
        allowed: false,
        message: "Your trial or subscription has expired. Please upgrade to continue."
      };
    }

    if (!["business", "premium"].includes(plan)) {
      return {
        allowed: false,
        message: "Expenses are available on Business and Premium plans. Upgrade to continue."
      };
    }

    return { allowed: true };

  } catch (error) {
    return {
      allowed: false,
      message: "No active subscription was found for your account."
    };
  }
};

/* =========================================================
   CREATE EXPENSE
   ========================================================= */

const createExpense = async (req, res) => {

  try {

    const userId = req.user.id;

    const access = await checkExpenseAccess(userId);

      if (!access.allowed) {
        return res.status(403).json({
          success: false,
          message: access.message
        });
      }

    const {
      expense_date,
      category,
      description,
      amount,
      payment_method,
      reference = null,
      notes = null
    } = req.body;


    /* =====================================================
       VALIDATION
       ===================================================== */

    if (!category || !category.trim()) {

      return res.status(400).json({
        success: false,
        message: "Expense category is required"
      });

    }


    if (!description || !description.trim()) {

      return res.status(400).json({
        success: false,
        message: "Expense description is required"
      });

    }


    const expenseAmount = Number(amount);


    if (
      !Number.isFinite(expenseAmount) ||
      expenseAmount <= 0
    ) {

      return res.status(400).json({
        success: false,
        message: "Expense amount must be greater than 0"
      });

    }


    /* =====================================================
       VALIDATE EXPENSE CATEGORY
       ===================================================== */

    const allowedCategories = [
      "Rent",
      "Supplies",
      "Transport",
      "Utilities",
      "Salaries",
      "Marketing",
      "Equipment",
      "Maintenance",
      "Communication",
      "Other"
    ];


    if (!allowedCategories.includes(category.trim())) {

      return res.status(400).json({
        success: false,
        message: "Invalid expense category"
      });

    }


    /* =====================================================
       VALIDATE PAYMENT METHOD
       ===================================================== */

    const allowedPaymentMethods = [
      "Cash",
      "Bank Transfer",
      "M-Pesa",
      "Card",
      "Other"
    ];


    if (!allowedPaymentMethods.includes(payment_method)) {

      return res.status(400).json({
        success: false,
        message: "Invalid payment method"
      });

    }


    /* =====================================================
       VALIDATE EXPENSE DATE
       ===================================================== */

    if (expense_date) {

      const parsedDate =
        new Date(expense_date);

      if (Number.isNaN(parsedDate.getTime())) {

        return res.status(400).json({
          success: false,
          message: "Invalid expense date"
        });

      }

    }


    /* =====================================================
       GET NEXT EXPENSE NUMBER
       ===================================================== */

    const {
      data: sequenceData,
      error: sequenceError
    } = await supabaseAdmin
      .rpc(
        "get_next_document_number",
        {
          p_user_id: userId,
          p_document_type: "expense"
        }
      );


    if (sequenceError) {

      console.error(
        "Expense number error:",
        sequenceError
      );

      return res.status(500).json({
        success: false,
        message:
          "Unable to generate expense number"
      });

    }


    /* =====================================================
       BUILD EXPENSE NUMBER
       ===================================================== */

    const expenseNumber =
      `EXP-${String(sequenceData).padStart(5, "0")}`;


    /* =====================================================
       SAVE EXPENSE
       ===================================================== */

    const {
      data: expense,
      error: expenseError
    } = await supabaseAdmin
      .from("expenses")
      .insert({

        user_id:
          userId,

        expense_number:
          expenseNumber,

        expense_date:
          expense_date || undefined,

        category:
          category.trim(),

        description:
          description.trim(),

        amount:
          Math.round(expenseAmount * 100) / 100,

        payment_method,

        reference:
          reference
            ? reference.trim()
            : null,

        notes:
          notes
            ? notes.trim()
            : null

      })
      .select()
      .single();


    if (expenseError) {

      console.error(
        "Create expense error:",
        expenseError
      );

      return res.status(500).json({
        success: false,
        message:
          "Unable to create expense"
      });

    }


    /* =====================================================
       SUCCESS
       ===================================================== */

    return res.status(201).json({

      success: true,

      message:
        "Expense created successfully",

      expense

    });


  } catch (error) {

    console.error(
      "Create expense error:",
      error
    );

    return res.status(500).json({

      success: false,

      message:
        error.message ||
        "Something went wrong while creating the expense"

    });

  }

};


/* =========================================================
   GET ALL EXPENSES
   ========================================================= */

   const getExpenses = async (req, res) => {

    try {
  
      const userId = req.user.id;
  
  
      /* =====================================================
         GET EXPENSES
         ===================================================== */
  
      const {
        data: expenses,
        error: expensesError
      } = await supabaseAdmin
        .from("expenses")
        .select("*")
        .eq("user_id", userId)
        .order("expense_date", {
          ascending: false
        })
        .order("created_at", {
          ascending: false
        });
  
  
      if (expensesError) {
  
        console.error(
          "Get expenses error:",
          expensesError
        );
  
        return res.status(500).json({
          success: false,
          message:
            "Unable to retrieve expenses"
        });
  
      }
  
  
      /* =====================================================
         SUCCESS
         ===================================================== */
  
      return res.status(200).json({
  
        success: true,
  
        expenses
  
      });
  
  
    } catch (error) {
  
      console.error(
        "Get expenses error:",
        error
      );
  
      return res.status(500).json({
  
        success: false,
  
        message:
          error.message ||
          "Something went wrong while retrieving expenses"
  
      });
  
    }
  
  };

   /* =========================================================
    GET SINGLE EXPENSE
    ========================================================= */

const getExpenseById = async (req, res) => {

  try {

    const userId = req.user.id;

    const {
      id
    } = req.params;


    /* =====================================================
       VALIDATE EXPENSE ID
       ===================================================== */

    if (!id) {

      return res.status(400).json({
        success: false,
        message: "Expense ID is required"
      });

    }


    /* =====================================================
       GET EXPENSE
       ===================================================== */

    const {
      data: expense,
      error: expenseError
    } = await supabaseAdmin
      .from("expenses")
      .select("*")
      .eq("id", id)
      .eq("user_id", userId)
      .single();


    /* =====================================================
       HANDLE NOT FOUND
       ===================================================== */

    if (expenseError) {

      if (expenseError.code === "PGRST116") {

        return res.status(404).json({
          success: false,
          message: "Expense not found"
        });

      }


      console.error(
        "Get expense by ID error:",
        expenseError
      );

      return res.status(500).json({
        success: false,
        message:
          "Unable to retrieve expense"
      });

    }


    /* =====================================================
       SUCCESS
       ===================================================== */

    return res.status(200).json({

      success: true,

      expense

    });


  } catch (error) {

    console.error(
      "Get expense by ID error:",
      error
    );

    return res.status(500).json({

      success: false,

      message:
        error.message ||
        "Something went wrong while retrieving the expense"

    });

  }

};


 /* =========================================================
    UPDATE EXPENSE
    ========================================================= */

    const updateExpense = async (req, res) => {

      try {
    
        const userId = req.user.id;

        const access = await checkExpenseAccess(userId);

          if (!access.allowed) {
            return res.status(403).json({
              success: false,
              message: access.message
            });
          }
    
        const {
          id
        } = req.params;
    
        const {
          expense_date,
          category,
          description,
          amount,
          payment_method,
          reference,
          notes
        } = req.body;
    
    
        /* =====================================================
           VALIDATE EXPENSE ID
           ===================================================== */
    
        if (!id) {
    
          return res.status(400).json({
            success: false,
            message: "Expense ID is required"
          });
    
        }
    
    
        /* =====================================================
           CHECK EXPENSE EXISTS
           ===================================================== */
    
        const {
          data: existingExpense,
          error: existingExpenseError
        } = await supabaseAdmin
          .from("expenses")
          .select("id")
          .eq("id", id)
          .eq("user_id", userId)
          .single();
    
    
        if (existingExpenseError) {
    
          if (
            existingExpenseError.code === "PGRST116"
          ) {
    
            return res.status(404).json({
              success: false,
              message: "Expense not found"
            });
    
          }
    
    
          console.error(
            "Check expense error:",
            existingExpenseError
          );
    
          return res.status(500).json({
            success: false,
            message:
              "Unable to find expense"
          });
    
        }
    
    
        /* =====================================================
           VALIDATE EXPENSE CATEGORY
           ===================================================== */
    
        if (category !== undefined) {
    
          const allowedCategories = [
            "Rent",
            "Supplies",
            "Transport",
            "Utilities",
            "Salaries",
            "Marketing",
            "Equipment",
            "Maintenance",
            "Communication",
            "Other"
          ];
    
    
          if (
            !allowedCategories.includes(
              category.trim()
            )
          ) {
    
            return res.status(400).json({
              success: false,
              message: "Invalid expense category"
            });
    
          }
    
        }
    
    
        /* =====================================================
           VALIDATE PAYMENT METHOD
           ===================================================== */
    
        if (payment_method !== undefined) {
    
          const allowedPaymentMethods = [
            "Cash",
            "Bank Transfer",
            "M-Pesa",
            "Card",
            "Other"
          ];
    
    
          if (
            !allowedPaymentMethods.includes(
              payment_method
            )
          ) {
    
            return res.status(400).json({
              success: false,
              message: "Invalid payment method"
            });
    
          }
    
        }
    
    
        /* =====================================================
           VALIDATE DESCRIPTION
           ===================================================== */
    
        if (description !== undefined) {
    
          if (
            !description ||
            !description.trim()
          ) {
    
            return res.status(400).json({
              success: false,
              message:
                "Expense description is required"
            });
    
          }
    
        }
    
    
        /* =====================================================
           VALIDATE AMOUNT
           ===================================================== */
    
        let normalizedAmount;
    
        if (amount !== undefined) {
    
          normalizedAmount =
            Number(amount);
    
    
          if (
            !Number.isFinite(normalizedAmount) ||
            normalizedAmount <= 0
          ) {
    
            return res.status(400).json({
              success: false,
              message:
                "Expense amount must be greater than 0"
            });
    
          }
    
    
          normalizedAmount =
            Math.round(
              normalizedAmount * 100
            ) / 100;
    
        }
    
    
        /* =====================================================
           VALIDATE EXPENSE DATE
           ===================================================== */
    
        if (expense_date !== undefined) {
    
          const parsedDate =
            new Date(expense_date);
    
    
          if (
            Number.isNaN(
              parsedDate.getTime()
            )
          ) {
    
            return res.status(400).json({
              success: false,
              message:
                "Invalid expense date"
            });
    
          }
    
        }
    
    
        /* =====================================================
           BUILD UPDATE DATA
           ===================================================== */
    
        const updateData = {};
    
    
        if (expense_date !== undefined) {
    
          updateData.expense_date =
            expense_date;
    
        }
    
    
        if (category !== undefined) {
    
          updateData.category =
            category.trim();
    
        }
    
    
        if (description !== undefined) {
    
          updateData.description =
            description.trim();
    
        }
    
    
        if (amount !== undefined) {
    
          updateData.amount =
            normalizedAmount;
    
        }
    
    
        if (payment_method !== undefined) {
    
          updateData.payment_method =
            payment_method;
    
        }
    
    
        if (reference !== undefined) {
    
          updateData.reference =
            reference
              ? reference.trim()
              : null;
    
        }
    
    
        if (notes !== undefined) {
    
          updateData.notes =
            notes
              ? notes.trim()
              : null;
    
        }
    
    
        /* =====================================================
           CHECK UPDATE DATA
           ===================================================== */
    
        if (
          Object.keys(updateData).length === 0
        ) {
    
          return res.status(400).json({
            success: false,
            message:
              "No expense fields were provided for update"
          });
    
        }
    
    
        /* =====================================================
           UPDATE EXPENSE
           ===================================================== */
    
        updateData.updated_at =
          new Date().toISOString();
    
    
        const {
          data: expense,
          error: updateError
        } = await supabaseAdmin
          .from("expenses")
          .update(updateData)
          .eq("id", id)
          .eq("user_id", userId)
          .select()
          .single();
    
    
        if (updateError) {
    
          console.error(
            "Update expense error:",
            updateError
          );
    
          return res.status(500).json({
            success: false,
            message:
              "Unable to update expense"
          });
    
        }
    
    
        /* =====================================================
           SUCCESS
           ===================================================== */
    
        return res.status(200).json({
    
          success: true,
    
          message:
            "Expense updated successfully",
    
          expense
    
        });
    
    
      } catch (error) {
    
        console.error(
          "Update expense error:",
          error
        );
    
        return res.status(500).json({
    
          success: false,
    
          message:
            error.message ||
            "Something went wrong while updating the expense"
    
        });
    
      }
    
    };


    /* =========================================================
   DELETE EXPENSE
   ========================================================= */

const deleteExpense = async (req, res) => {

  try {

    const userId = req.user.id;

    const access = await checkExpenseAccess(userId);

      if (!access.allowed) {
        return res.status(403).json({
          success: false,
          message: access.message
        });
      }

    const {
      id
    } = req.params;


    /* =====================================================
       VALIDATE EXPENSE ID
       ===================================================== */

    if (!id) {

      return res.status(400).json({
        success: false,
        message: "Expense ID is required"
      });

    }


    /* =====================================================
       CHECK EXPENSE EXISTS
       ===================================================== */

    const {
      data: existingExpense,
      error: existingExpenseError
    } = await supabaseAdmin
      .from("expenses")
      .select("id, expense_number")
      .eq("id", id)
      .eq("user_id", userId)
      .single();


    if (existingExpenseError) {

      if (
        existingExpenseError.code === "PGRST116"
      ) {

        return res.status(404).json({
          success: false,
          message: "Expense not found"
        });

      }


      console.error(
        "Check expense error:",
        existingExpenseError
      );

      return res.status(500).json({
        success: false,
        message:
          "Unable to find expense"
      });

    }


    /* =====================================================
       DELETE EXPENSE
       ===================================================== */

    const {
      error: deleteError
    } = await supabaseAdmin
      .from("expenses")
      .delete()
      .eq("id", id)
      .eq("user_id", userId);


    if (deleteError) {

      console.error(
        "Delete expense error:",
        deleteError
      );

      return res.status(500).json({
        success: false,
        message:
          "Unable to delete expense"
      });

    }


    /* =====================================================
       SUCCESS
       ===================================================== */

    return res.status(200).json({

      success: true,

      message:
        "Expense deleted successfully",

      expenseNumber:
        existingExpense.expense_number

    });


  } catch (error) {

    console.error(
      "Delete expense error:",
      error
    );

    return res.status(500).json({

      success: false,

      message:
        error.message ||
        "Something went wrong while deleting the expense"

    });

  }

};

module.exports = {
  createExpense,
  getExpenses,
  getExpenseById,
  updateExpense,
  deleteExpense
};