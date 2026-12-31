import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  PiggyBank,
  PlusCircle,
  Trash2,
  Pencil,
  AlertTriangle,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Check,
} from 'lucide-react';
import { apiRequest } from '../lib/api';

const BUDGET_CATEGORIES = [
  'Food',
  'Housing',
  'Transport',
  'Entertainment',
  'Utilities',
  'Shopping',
  'Healthcare',
  'General',
];

function getCurrentMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export default function Budgets() {
  const navigate = useNavigate();
  const [month, setMonth] = useState(getCurrentMonth);
  const [budgets, setBudgets] = useState([]);
  const [category, setCategory] = useState('Food');
  const [limit, setLimit] = useState('');
  const [aiPlan, setAiPlan] = useState(null);
  const [isGeneratingPlan, setIsGeneratingPlan] = useState(false);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  const loadBudgets = useCallback(
    async (targetMonth) => {
      try {
        const data = await apiRequest(`/api/budgets?month=${encodeURIComponent(targetMonth)}`);
        setBudgets(data.budgets || []);
        setError('');
      } catch (err) {
        if (err.status === 401) {
          navigate('/auth', { replace: true });
          return;
        }
        setError(err.message);
      } finally {
        setIsLoading(false);
      }
    },
    [navigate]
  );

  useEffect(() => {
    let isMounted = true;
    apiRequest(`/api/budgets?month=${encodeURIComponent(month)}`)
      .then((data) => {
        if (!isMounted) return;
        setBudgets(data.budgets || []);
        setError('');
      })
      .catch((err) => {
        if (!isMounted) return;
        if (err.status === 401) {
          navigate('/auth', { replace: true });
          return;
        }
        setError(err.message);
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [month, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await apiRequest('/api/budgets', {
        method: 'POST',
        body: { category, limit: Number(limit), month },
      });
      setLimit('');
      await loadBudgets(month);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleEditClick = (budget) => {
    setCategory(budget.category);
    setLimit(String(budget.limit));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this budget?')) return;
    setError('');
    try {
      await apiRequest(`/api/budgets/${id}`, { method: 'DELETE' });
      await loadBudgets(month);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleGenerateAiPlan = async () => {
    setError('');
    setIsGeneratingPlan(true);
    try {
      const data = await apiRequest('/api/ai/budget-plan', { method: 'POST' });
      setAiPlan(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setIsGeneratingPlan(false);
    }
  };

  const handleApplyAiPlan = async () => {
    if (!aiPlan?.recommendations?.length) return;
    setError('');
    try {
      await Promise.all(
        aiPlan.recommendations.map((rec) =>
          apiRequest('/api/budgets', {
            method: 'POST',
            body: { category: rec.category, limit: rec.suggestedLimit, month },
          })
        )
      );
      setAiPlan(null);
      await loadBudgets(month);
    } catch (err) {
      setError(err.message);
    }
  };

  const totalLimit = budgets.reduce((sum, b) => sum + b.limit, 0);
  const totalSpent = budgets.reduce((sum, b) => sum + b.spent, 0);
  const overallPercent = totalLimit > 0 ? Math.min(100, (totalSpent / totalLimit) * 100) : 0;

  return (
    <div className="max-w-6xl mx-auto space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-800">Monthly Budgets</h1>
          <p className="text-slate-500 mt-1">
            Set category spending caps, track live expenses, or generate an AI budget plan.
          </p>
        </div>
        <div className="flex items-end gap-3 flex-wrap">
          <button
            type="button"
            onClick={handleGenerateAiPlan}
            disabled={isGeneratingPlan}
            className="bg-slate-900 hover:bg-slate-800 text-white font-semibold py-2.5 px-4 rounded-xl flex items-center gap-2 text-sm transition-colors disabled:opacity-50"
          >
            <Sparkles size={16} className="text-emerald-400" />
            {isGeneratingPlan ? 'Analyzing...' : 'AI Budget Plan'}
          </button>
          <div>
            <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">
              Billing Month
            </label>
            <input
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="bg-white border border-slate-200 rounded-xl py-2 px-4 text-slate-700 font-medium focus:ring-1 focus:ring-emerald-500 outline-none"
            />
          </div>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-xl text-sm">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      {aiPlan && (
        <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
                <Sparkles size={18} className="text-emerald-600" /> AI Recommended Budgets ({month})
              </h3>
              <p className="text-sm text-slate-600 mt-0.5">{aiPlan.summary}</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleApplyAiPlan}
                className="bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold px-4 py-2 rounded-xl flex items-center gap-1.5 transition-colors"
              >
                <Check size={16} /> Apply All
              </button>
              <button
                type="button"
                onClick={() => setAiPlan(null)}
                className="bg-white border border-slate-200 text-slate-600 text-sm font-semibold px-3 py-2 rounded-xl hover:bg-slate-50"
              >
                Dismiss
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {aiPlan.recommendations.map((rec) => (
              <div key={rec.category} className="bg-white p-4 rounded-xl border border-emerald-100">
                <div className="flex justify-between items-center font-bold text-slate-800">
                  <span>{rec.category}</span>
                  <span className="text-emerald-600">₹{rec.suggestedLimit.toLocaleString()}</span>
                </div>
                <p className="text-xs text-slate-500 mt-1">{rec.reason}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {budgets.length > 0 && (
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex flex-wrap justify-between items-center gap-4 mb-3">
            <div>
              <p className="text-sm font-medium text-slate-500">Monthly Budget Utilization</p>
              <h2 className="text-2xl font-bold text-slate-800">
                ₹{totalSpent.toLocaleString()}{' '}
                <span className="text-base font-medium text-slate-400">
                  / ₹{totalLimit.toLocaleString()}
                </span>
              </h2>
            </div>
            <span
              className={`text-sm font-bold px-3 py-1 rounded-full ${
                totalSpent > totalLimit
                  ? 'bg-red-100 text-red-600'
                  : totalSpent >= totalLimit * 0.8
                    ? 'bg-amber-100 text-amber-700'
                    : 'bg-emerald-100 text-emerald-700'
              }`}
            >
              {totalLimit > 0 ? `${((totalSpent / totalLimit) * 100).toFixed(1)}% Used` : '0% Used'}
            </span>
          </div>
          <div className="w-full bg-slate-100 rounded-full h-3 overflow-hidden">
            <div
              className={`h-3 rounded-full transition-all duration-700 ${
                totalSpent > totalLimit
                  ? 'bg-red-500'
                  : totalSpent >= totalLimit * 0.8
                    ? 'bg-amber-500'
                    : 'bg-emerald-500'
              }`}
              style={{ width: `${overallPercent}%` }}
            />
          </div>
        </div>
      )}

      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
        <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
          <div>
            <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">
              Category
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-4 outline-none focus:ring-1 focus:ring-emerald-500"
            >
              {BUDGET_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">
              Monthly Limit (₹)
            </label>
            <input
              type="number"
              min="1"
              step="any"
              required
              value={limit}
              onChange={(e) => setLimit(e.target.value)}
              placeholder="e.g. 8000 (updates existing category if set)"
              className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-4 outline-none focus:ring-1 focus:ring-emerald-500"
            />
          </div>
          <button
            type="submit"
            className="w-full bg-emerald-500 hover:bg-emerald-600 text-white font-semibold py-2.5 rounded-xl flex justify-center items-center gap-2 transition-colors"
          >
            <PlusCircle size={18} /> Save Budget
          </button>
        </form>
      </div>

      {isLoading ? (
        <div className="text-slate-500 font-medium">Loading budgets...</div>
      ) : budgets.length === 0 ? (
        <div className="bg-white p-10 rounded-2xl border border-slate-200 text-center text-slate-500 shadow-sm">
          No budgets set for {month}. Add a category limit above or click <strong>AI Budget Plan</strong>.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {budgets.map((budget) => {
            const barWidth = Math.min(100, budget.percentUsed);
            const isExceeded = budget.status === 'exceeded';
            const isWarning = budget.status === 'warning';

            return (
              <div
                key={budget._id}
                className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between"
              >
                <div>
                  <div className="flex justify-between items-start mb-4">
                    <div className="flex items-center gap-3">
                      <div
                        className={`p-3 rounded-xl ${
                          isExceeded
                            ? 'bg-red-100 text-red-600'
                            : isWarning
                              ? 'bg-amber-100 text-amber-600'
                              : 'bg-emerald-100 text-emerald-600'
                        }`}
                      >
                        <PiggyBank size={22} />
                      </div>
                      <div>
                        <h3 className="text-lg font-bold text-slate-800">{budget.category}</h3>
                        <p className="text-xs text-slate-400">{budget.month}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleEditClick(budget)}
                        aria-label={`Edit ${budget.category} budget`}
                        className="p-1.5 text-slate-400 hover:text-blue-600 transition-colors"
                      >
                        <Pencil size={16} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(budget._id)}
                        aria-label={`Delete ${budget.category} budget`}
                        className="p-1.5 text-slate-400 hover:text-red-500 transition-colors"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>

                  <div className="flex justify-between text-sm font-medium mb-2">
                    <span className="text-slate-500">
                      Spent: ₹{budget.spent.toLocaleString()}
                    </span>
                    <span className="text-slate-800">
                      Limit: ₹{budget.limit.toLocaleString()}
                    </span>
                  </div>

                  <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden">
                    <div
                      className={`h-2.5 rounded-full transition-all duration-700 ${
                        isExceeded ? 'bg-red-500' : isWarning ? 'bg-amber-500' : 'bg-emerald-500'
                      }`}
                      style={{ width: `${barWidth}%` }}
                    />
                  </div>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between text-xs font-semibold">
                  {isExceeded ? (
                    <span className="flex items-center gap-1 text-red-600">
                      <AlertTriangle size={14} /> Over by ₹{Math.abs(budget.remaining).toLocaleString()}
                    </span>
                  ) : isWarning ? (
                    <span className="flex items-center gap-1 text-amber-600">
                      <AlertTriangle size={14} /> ₹{budget.remaining.toLocaleString()} left
                    </span>
                  ) : (
                    <span className="flex items-center gap-1 text-emerald-600">
                      <CheckCircle2 size={14} /> ₹{budget.remaining.toLocaleString()} left
                    </span>
                  )}
                  <span className="text-slate-500">{budget.percentUsed}%</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
