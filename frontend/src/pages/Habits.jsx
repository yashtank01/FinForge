import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  PlusCircle,
  CheckCircle,
  Flame,
  CalendarClock,
  Trash2,
  Pencil,
  Trophy,
  X,
  AlertCircle,
} from 'lucide-react';
import { apiRequest, readSessionJson } from '../lib/api';

function isSameCalendarDay(a, b) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function getWeekStart(date) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = d.getDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diffToMonday);
  return d;
}

function isCompletedForFrequency(habit) {
  if (!habit.lastCompleted) return false;
  const last = new Date(habit.lastCompleted);
  if (Number.isNaN(last.getTime())) return false;
  const now = new Date();
  const frequency = habit.frequency || 'Daily';

  if (frequency === 'Weekly') {
    return isSameCalendarDay(getWeekStart(last), getWeekStart(now));
  }
  if (frequency === 'Monthly') {
    return last.getFullYear() === now.getFullYear() && last.getMonth() === now.getMonth();
  }
  return isSameCalendarDay(last, now);
}

function getCompletedLabel(frequency = 'Daily') {
  if (frequency === 'Weekly') return 'Completed This Week!';
  if (frequency === 'Monthly') return 'Completed This Month!';
  return 'Completed Today!';
}

export default function Habits() {
  const navigate = useNavigate();
  const [habits, setHabits] = useState(() => readSessionJson('cached_habits', []));
  const [title, setTitle] = useState('');
  const [frequency, setFrequency] = useState('Daily');
  const [editingHabitId, setEditingHabitId] = useState(null);
  const [error, setError] = useState('');

  const loadHabits = useCallback(async () => {
    try {
      const data = await apiRequest('/api/habits');
      setHabits(data);
      sessionStorage.setItem('cached_habits', JSON.stringify(data));
      setError('');
    } catch (err) {
      if (err.status === 401) {
        navigate('/auth', { replace: true });
        return;
      }
      setError(err.message);
    }
  }, [navigate]);

  useEffect(() => {
    let isMounted = true;

    apiRequest('/api/habits')
      .then((data) => {
        if (!isMounted) return;
        setHabits(data);
        sessionStorage.setItem('cached_habits', JSON.stringify(data));
      })
      .catch((err) => {
        if (!isMounted) return;
        if (err.status === 401) {
          navigate('/auth', { replace: true });
          return;
        }
        setError(err.message);
      });

    return () => {
      isMounted = false;
    };
  }, [navigate]);

  const resetForm = () => {
    setTitle('');
    setFrequency('Daily');
    setEditingHabitId(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      if (editingHabitId) {
        await apiRequest(`/api/habits/${editingHabitId}`, {
          method: 'PUT',
          body: { title, frequency },
        });
      } else {
        await apiRequest('/api/habits', {
          method: 'POST',
          body: { title, frequency },
        });
      }
      resetForm();
      await loadHabits();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleStartEdit = (habit) => {
    setEditingHabitId(habit._id);
    setTitle(habit.title);
    setFrequency(habit.frequency || 'Daily');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleComplete = async (habitId) => {
    setError('');
    try {
      await apiRequest(`/api/habits/${habitId}/complete`, { method: 'PUT' });
      await loadHabits();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDelete = async (habitId) => {
    if (!window.confirm('Delete this habit?')) return;
    setError('');
    try {
      await apiRequest(`/api/habits/${habitId}`, { method: 'DELETE' });
      if (editingHabitId === habitId) resetForm();
      await loadHabits();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6 sm:space-y-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-800">Financial Habits</h1>
        <p className="text-slate-500 mt-1 text-sm sm:text-base">
          Build discipline for saving and logging expenses.
        </p>
      </div>

      {error && (
        <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-xl text-sm">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">
            {editingHabitId ? 'Edit Habit' : 'New Habit'}
          </h2>
          {editingHabitId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800 flex items-center gap-1"
            >
              <X size={14} /> Cancel Edit
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col md:flex-row gap-4 items-end">
          <div className="flex-1 w-full">
            <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">
              Habit Title
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl py-3 px-4 focus:ring-1 focus:ring-emerald-500 outline-none"
              placeholder="e.g. Save ₹100..."
            />
          </div>
          <div className="w-full md:w-48">
            <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">
              Frequency
            </label>
            <select
              value={frequency}
              onChange={(e) => setFrequency(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl py-3 px-4 focus:ring-1 focus:ring-emerald-500 outline-none cursor-pointer"
            >
              <option value="Daily">Daily</option>
              <option value="Weekly">Weekly</option>
              <option value="Monthly">Monthly</option>
            </select>
          </div>
          <button
            type="submit"
            className="w-full md:w-auto bg-emerald-500 hover:bg-emerald-600 text-white font-semibold py-3 px-6 rounded-xl flex items-center justify-center gap-2 transition-colors"
          >
            <PlusCircle size={20} /> {editingHabitId ? 'Update Habit' : 'Create Habit'}
          </button>
        </form>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {habits.length === 0 && (
          <p className="text-slate-500 col-span-full">
            No habits created yet. Start building discipline today!
          </p>
        )}
        {habits.map((habit, idx) => {
          const frequency = habit.frequency || 'Daily';
          const isCompletedPeriod = isCompletedForFrequency(habit);
          const bestStreak = Math.max(habit.bestStreak || 0, habit.streak || 0);

          return (
            <div
              key={habit._id}
              style={{ animationDelay: `${Math.min(idx, 6) * 55}ms` }}
              className="animate-card-enter card-hover bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between"
            >
              <div>
                <div className="flex flex-wrap justify-between items-start gap-2 mb-4">
                  <div className="bg-blue-100 text-blue-600 p-3 rounded-xl">
                    <Activity size={24} />
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1 bg-orange-100 text-orange-600 px-3 py-1 rounded-full text-sm font-bold">
                      <Flame size={16} /> {habit.streak || 0} Streak
                    </div>
                    <button
                      type="button"
                      onClick={() => handleStartEdit(habit)}
                      aria-label={`Edit ${habit.title}`}
                      className="p-1 text-slate-400 hover:text-blue-600 transition-colors"
                    >
                      <Pencil size={16} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(habit._id)}
                      aria-label={`Delete ${habit.title}`}
                      className="p-1 text-slate-400 hover:text-red-500 transition-colors"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
                <h3 className="text-xl font-bold text-slate-800 mb-1">{habit.title}</h3>
                <div className="flex items-center justify-between text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                  <span className="flex items-center gap-1">
                    <CalendarClock size={14} /> {frequency}
                  </span>
                  <span className="flex items-center gap-1 text-amber-600">
                    <Trophy size={13} /> Best: {bestStreak}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleComplete(habit._id)}
                disabled={isCompletedPeriod}
                className={`mt-6 w-full font-semibold py-2.5 rounded-xl flex justify-center items-center gap-2 transition-all duration-300 ${
                  isCompletedPeriod
                    ? 'bg-emerald-500 text-white cursor-not-allowed shadow-md shadow-emerald-500/30'
                    : 'bg-slate-100 hover:bg-emerald-50 text-slate-600 hover:text-emerald-600 border border-slate-200'
                }`}
              >
                <CheckCircle size={18} />{' '}
                {isCompletedPeriod ? getCompletedLabel(frequency) : 'Mark Complete'}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
