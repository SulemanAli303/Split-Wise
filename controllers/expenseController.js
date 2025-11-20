// File: controllers/expenseController.js
const Expense = require("../models/Expense");
const Group = require("../models/Group");
const User = require("../models/User");
const Activity = require("../models/Activity");
const NotificationService = require("../services/NotificationService");

exports.addExpense = async (req, res, next) => {
  try {
    const { description, amount, paidBy, splits } = req.body;
    const groupId = req.params.groupId;

    const group = await Group.findById(groupId);
    if (!group) return res.status(404).json({ message: "Group not found" });

    const member = group.members.find((m) => m.user.toString() === req.user.id);
    if (!member) return res.status(403).json({ message: "Not a group member" });
    if (member.role !== "admin" && member.role !== "member") {
      return res.status(403).json({ message: "Permission denied" });
    }

    const expense = await Expense.create({
      group: groupId,
      description,
      amount,
      paidBy,
      splits,
    });

    await Activity.create({
      group: groupId,
      type: "expense_added",
      performedBy: req.user.id,
      details: { description, amount },
    });

    await NotificationService.notifyGroup(
      group,
      `${req.user.name} added a new expense.`
    );

    res.status(201).json(expense);
  } catch (err) {
    next(err);
  }
};

exports.updateExpense = async (req, res, next) => {
  try {
    const { description, amount, paidBy, splits } = req.body;
    const expense = await Expense.findByIdAndUpdate(
      req.params.expenseId,
      { description, amount, paidBy, splits },
      { new: true }
    );

    if (!expense) return res.status(404).json({ message: "Expense not found" });

    await Activity.create({
      group: expense.group,
      type: "expense_updated",
      performedBy: req.user.id,
      details: { expenseId: expense._id },
    });

    const group = await Group.findById(expense.group);
    await NotificationService.notifyGroup(
      group,
      `${req.user.name} updated an expense.`
    );

    res.status(200).json(expense);
  } catch (err) {
    next(err);
  }
};

exports.deleteExpense = async (req, res, next) => {
  try {
    const expense = await Expense.findByIdAndDelete(req.params.expenseId);
    if (!expense) return res.status(404).json({ message: "Expense not found" });

    await Activity.create({
      group: expense.group,
      type: "expense_deleted",
      performedBy: req.user.id,
      details: { expenseId: expense._id },
    });

    const group = await Group.findById(expense.group);
    await NotificationService.notifyGroup(
      group,
      `${req.user.name} deleted an expense.`
    );

    res.status(200).json({ message: "Expense deleted" });
  } catch (err) {
    next(err);
  }
};

exports.getGroupExpenses = async (req, res, next) => {
  try {
    const expenses = await Expense.find({ group: req.params.groupId })
      .populate("paidBy")
      .populate("splits.user");
    res.status(200).json(expenses);
  } catch (err) {
    next(err);
  }
};

exports.getGroupBalances = async (req, res, next) => {
  try {
    const expenses = await Expense.find({ group: req.params.groupId });
    const balances = {};

    for (const expense of expenses) {
      const paidBy = expense.paidBy.toString();
      if (!balances[paidBy]) balances[paidBy] = 0;
      balances[paidBy] += expense.amount;

      for (const split of expense.splits) {
        const userId = split.user.toString();
        if (!balances[userId]) balances[userId] = 0;
        balances[userId] -= split.amount;
      }
    }

    const users = await User.find({ _id: { $in: Object.keys(balances) } });
    const response = users.map((user) => ({
      user: user._id,
      name: user.name,
      balance: balances[user._id.toString()] || 0,
    }));

    res.status(200).json(response);
  } catch (err) {
    next(err);
  }
};

exports.settleUp = async (req, res, next) => {
  try {
    const { fromUserId, toUserId, amount } = req.body;
    if (!fromUserId || !toUserId || !amount)
      return res.status(400).json({ message: "Missing required fields" });

    const expense = await Expense.create({
      group: req.params.groupId,
      description: "Settlement",
      amount,
      paidBy: fromUserId,
      splits: [
        {
          user: toUserId,
          amount,
        },
      ],
    });

    await Activity.create({
      group: req.params.groupId,
      type: "settlement",
      performedBy: req.user.id,
      details: { fromUserId, toUserId, amount },
    });

    const group = await Group.findById(req.params.groupId);
    await NotificationService.notifyGroup(
      group,
      `${req.user.name} settled up with another member.`
    );

    res.status(201).json(expense);
  } catch (err) {
    next(err);
  }
};

exports.getSimplifiedDebts = async (req, res, next) => {
  try {
    const expenses = await Expense.find({ group: req.params.groupId });
    const balances = {};

    for (const expense of expenses) {
      const paidBy = expense.paidBy.toString();
      if (!balances[paidBy]) balances[paidBy] = 0;
      balances[paidBy] += expense.amount;

      for (const split of expense.splits) {
        const userId = split.user.toString();
        if (!balances[userId]) balances[userId] = 0;
        balances[userId] -= split.amount;
      }
    }

    const creditors = [];
    const debtors = [];

    for (const [userId, balance] of Object.entries(balances)) {
      if (balance > 0) creditors.push({ userId, balance });
      else if (balance < 0) debtors.push({ userId, balance: -balance });
    }

    const settlements = [];

    let i = 0,
      j = 0;
    while (i < debtors.length && j < creditors.length) {
      const debtor = debtors[i];
      const creditor = creditors[j];

      const minAmount = Math.min(debtor.balance, creditor.balance);
      settlements.push({
        from: debtor.userId,
        to: creditor.userId,
        amount: minAmount,
      });

      debtor.balance -= minAmount;
      creditor.balance -= minAmount;

      if (debtor.balance === 0) i++;
      if (creditor.balance === 0) j++;
    }

    res.status(200).json(settlements);
  } catch (err) {
    next(err);
  }
};

// Add: user search and invite
exports.searchUsers = async (req, res, next) => {
  try {
    const { query } = req.query;
    if (!query)
      return res.status(400).json({ message: "Missing search query" });

    const users = await User.find({
      $or: [
        { email: { $regex: query, $options: "i" } },
        { phone: { $regex: query, $options: "i" } },
        { name: { $regex: query, $options: "i" } },
      ],
    }).limit(10);

    res.status(200).json(users);
  } catch (err) {
    next(err);
  }
};

exports.inviteUserToGroup = async (req, res, next) => {
  try {
    const { emailOrPhone } = req.body;
    const groupId = req.params.groupId;

    const group = await Group.findById(groupId);
    if (!group) return res.status(404).json({ message: "Group not found" });

    const user = await User.findOne({
      $or: [{ email: emailOrPhone }, { phone: emailOrPhone }],
    });

    if (!user) return res.status(404).json({ message: "User not found" });

    const alreadyMember = group.members.find(
      (m) => m.user.toString() === user._id.toString()
    );
    if (alreadyMember)
      return res.status(400).json({ message: "User already in group" });

    group.members.push({ user: user._id, role: "member" });
    await group.save();

    await NotificationService.notifyUser(
      user,
      `You were added to group: ${group.name}`
    );

    res.status(200).json({ message: "User invited successfully" });
  } catch (err) {
    next(err);
  }
};
