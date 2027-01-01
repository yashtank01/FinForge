const express = require('express');
const Goal = require('../models/Goal');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

router.use(requireAuth);

// Get goals for the authenticated user
router.get('/', async (req, res, next) => {
  try {
    const goals = await Goal.find({ userId: req.user.id });
    return res.json(goals);
  } catch (err) {
    return next(err);
  }
});

// Backward-compatible route with ownership check
router.get('/:userId', async (req, res, next) => {
  try {
    if (req.params.userId !== req.user.id) {
      return res.status(403).json({ message: 'Forbidden' });
    }
    const goals = await Goal.find({ userId: req.user.id });
    return res.json(goals);
  } catch (err) {
    return next(err);
  }
});

// Add a new goal
router.post('/', async (req, res, next) => {
  try {
    const title = typeof req.body.title === 'string' ? req.body.title.trim() : '';
    const targetAmount = Number(req.body.targetAmount);
    const currentAmount = req.body.currentAmount !== undefined ? Number(req.body.currentAmount) : 0;
    const deadline = typeof req.body.deadline === 'string' ? req.body.deadline.trim() : '';
    const color =
      typeof req.body.color === 'string' && req.body.color.trim() ? req.body.color.trim() : 'emerald';

    if (!title) {
      return res.status(400).json({ message: 'Goal title is required' });
    }
    if (!Number.isFinite(targetAmount) || targetAmount <= 0) {
      return res.status(400).json({ message: 'Target amount must be a positive number' });
    }
    if (!Number.isFinite(currentAmount) || currentAmount < 0) {
      return res.status(400).json({ message: 'Current amount cannot be negative' });
    }
    if (!deadline) {
      return res.status(400).json({ message: 'Goal deadline is required' });
    }

    const newGoal = new Goal({
      userId: req.user.id,
      title,
      targetAmount,
      currentAmount,
      deadline,
      color,
    });

    await newGoal.save();
    return res.status(201).json(newGoal);
  } catch (err) {
    return next(err);
  }
});

// Update goal details
router.put('/:id', async (req, res, next) => {
  try {
    const goal = await Goal.findById(req.params.id);
    if (!goal) {
      return res.status(404).json({ message: 'Goal not found' });
    }
    if (goal.userId.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Forbidden' });
    }

    const title = typeof req.body.title === 'string' ? req.body.title.trim() : goal.title;
    const targetAmount =
      req.body.targetAmount !== undefined ? Number(req.body.targetAmount) : goal.targetAmount;
    const deadline =
      typeof req.body.deadline === 'string' ? req.body.deadline.trim() : goal.deadline;

    if (!title) {
      return res.status(400).json({ message: 'Goal title is required' });
    }
    if (!Number.isFinite(targetAmount) || targetAmount <= 0) {
      return res.status(400).json({ message: 'Target amount must be a positive number' });
    }
    if (!deadline) {
      return res.status(400).json({ message: 'Goal deadline is required' });
    }

    goal.title = title;
    goal.targetAmount = targetAmount;
    goal.deadline = deadline;
    await goal.save();
    return res.json(goal);
  } catch (err) {
    return next(err);
  }
});

// Add or withdraw money from a goal
router.put('/:id/add', async (req, res, next) => {
  try {
    const amount = Number(req.body.amount);
    if (!Number.isFinite(amount) || amount === 0) {
      return res.status(400).json({ message: 'Amount must be a valid non-zero number' });
    }

    const goal = await Goal.findById(req.params.id);
    if (!goal) {
      return res.status(404).json({ message: 'Goal not found' });
    }
    if (goal.userId.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Forbidden' });
    }

    if (amount < 0) {
      if (goal.currentAmount <= 0) {
        return res.status(400).json({ message: 'No saved funds available to withdraw.' });
      }
      if (Math.abs(amount) > goal.currentAmount) {
        return res.status(400).json({
          message: `Cannot withdraw ₹${Math.abs(amount).toLocaleString()} — only ₹${goal.currentAmount.toLocaleString()} saved.`,
        });
      }
    }

    goal.currentAmount = Math.max(0, goal.currentAmount + amount);
    await goal.save();
    return res.json(goal);
  } catch (err) {
    return next(err);
  }
});

// Delete a goal
router.delete('/:id', async (req, res, next) => {
  try {
    const goal = await Goal.findById(req.params.id);
    if (!goal) {
      return res.status(404).json({ message: 'Goal not found' });
    }
    if (goal.userId.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Forbidden' });
    }

    await goal.deleteOne();
    return res.json({ message: 'Goal deleted' });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
