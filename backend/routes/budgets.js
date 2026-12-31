const express = require('express');
const mongoose = require('mongoose');
const Budget = require('../models/Budget');
const Transaction = require('../models/Transaction');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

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

router.use(requireAuth);

// Get monthly budget(s) enriched with real-time spent totals from MongoDB aggregation
router.get('/', async (req, res, next) => {
  try {
    const month =
      typeof req.query.month === 'string' && MONTH_REGEX.test(req.query.month)
        ? req.query.month
        : getCurrentMonthKey();

    const { start, end } = getMonthDateRange(month);
    const userObjectId = new mongoose.Types.ObjectId(req.user.id);

    const [budgets, expenseTotalsByCategory, expenseTotalsByTitle] = await Promise.all([
      Budget.find({ userId: req.user.id, month }).sort({ createdAt: -1 }),
      Transaction.aggregate([
        {
          $match: {
            userId: userObjectId,
            type: 'expense',
            date: { $gte: start, $lt: end },
          },
        },
        {
          $group: {
            _id: '$category',
            spent: { $sum: '$amount' },
          },
        },
      ]),
      Transaction.aggregate([
        {
          $match: {
            userId: userObjectId,
            type: 'expense',
            date: { $gte: start, $lt: end },
          },
        },
        {
          $group: {
            _id: '$title',
            spent: { $sum: '$amount' },
            count: { $sum: 1 },
          },
        },
        { $sort: { spent: -1 } },
        { $limit: 10 },
      ]),
    ]);

    const spentByCategory = expenseTotalsByCategory.reduce((acc, row) => {
      acc[row._id] = row.spent;
      return acc;
    }, {});

    const totalMonthlySpent = expenseTotalsByCategory.reduce((sum, row) => sum + row.spent, 0);

    const enriched = budgets.map((b) => {
      const spent =
        b.category === 'Monthly' ? totalMonthlySpent : spentByCategory[b.category] || 0;
      const percentUsed = b.limit > 0 ? Number(((spent / b.limit) * 100).toFixed(1)) : 0;
      let status = 'on-track';
      if (percentUsed >= 100) status = 'exceeded';
      else if (percentUsed >= 80) status = 'warning';

      return {
        _id: b._id,
        category: b.category,
        limit: b.limit,
        month: b.month,
        spent,
        remaining: b.limit - spent,
        percentUsed,
        status,
      };
    });

    const expenseBreakdown = expenseTotalsByTitle.map((row) => ({
      title: row._id,
      spent: row.spent,
      count: row.count,
    }));

    return res.json({
      month,
      totalSpent: totalMonthlySpent,
      budgets: enriched,
      expenseBreakdown,
    });
  } catch (err) {
    return next(err);
  }
});

// Create or update the monthly budget
router.post('/', async (req, res, next) => {
  try {
    const category =
      typeof req.body.category === 'string' && req.body.category.trim()
        ? req.body.category.trim()
        : 'Monthly';
    const limit = Number(req.body.limit);
    const month =
      typeof req.body.month === 'string' && MONTH_REGEX.test(req.body.month)
        ? req.body.month
        : getCurrentMonthKey();

    if (!Number.isFinite(limit) || limit <= 0) {
      return res.status(400).json({ message: 'Budget limit must be a positive number' });
    }

    const budget = await Budget.findOneAndUpdate(
      { userId: req.user.id, category, month },
      { $set: { limit } },
      { returnDocument: 'after', upsert: true, runValidators: true }
    );

    return res.status(201).json(budget);
  } catch (err) {
    return next(err);
  }
});

// Update an existing budget limit by ID
router.put('/:id', async (req, res, next) => {
  try {
    const limit = Number(req.body.limit);
    if (!Number.isFinite(limit) || limit <= 0) {
      return res.status(400).json({ message: 'Budget limit must be a positive number' });
    }

    const budget = await Budget.findById(req.params.id);
    if (!budget) {
      return res.status(404).json({ message: 'Budget not found' });
    }
    if (budget.userId.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Forbidden' });
    }

    budget.limit = limit;
    await budget.save();
    return res.json(budget);
  } catch (err) {
    return next(err);
  }
});

// Delete a budget
router.delete('/:id', async (req, res, next) => {
  try {
    const budget = await Budget.findById(req.params.id);
    if (!budget) {
      return res.status(404).json({ message: 'Budget not found' });
    }
    if (budget.userId.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Forbidden' });
    }

    await budget.deleteOne();
    return res.json({ message: 'Budget deleted' });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
