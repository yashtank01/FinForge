const express = require('express');
const Feedback = require('../models/Feedback');
const User = require('../models/User');
const { requireAuth, requireAdmin } = require('../middleware/auth');

const router = express.Router();

// User submits feedback
router.post('/', requireAuth, async (req, res, next) => {
  try {
    const message = typeof req.body.message === 'string' ? req.body.message.trim() : '';
    if (!message) {
      return res.status(400).json({ message: 'Feedback message is required' });
    }

    const user = await User.findById(req.user.id).select('name');
    const userName = user?.name || (typeof req.body.userName === 'string' && req.body.userName.trim()) || 'User';

    const newFeedback = new Feedback({
      userId: req.user.id,
      userName,
      message,
    });
    await newFeedback.save();
    return res.status(201).json(newFeedback);
  } catch (err) {
    return next(err);
  }
});

// Admin deletes feedback
router.delete('/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const deleted = await Feedback.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ message: 'Feedback not found' });
    }
    return res.json({ message: 'Feedback deleted' });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
