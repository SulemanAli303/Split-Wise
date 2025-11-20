// File: routes/expenseRoutes.js
const express = require("express");
const { protect } = require("../middleware/authMiddleware");
const {
  addExpense,
  updateExpense,
  deleteExpense,
  getGroupExpenses,
  getGroupBalances,
  settleUp,
} = require("../controllers/expenseController");

const router = express.Router();

router.post("/:groupId", protect, addExpense);
router.put("/:expenseId", protect, updateExpense);
router.delete("/:expenseId", protect, deleteExpense);
router.get("/:groupId", protect, getGroupExpenses);
router.get("/:groupId/balances", protect, getGroupBalances);
router.post("/:groupId/settle", protect, settleUp);

module.exports = router;
