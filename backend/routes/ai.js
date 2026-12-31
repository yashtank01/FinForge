const express = require('express');
const mongoose = require('mongoose');
const Transaction = require('../models/Transaction');
const Habit = require('../models/Habit');
const Goal = require('../models/Goal');
const Budget = require('../models/Budget');
const CoachChat = require('../models/CoachChat');
const { requireAuth } = require('../middleware/auth');
const { calculateFinancialHealth } = require('../utils/healthScore');
const {
  parseNaturalTransaction,
  generateBudgetPlan,
  chatWithFinancialCoach,
} = require('../services/aiService');

const router = express.Router();

router.use(requireAuth);

async function buildUserFinancialContext(userId) {
  const now = new Date();
  const year = now.getUTCFullYear();
  const monthIndex = now.getUTCMonth();
  const month = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
  const start = new Date(Date.UTC(year, monthIndex, 1, 0, 0, 0, 0));
  const end = new Date(Date.UTC(year, monthIndex + 1, 1, 0, 0, 0, 0));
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

  const enrichedBudgets = budgets.map((b) => ({
    category: b.category === 'Monthly' ? 'Monthly Budget' : b.category,
    limit: b.limit,
    spent: b.category === 'Monthly' ? totalMonthlySpent : spentMap[b.category] || 0,
  }));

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
    score: health.score,
    grade: health.grade,
    metrics: health.metrics,
    breakdown: health.breakdown,
    topCategories,
    budgets: enrichedBudgets,
    goals: goals.map((g) => ({
      title: g.title,
      targetAmount: g.targetAmount,
      currentAmount: g.currentAmount,
      deadline: g.deadline,
    })),
    habitsCount: habits.length,
  };
}

// Parse a natural-language expense/income sentence into structured fields
router.post('/parse-transaction', async (req, res, next) => {
  try {
    const text = typeof req.body.text === 'string' ? req.body.text.trim() : '';
    if (!text) {
      return res.status(400).json({ message: 'Please enter a transaction description to parse' });
    }

    const result = await parseNaturalTransaction(text);
    return res.json(result);
  } catch (err) {
    return next(err);
  }
});

// Recommend monthly category budget limits from user's history
router.post('/budget-plan', async (req, res, next) => {
  try {
    const context = await buildUserFinancialContext(req.user.id);
    const categoryTotals = context.topCategories.reduce((acc, item) => {
      acc[item.category] = item.amount;
      return acc;
    }, {});

    const plan = await generateBudgetPlan({
      monthlyIncome: context.metrics.income,
      categoryTotals,
    });

    return res.json(plan);
  } catch (err) {
    return next(err);
  }
});

// Fetch saved AI Coach chat history for the authenticated user
router.get('/history', async (req, res, next) => {
  try {
    const chat = await CoachChat.findOne({ userId: req.user.id }).lean();
    return res.json({ messages: chat?.messages || [] });
  } catch (err) {
    return next(err);
  }
});

// Clear saved AI Coach chat history for the authenticated user
router.delete('/history', async (req, res, next) => {
  try {
    await CoachChat.findOneAndUpdate(
      { userId: req.user.id },
      { $set: { messages: [] } },
      { upsert: true }
    );
    return res.json({ message: 'Chat history cleared' });
  } catch (err) {
    return next(err);
  }
});

// Context-aware AI Financial Coach chat
router.post('/coach', async (req, res, next) => {
  try {
    const message = typeof req.body.message === 'string' ? req.body.message.trim() : '';
    const clientHistory = Array.isArray(req.body.history) ? req.body.history : null;

    if (!message) {
      return res.status(400).json({ message: 'Please enter a question for the AI Coach' });
    }

    const [financialContext, existingChat] = await Promise.all([
      buildUserFinancialContext(req.user.id),
      CoachChat.findOne({ userId: req.user.id }).lean(),
    ]);

    const history = clientHistory || existingChat?.messages || [];
    const result = await chatWithFinancialCoach({
      message,
      history,
      financialContext,
    });

    await CoachChat.findOneAndUpdate(
      { userId: req.user.id },
      {
        $push: {
          messages: {
            $each: [
              { role: 'user', content: message, createdAt: new Date() },
              { role: 'assistant', content: result.reply, createdAt: new Date() },
            ],
            $slice: -50,
          },
        },
      },
      { upsert: true, returnDocument: 'after' }
    );

    return res.json({
      ...result,
      contextUsed: {
        score: financialContext.score,
        grade: financialContext.grade,
        savingsRate: financialContext.metrics.savingsRate,
        netWorth: financialContext.metrics.netWorth,
      },
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
