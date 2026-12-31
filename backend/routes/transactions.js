const express = require('express');
const Transaction = require('../models/Transaction');
const { requireAuth } = require('../middleware/auth');
const { inferCategory } = require('../utils/categorize');

const router = express.Router();

const ALLOWED_TYPES = new Set(['income', 'expense', 'investment']);

function validateTransactionPayload(body) {
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const amount = Number(body.amount);
  const type = typeof body.type === 'string' ? body.type.trim().toLowerCase() : '';
  const explicitCategory = typeof body.category === 'string' ? body.category.trim() : '';
  const parsedDate = body.date ? new Date(body.date) : new Date();

  if (!title) return { error: 'Transaction title is required' };
  if (!Number.isFinite(amount) || amount <= 0) {
    return { error: 'Amount must be a positive number' };
  }
  if (!ALLOWED_TYPES.has(type)) return { error: 'Invalid transaction type' };
  if (Number.isNaN(parsedDate.getTime())) return { error: 'Invalid transaction date' };

  return {
    data: {
      title,
      amount,
      type,
      category: explicitCategory || inferCategory(title, type),
      date: parsedDate,
    },
  };
}

router.use(requireAuth);

// Get transactions for the authenticated user (with optional query filters)
router.get('/', async (req, res, next) => {
  try {
    const query = { userId: req.user.id };

    if (typeof req.query.type === 'string' && ALLOWED_TYPES.has(req.query.type)) {
      query.type = req.query.type;
    }
    if (typeof req.query.category === 'string' && req.query.category.trim() && req.query.category !== 'all') {
      query.category = req.query.category.trim();
    }
    if (typeof req.query.month === 'string' && /^\d{4}-\d{2}$/.test(req.query.month)) {
      const [year, month] = req.query.month.split('-').map(Number);
      query.date = {
        $gte: new Date(year, month - 1, 1, 0, 0, 0, 0),
        $lt: new Date(year, month, 1, 0, 0, 0, 0),
      };
    }
    if (typeof req.query.search === 'string' && req.query.search.trim()) {
      const escaped = req.query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      query.$or = [
        { title: { $regex: escaped, $options: 'i' } },
        { category: { $regex: escaped, $options: 'i' } },
      ];
    }

    const transactions = await Transaction.find(query).sort({ date: -1 });
    return res.json(transactions);
  } catch (err) {
    return next(err);
  }
});

// Backward-compatible route with strict ownership check
router.get('/:userId', async (req, res, next) => {
  try {
    if (req.params.userId !== req.user.id) {
      return res.status(403).json({ message: 'Forbidden' });
    }
    const transactions = await Transaction.find({ userId: req.user.id }).sort({ date: -1 });
    return res.json(transactions);
  } catch (err) {
    return next(err);
  }
});

// Add a new transaction
router.post('/', async (req, res, next) => {
  try {
    const { data, error } = validateTransactionPayload(req.body);
    if (error) return res.status(400).json({ message: error });

    const newTransaction = new Transaction({
      userId: req.user.id,
      ...data,
    });

    await newTransaction.save();
    return res.status(201).json(newTransaction);
  } catch (err) {
    return next(err);
  }
});

// Update an existing transaction owned by the authenticated user
router.put('/:id', async (req, res, next) => {
  try {
    const transaction = await Transaction.findById(req.params.id);
    if (!transaction) {
      return res.status(404).json({ message: 'Transaction not found' });
    }
    if (transaction.userId.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Forbidden' });
    }

    const { data, error } = validateTransactionPayload({
      title: req.body.title ?? transaction.title,
      amount: req.body.amount ?? transaction.amount,
      type: req.body.type ?? transaction.type,
      category: req.body.category,
      date: req.body.date ?? transaction.date,
    });
    if (error) return res.status(400).json({ message: error });

    Object.assign(transaction, data);
    await transaction.save();
    return res.json(transaction);
  } catch (err) {
    return next(err);
  }
});

// Delete a transaction owned by the authenticated user
router.delete('/:id', async (req, res, next) => {
  try {
    const transaction = await Transaction.findById(req.params.id);
    if (!transaction) {
      return res.status(404).json({ message: 'Transaction not found' });
    }
    if (transaction.userId.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Forbidden' });
    }

    await transaction.deleteOne();
    return res.json({ message: 'Transaction deleted' });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
