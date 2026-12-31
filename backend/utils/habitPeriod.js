function isSameCalendarDay(a, b) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function getWeekStart(date) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = d.getDay(); // 0 = Sun, 1 = Mon ... 6 = Sat
  const diffToMonday = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diffToMonday);
  return d;
}

function isSameCalendarWeek(a, b) {
  return isSameCalendarDay(getWeekStart(a), getWeekStart(b));
}

function isSameCalendarMonth(a, b) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth();
}

/**
 * Returns true if `lastCompleted` falls inside the current Daily/Weekly/Monthly period.
 */
function isCompletedInPeriod(lastCompleted, frequency = 'Daily', now = new Date()) {
  if (!lastCompleted) return false;
  const last = new Date(lastCompleted);
  if (Number.isNaN(last.getTime())) return false;

  if (frequency === 'Weekly') return isSameCalendarWeek(last, now);
  if (frequency === 'Monthly') return isSameCalendarMonth(last, now);
  return isSameCalendarDay(last, now);
}

/**
 * Returns true if `lastCompleted` falls in the immediately preceding period (for streak continuity).
 */
function isPreviousPeriod(lastCompleted, frequency = 'Daily', now = new Date()) {
  if (!lastCompleted) return false;
  const last = new Date(lastCompleted);
  if (Number.isNaN(last.getTime())) return false;

  if (frequency === 'Weekly') {
    const prevWeek = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 7);
    return isSameCalendarWeek(last, prevWeek);
  }
  if (frequency === 'Monthly') {
    const prevMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    return isSameCalendarMonth(last, prevMonth);
  }

  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  return isSameCalendarDay(last, yesterday);
}

function getAlreadyCompletedMessage(frequency = 'Daily') {
  if (frequency === 'Weekly') return 'Habit already completed this week!';
  if (frequency === 'Monthly') return 'Habit already completed this month!';
  return 'Habit already completed today!';
}

module.exports = {
  isCompletedInPeriod,
  isPreviousPeriod,
  getAlreadyCompletedMessage,
};
