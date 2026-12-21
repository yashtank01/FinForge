const express = require('express');
const Habit = require('../models/Habit');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

const ALLOWED_FREQUENCIES = new Set(['Daily', 'Weekly', 'Monthly']);

function isSameCalendarDay(a, b) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function serializeHabit(habit) {
  const obj = habit.toObject();
  const completedToday = Boolean(
    obj.lastCompleted && isSameCalendarDay(new Date(obj.lastCompleted), new Date())
  );
  return {
    ...obj,
    bestStreak: Math.max(obj.bestStreak || 0, obj.streak || 0),
    completedToday,
  };
}

router.use(requireAuth);

// Get habits for the authenticated user
router.get('/', async (req, res, next) => {
  try {
    const habits = await Habit.find({ userId: req.user.id });
    return res.json(habits.map(serializeHabit));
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
    const habits = await Habit.find({ userId: req.user.id });
    return res.json(habits.map(serializeHabit));
  } catch (err) {
    return next(err);
  }
});

// Add a new habit
router.post('/', async (req, res, next) => {
  try {
    const title = typeof req.body.title === 'string' ? req.body.title.trim() : '';
    const frequency = ALLOWED_FREQUENCIES.has(req.body.frequency) ? req.body.frequency : 'Daily';

    if (!title) {
      return res.status(400).json({ message: 'Habit title is required' });
    }

    const newHabit = new Habit({
      userId: req.user.id,
      title,
      frequency,
    });

    await newHabit.save();
    return res.status(201).json(serializeHabit(newHabit));
  } catch (err) {
    return next(err);
  }
});

// Update habit title or frequency
router.put('/:id', async (req, res, next) => {
  try {
    const habit = await Habit.findById(req.params.id);
    if (!habit) {
      return res.status(404).json({ message: 'Habit not found' });
    }
    if (habit.userId.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Forbidden' });
    }

    const title = typeof req.body.title === 'string' ? req.body.title.trim() : habit.title;
    if (!title) {
      return res.status(400).json({ message: 'Habit title is required' });
    }
    if (req.body.frequency && !ALLOWED_FREQUENCIES.has(req.body.frequency)) {
      return res.status(400).json({ message: 'Invalid frequency' });
    }

    habit.title = title;
    if (req.body.frequency) habit.frequency = req.body.frequency;
    await habit.save();
    return res.json(serializeHabit(habit));
  } catch (err) {
    return next(err);
  }
});

// Mark habit as completed for the day
router.put('/:id/complete', async (req, res, next) => {
  try {
    const habit = await Habit.findById(req.params.id);
    if (!habit) {
      return res.status(404).json({ message: 'Habit not found' });
    }
    if (habit.userId.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Forbidden' });
    }

    const now = new Date();
    const lastComplete = habit.lastCompleted ? new Date(habit.lastCompleted) : null;

    if (lastComplete && isSameCalendarDay(now, lastComplete)) {
      return res.status(400).json({ message: 'Habit already completed today!' });
    }

    if (habit.frequency === 'Daily' && lastComplete) {
      const yesterday = new Date(now);
      yesterday.setDate(now.getDate() - 1);
      habit.streak = isSameCalendarDay(yesterday, lastComplete) ? habit.streak + 1 : 1;
    } else {
      habit.streak += 1;
    }

    habit.bestStreak = Math.max(habit.bestStreak || 0, habit.streak);
    habit.completedToday = true;
    habit.lastCompleted = now;
    await habit.save();
    return res.json(serializeHabit(habit));
  } catch (err) {
    return next(err);
  }
});

// Delete a habit
router.delete('/:id', async (req, res, next) => {
  try {
    const habit = await Habit.findById(req.params.id);
    if (!habit) {
      return res.status(404).json({ message: 'Habit not found' });
    }
    if (habit.userId.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Forbidden' });
    }

    await habit.deleteOne();
    return res.json({ message: 'Habit deleted' });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
