const express = require('express');
const Transaction = require('../models/Transaction');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

const ALLOWED_TYPES = new Set(['income', 'expense', 'investment']);

router.use(requireAuth);

// Get all transactions for the authenticated user
router.get('/', async (req, res, next) => {
  try {
    const transactions = await Transaction.find({ userId: req.user.id }).sort({ date: -1 });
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
    const title = typeof req.body.title === 'string' ? req.body.title.trim() : '';
    const amount = Number(req.body.amount);
    const type = typeof req.body.type === 'string' ? req.body.type.trim().toLowerCase() : '';
    const category = typeof req.body.category === 'string' ? req.body.category.trim() : 'General';
    const parsedDate = req.body.date ? new Date(req.body.date) : new Date();

    if (!title) {
      return res.status(400).json({ message: 'Transaction title is required' });
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({ message: 'Amount must be a positive number' });
    }
    if (!ALLOWED_TYPES.has(type)) {
      return res.status(400).json({ message: 'Invalid transaction type' });
    }
    if (Number.isNaN(parsedDate.getTime())) {
      return res.status(400).json({ message: 'Invalid transaction date' });
    }

    const newTransaction = new Transaction({
      userId: req.user.id,
      title,
      amount,
      type,
      category: category || 'General',
      date: parsedDate,
    });

    await newTransaction.save();
    return res.status(201).json(newTransaction);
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
