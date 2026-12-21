const express = require('express');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Transaction = require('../models/Transaction');
const Habit = require('../models/Habit');
const Goal = require('../models/Goal');
const Budget = require('../models/Budget');
const Feedback = require('../models/Feedback');
const { requireAuth, requireAdmin } = require('../middleware/auth');

const router = express.Router();

router.post('/login', (req, res) => {
  const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body.password === 'string' ? req.body.password : '';

  const adminEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD || '';

  if (!adminEmail || !adminPassword) {
    return res.status(503).json({ message: 'Admin credentials are not configured on the server' });
  }

  if (email === adminEmail && password === adminPassword) {
    const token = jwt.sign(
      { id: 'admin', role: 'admin', email: adminEmail },
      process.env.JWT_SECRET,
      { expiresIn: '12h' }
    );
    return res.json({ token });
  }

  return res.status(401).json({ message: 'Invalid Admin Credentials' });
});

router.get('/stats', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const [totalUsers, totalTransactions, totalHabits, totalGoals, recentUsers, feedbacks] =
      await Promise.all([
        User.countDocuments(),
        Transaction.countDocuments(),
        Habit.countDocuments(),
        Goal.countDocuments(),
        User.find().select('-password').sort({ createdAt: -1 }),
        Feedback.find().sort({ date: -1 }),
      ]);

    return res.json({
      totalUsers,
      totalTransactions,
      totalHabits,
      totalGoals,
      recentUsers,
      feedbacks,
    });
  } catch (err) {
    return next(err);
  }
});

router.delete('/users/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const userId = req.params.id;
    const deletedUser = await User.findByIdAndDelete(userId);
    if (!deletedUser) {
      return res.status(404).json({ message: 'User not found' });
    }

    await Promise.all([
      Transaction.deleteMany({ userId }),
      Habit.deleteMany({ userId }),
      Goal.deleteMany({ userId }),
      Budget.deleteMany({ userId }),
      Feedback.deleteMany({ userId }),
    ]);

    return res.json({ message: 'User and all associated data completely deleted' });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
