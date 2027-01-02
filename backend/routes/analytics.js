const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { getUserFinancialSnapshot } = require('../services/financialSnapshot');

const router = express.Router();

router.use(requireAuth);

// Returns composite Financial Health Score, metrics, budget alerts, and insights
router.get('/summary', async (req, res, next) => {
  try {
    const snapshot = await getUserFinancialSnapshot(req.user.id);
    return res.json({
      month: snapshot.month,
      hasData: snapshot.hasData,
      score: snapshot.score,
      grade: snapshot.grade,
      metrics: snapshot.metrics,
      breakdown: snapshot.breakdown,
      insights: snapshot.insights,
      budgetAlerts: snapshot.budgetAlerts,
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
