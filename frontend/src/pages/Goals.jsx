import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Target, PlusCircle, Trash2, Calendar, Pencil, X, AlertCircle, Clock } from 'lucide-react';
import { apiRequest, readSessionJson } from '../lib/api';

const QUICK_PRESETS = [500, 1000, 5000];

function getDefaultDeadline() {
  const dt = new Date();
  dt.setDate(dt.getDate() + 90);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
    dt.getDate()
  ).padStart(2, '0')}`;
}

function getDeadlineStatus(goal) {
  const remaining = Math.max(0, Number(goal.targetAmount || 0) - Number(goal.currentAmount || 0));
  if (remaining === 0) {
    return {
      label: 'Goal Reached!',
      pace: '100% funded',
      badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    };
  }

  if (!goal.deadline || !/^\d{4}-\d{2}-\d{2}$/.test(goal.deadline)) {
    return null;
  }

  const [y, m, d] = goal.deadline.split('-').map(Number);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const deadlineDate = new Date(y, m - 1, d);
  const daysLeft = Math.round((deadlineDate.getTime() - today.getTime()) / 86400000);

  if (daysLeft < 0) {
    const overdueDays = Math.abs(daysLeft);
    return {
      label: `Overdue by ${overdueDays} ${overdueDays === 1 ? 'day' : 'days'}`,
      pace: `₹${remaining.toLocaleString()} left`,
      badgeClass: 'bg-red-50 text-red-600 border-red-200',
    };
  }

  if (daysLeft === 0) {
    return {
      label: 'Due Today',
      pace: `₹${remaining.toLocaleString()} remaining`,
      badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
    };
  }

  const paceText =
    daysLeft >= 60
      ? `~₹${Math.ceil(remaining / (daysLeft / 30)).toLocaleString()}/mo needed`
      : `₹${Math.ceil(remaining / daysLeft).toLocaleString()}/day needed`;

  return {
    label: `${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} left`,
    pace: paceText,
    badgeClass: daysLeft <= 7 ? 'bg-amber-50 text-amber-700 border-amber-200' : 'bg-blue-50 text-blue-700 border-blue-200',
  };
}

export default function Goals() {
  const navigate = useNavigate();
  const [goals, setGoals] = useState(() => readSessionJson('cached_goals', []));
  const [form, setForm] = useState(() => ({
    title: '',
    targetAmount: '',
    deadline: getDefaultDeadline(),
  }));
  const [editingGoalId, setEditingGoalId] = useState(null);
  const [customAmounts, setCustomAmounts] = useState({});
  const [cardErrors, setCardErrors] = useState({});
  const [error, setError] = useState('');

  const loadGoals = useCallback(async () => {
    try {
      const data = await apiRequest('/api/goals');
      setGoals(data);
      sessionStorage.setItem('cached_goals', JSON.stringify(data));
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

    apiRequest('/api/goals')
      .then((data) => {
        if (!isMounted) return;
        setGoals(data);
        sessionStorage.setItem('cached_goals', JSON.stringify(data));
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
    setForm({ title: '', targetAmount: '', deadline: getDefaultDeadline() });
    setEditingGoalId(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const payload = { ...form, targetAmount: Number(form.targetAmount) };
      if (editingGoalId) {
        await apiRequest(`/api/goals/${editingGoalId}`, {
          method: 'PUT',
          body: payload,
        });
      } else {
        await apiRequest('/api/goals', {
          method: 'POST',
          body: payload,
        });
      }
      resetForm();
      await loadGoals();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleStartEdit = (goal) => {
    setEditingGoalId(goal._id);
    setForm({
      title: goal.title,
      targetAmount: String(goal.targetAmount),
      deadline: goal.deadline || getDefaultDeadline(),
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAdjustFunds = async (goal, delta) => {
    const parsed = Number(delta);
    if (!Number.isFinite(parsed) || parsed === 0) {
      setCardErrors((prev) => ({
        ...prev,
        [goal._id]: 'Enter a positive amount to add or withdraw.',
      }));
      return;
    }

    if (parsed < 0) {
      if (goal.currentAmount <= 0) {
        setCardErrors((prev) => ({
          ...prev,
          [goal._id]: 'No saved balance to withdraw.',
        }));
        return;
      }
      if (Math.abs(parsed) > goal.currentAmount) {
        setCardErrors((prev) => ({
          ...prev,
          [goal._id]: `Only ₹${goal.currentAmount.toLocaleString()} saved — cannot withdraw ₹${Math.abs(parsed).toLocaleString()}.`,
        }));
        return;
      }
    }

    setError('');
    setCardErrors((prev) => ({ ...prev, [goal._id]: '' }));
    try {
      await apiRequest(`/api/goals/${goal._id}/add`, {
        method: 'PUT',
        body: { amount: parsed },
      });
      setCustomAmounts((prev) => ({ ...prev, [goal._id]: '' }));
      await loadGoals();
    } catch (err) {
      setCardErrors((prev) => ({ ...prev, [goal._id]: err.message }));
    }
  };

  const handleCustomAdjust = (goal, sign) => {
    const parsed = Number(customAmounts[goal._id]);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setCardErrors((prev) => ({
        ...prev,
        [goal._id]: 'Enter a positive amount first, then click Add or Withdraw.',
      }));
      return;
    }
    handleAdjustFunds(goal, sign * parsed);
  };

  const handleDelete = async (goalId) => {
    if (!window.confirm('Delete this goal?')) return;
    setError('');
    try {
      await apiRequest(`/api/goals/${goalId}`, { method: 'DELETE' });
      if (editingGoalId === goalId) resetForm();
      await loadGoals();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6 sm:space-y-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-800">Savings Goals</h1>
        <p className="text-slate-500 mt-1 text-sm sm:text-base">
          Set financial targets, track live deadline countdowns, and monitor daily savings pace.
        </p>
      </div>

      {error && (
        <div className="animate-banner-in flex items-center gap-2 bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-xl text-sm">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">
            {editingGoalId ? 'Edit Goal' : 'Create Goal'}
          </h2>
          {editingGoalId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800 flex items-center gap-1"
            >
              <X size={14} /> Cancel Edit
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 items-end">
          <div>
            <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">
              Goal Name
            </label>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-4 outline-none focus:ring-1 focus:ring-emerald-500"
              placeholder="e.g. New Laptop"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">
              Target (₹)
            </label>
            <input
              type="number"
              min="1"
              step="any"
              required
              value={form.targetAmount}
              onChange={(e) => setForm({ ...form, targetAmount: e.target.value })}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-4 outline-none focus:ring-1 focus:ring-emerald-500"
              placeholder="50000"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">
              Deadline
            </label>
            <input
              type="date"
              required
              value={form.deadline}
              onChange={(e) => setForm({ ...form, deadline: e.target.value })}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-4 outline-none focus:ring-1 focus:ring-emerald-500"
            />
          </div>
          <button
            type="submit"
            className="w-full bg-emerald-500 hover:bg-emerald-600 active:scale-[0.98] text-white font-semibold py-2.5 rounded-xl flex justify-center items-center gap-2 transition-all"
          >
            <PlusCircle size={18} /> {editingGoalId ? 'Update Goal' : 'Add Goal'}
          </button>
        </form>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {goals.length === 0 && <p className="text-slate-500 col-span-full">No goals set yet.</p>}
        {goals.map((goal, idx) => {
          const progress = Math.min((goal.currentAmount / goal.targetAmount) * 100, 100).toFixed(1);
          const customValue = customAmounts[goal._id] || '';
          const deadlineInfo = getDeadlineStatus(goal);

          return (
            <div
              key={goal._id}
              style={{ animationDelay: `${Math.min(idx, 6) * 55}ms` }}
              className="animate-card-enter card-hover bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between"
            >
              <div>
                <div className="flex flex-wrap justify-between items-start gap-3 mb-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="bg-rose-100 text-rose-600 p-2.5 sm:p-3 rounded-xl shrink-0">
                      <Target size={22} />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-lg sm:text-xl font-bold text-slate-800 truncate">{goal.title}</h3>
                      {goal.deadline && (
                        <p className="text-xs text-slate-400 flex items-center gap-1 mt-0.5">
                          <Calendar size={12} /> Target: {goal.deadline}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-emerald-600 bg-emerald-50 px-3 py-1 rounded-lg border border-emerald-100">
                      {progress}%
                    </span>
                    <button
                      type="button"
                      onClick={() => handleStartEdit(goal)}
                      aria-label={`Edit ${goal.title}`}
                      className="p-1.5 text-slate-400 hover:text-blue-600 transition-colors"
                    >
                      <Pencil size={16} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(goal._id)}
                      aria-label={`Delete ${goal.title}`}
                      className="p-1.5 text-slate-400 hover:text-red-500 transition-colors"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>

                {deadlineInfo && (
                  <div className="flex flex-wrap items-center justify-between gap-2 mt-2">
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full border ${deadlineInfo.badgeClass}`}
                    >
                      <Clock size={12} /> {deadlineInfo.label}
                    </span>
                    <span className="text-xs font-medium text-slate-500">{deadlineInfo.pace}</span>
                  </div>
                )}

                <div className="mt-4">
                  <div className="flex justify-between text-sm font-medium mb-2">
                    <span className="text-slate-500">
                      Saved: ₹{goal.currentAmount.toLocaleString()}
                    </span>
                    <span className="text-slate-800">
                      Target: ₹{goal.targetAmount.toLocaleString()}
                    </span>
                  </div>
                  <div className="w-full bg-slate-100 rounded-full h-3 overflow-hidden">
                    <div
                      className="bg-emerald-500 h-3 rounded-full transition-all duration-700 ease-out"
                      style={{ width: `${progress}%` }}
                    ></div>
                  </div>
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-slate-100 space-y-3">
                <div className="flex flex-wrap gap-2">
                  {QUICK_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => handleAdjustFunds(goal, preset)}
                      className="text-xs font-semibold bg-slate-100 hover:bg-emerald-50 active:scale-95 text-slate-600 hover:text-emerald-700 px-2.5 py-1 rounded-lg transition-all"
                    >
                      +₹{preset.toLocaleString()}
                    </button>
                  ))}
                  {goal.currentAmount >= 500 && (
                    <button
                      type="button"
                      onClick={() => handleAdjustFunds(goal, -500)}
                      className="text-xs font-semibold bg-red-50 hover:bg-red-100 active:scale-95 text-red-600 px-2.5 py-1 rounded-lg transition-all"
                    >
                      -₹500
                    </button>
                  )}
                  {goal.currentAmount > 0 && (
                    <button
                      type="button"
                      onClick={() => handleAdjustFunds(goal, -goal.currentAmount)}
                      className="text-xs font-semibold bg-red-50 hover:bg-red-100 active:scale-95 text-red-600 px-2.5 py-1 rounded-lg transition-all"
                    >
                      Withdraw All
                    </button>
                  )}
                </div>

                <div className="flex gap-2">
                  <input
                    type="number"
                    min="1"
                    step="any"
                    placeholder="Amount ₹"
                    value={customValue}
                    onChange={(e) => {
                      setCustomAmounts({ ...customAmounts, [goal._id]: e.target.value });
                      if (cardErrors[goal._id]) {
                        setCardErrors((prev) => ({ ...prev, [goal._id]: '' }));
                      }
                    }}
                    className="flex-1 min-w-0 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm focus:ring-1 focus:ring-emerald-500 outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => handleCustomAdjust(goal, 1)}
                    className="shrink-0 bg-emerald-100 hover:bg-emerald-200 active:scale-95 text-emerald-700 text-sm font-semibold px-4 py-2 rounded-lg transition-all"
                  >
                    Add
                  </button>
                  <button
                    type="button"
                    disabled={goal.currentAmount <= 0}
                    onClick={() => handleCustomAdjust(goal, -1)}
                    className="shrink-0 bg-red-50 hover:bg-red-100 active:scale-95 text-red-600 text-sm font-semibold px-3 py-2 rounded-lg transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    Withdraw
                  </button>
                </div>

                {cardErrors[goal._id] && (
                  <p className="animate-banner-in text-xs font-medium text-red-600">
                    {cardErrors[goal._id]}
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
