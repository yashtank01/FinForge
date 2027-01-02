const express = require('express');
const CoachChat = require('../models/CoachChat');
const { requireAuth } = require('../middleware/auth');
const { getUserFinancialSnapshot } = require('../services/financialSnapshot');
const {
  getConfiguredAiProvider,
  generateBudgetPlan,
  chatWithFinancialCoach,
} = require('../services/aiService');

const router = express.Router();

router.use(requireAuth);

// Recommend monthly spending limit from user's history
router.post('/budget-plan', async (req, res, next) => {
  try {
    const snapshot = await getUserFinancialSnapshot(req.user.id);
    const categoryTotals = snapshot.topCategories.reduce((acc, item) => {
      acc[item.category] = item.amount;
      return acc;
    }, {});

    const plan = await generateBudgetPlan({
      monthlyIncome: snapshot.metrics.income,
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
    return res.json({
      messages: chat?.messages || [],
      provider: getConfiguredAiProvider(),
    });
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

    const [snapshot, existingChat] = await Promise.all([
      getUserFinancialSnapshot(req.user.id),
      CoachChat.findOne({ userId: req.user.id }).lean(),
    ]);

    const financialContext = {
      month: snapshot.month,
      score: snapshot.score,
      grade: snapshot.grade,
      metrics: snapshot.metrics,
      breakdown: snapshot.breakdown,
      topCategories: snapshot.topCategories,
      budgets: snapshot.enrichedBudgets,
      goals: snapshot.goalsSummary,
      habitsCount: snapshot.habitsCount,
    };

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
        score: snapshot.score,
        grade: snapshot.grade,
        savingsRate: snapshot.metrics.savingsRate,
        netWorth: snapshot.metrics.netWorth,
      },
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
