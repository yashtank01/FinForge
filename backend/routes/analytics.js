const express = require('express');
const mongoose = require('mongoose');
const Transaction = require('../models/Transaction');
const Habit = require('../models/Habit');
const Goal = require('../models/Goal');
const Budget = require('../models/Budget');
const { requireAuth } = require('../middleware/auth');
const { calculateFinancialHealth } = require('../utils/healthScore');

const router = express.Router();

router.use(requireAuth);

// Returns composite Financial Health Score, metrics, budget alerts, and insights
router.get('/summary', async (req, res, next) => {
  try {
    const now = new Date();
    const year = now.getUTCFullYear();
    const monthIndex = now.getUTCMonth();
    const month = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
    const start = new Date(Date.UTC(year, monthIndex, 1, 0, 0, 0, 0));
    const end = new Date(Date.UTC(year, monthIndex + 1, 1, 0, 0, 0, 0));
    const userObjectId = new mongoose.Types.ObjectId(req.user.id);

    const [transactions, habits, goals, budgets, monthlyExpenses] = await Promise.all([
      Transaction.find({ userId: req.user.id }),
      Habit.find({ userId: req.user.id }),
      Goal.find({ userId: req.user.id }),
      Budget.find({ userId: req.user.id, month }),
      Transaction.aggregate([
        {
          $match: {
            userId: userObjectId,
            type: 'expense',
            date: { $gte: start, $lt: end },
          },
        },
        { $group: { _id: '$category', spent: { $sum: '$amount' } } },
      ]),
    ]);

    const spentMap = monthlyExpenses.reduce((acc, row) => {
      acc[row._id] = row.spent;
      return acc;
    }, {});

    const totalMonthlySpent = monthlyExpenses.reduce((sum, row) => sum + row.spent, 0);

    const enrichedBudgets = budgets.map((b) => {
      const spent = b.category === 'Monthly' ? totalMonthlySpent : spentMap[b.category] || 0;
      const percentUsed = b.limit > 0 ? Number(((spent / b.limit) * 100).toFixed(1)) : 0;
      return {
        _id: b._id,
        category: b.category === 'Monthly' ? 'Monthly Budget' : b.category,
        limit: b.limit,
        spent,
        percentUsed,
        status: percentUsed >= 100 ? 'exceeded' : percentUsed >= 80 ? 'warning' : 'on-track',
      };
    });

    const summary = calculateFinancialHealth({
      transactions,
      habits,
      goals,
      budgets: enrichedBudgets,
    });

    const budgetAlerts = enrichedBudgets.filter((b) => b.percentUsed >= 80);

    return res.json({
      month,
      ...summary,
      budgetAlerts,
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
