const mongoose = require('mongoose');
const Transaction = require('../models/Transaction');
const Habit = require('../models/Habit');
const Goal = require('../models/Goal');
const Budget = require('../models/Budget');
const { calculateFinancialHealth } = require('../utils/healthScore');

const MONTH_REGEX = /^\d{4}-\d{2}$/;

function getCurrentMonthKey() {
  const now = new Date();
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
}

function getMonthDateRange(monthKey) {
  const [year, month] = monthKey.split('-').map(Number);
  const start = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0, 0));
  const end = new Date(Date.UTC(year, month, 1, 0, 0, 0, 0));
  return { start, end };
}

/**
 * Fetches a user's complete financial snapshot, monthly budget enrichment, and Health Score.
 */
async function getUserFinancialSnapshot(userId) {
  const month = getCurrentMonthKey();
  const { start, end } = getMonthDateRange(month);
  const userObjectId = new mongoose.Types.ObjectId(userId);

  const [transactions, habits, goals, budgets, monthlyExpenses] = await Promise.all([
    Transaction.find({ userId }),
    Habit.find({ userId }),
    Goal.find({ userId }),
    Budget.find({ userId, month }),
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

  const health = calculateFinancialHealth({
    transactions,
    habits,
    goals,
    budgets: enrichedBudgets,
  });

  const categoryTotals = transactions
    .filter((t) => t.type === 'expense')
    .reduce((acc, t) => {
      const cat = t.category || 'General';
      acc[cat] = (acc[cat] || 0) + t.amount;
      return acc;
    }, {});

  const topCategories = Object.entries(categoryTotals)
    .map(([category, amount]) => ({ category, amount }))
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 5);

  return {
    month,
    ...health,
    enrichedBudgets,
    budgetAlerts: enrichedBudgets.filter((b) => b.percentUsed >= 80),
    topCategories,
    goalsSummary: goals.map((g) => ({
      title: g.title,
      targetAmount: g.targetAmount,
      currentAmount: g.currentAmount,
      deadline: g.deadline,
    })),
    habitsCount: habits.length,
  };
}

module.exports = {
  MONTH_REGEX,
  getCurrentMonthKey,
  getMonthDateRange,
  getUserFinancialSnapshot,
};
