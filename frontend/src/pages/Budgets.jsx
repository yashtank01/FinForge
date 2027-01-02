import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  PiggyBank,
  PlusCircle,
  Trash2,
  Pencil,
  AlertTriangle,
  CheckCircle2,
  Sparkles,
  Check,
  Receipt,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import ErrorBanner from '../components/ErrorBanner';

function getCurrentMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export default function Budgets() {
  const navigate = useNavigate();
  const [month, setMonth] = useState(getCurrentMonth);
  const [budgets, setBudgets] = useState([]);
  const [totalSpent, setTotalSpent] = useState(0);
  const [expenseBreakdown, setExpenseBreakdown] = useState([]);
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
        setTotalSpent(data.totalSpent || 0);
        setExpenseBreakdown(data.expenseBreakdown || []);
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
        setTotalSpent(data.totalSpent || 0);
        setExpenseBreakdown(data.expenseBreakdown || []);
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
        body: { limit: Number(limit), month },
      });
      setLimit('');
      await loadBudgets(month);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleEditClick = (budget) => {
    setLimit(String(budget.limit));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this monthly budget?')) return;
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
    if (!aiPlan?.suggestedLimit) return;
    setError('');
    try {
      await apiRequest('/api/budgets', {
        method: 'POST',
        body: { limit: aiPlan.suggestedLimit, month },
      });
      setAiPlan(null);
      await loadBudgets(month);
    } catch (err) {
      setError(err.message);
    }
  };

  const activeBudget = budgets.find((b) => b.category === 'Monthly') || budgets[0] || null;
  const displayLimit = activeBudget?.limit || 0;
  const displaySpent = activeBudget ? activeBudget.spent : totalSpent;
  const displayPercent =
    displayLimit > 0 ? Number(((displaySpent / displayLimit) * 100).toFixed(1)) : 0;
  const remaining = displayLimit - displaySpent;

  return (
    <div className="max-w-5xl mx-auto space-y-6 sm:space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-800">Monthly Budget</h1>
          <p className="text-slate-500 mt-1 text-sm sm:text-base">
            Set your overall monthly spending limit and track expenses automatically.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row sm:items-end gap-3 w-full sm:w-auto">
          <button
            type="button"
            onClick={handleGenerateAiPlan}
            disabled={isGeneratingPlan}
            className="pressable w-full sm:w-auto justify-center bg-slate-900 hover:bg-slate-800 text-white font-semibold py-2.5 px-4 rounded-xl flex items-center gap-2 text-sm disabled:opacity-50"
          >
            <Sparkles size={16} className="text-emerald-400" />
            {isGeneratingPlan ? 'Analyzing...' : 'AI Budget Suggestion'}
          </button>
          <div className="w-full sm:w-auto">
            <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">
              Billing Month
            </label>
            <input
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="w-full sm:w-auto bg-white border border-slate-200 rounded-xl py-2 px-4 text-slate-700 font-medium focus:ring-1 focus:ring-emerald-500 outline-none"
            />
          </div>
        </div>
      </div>

      <ErrorBanner message={error} onDismiss={() => setError('')} />

      {aiPlan && (
        <div className="animate-banner-in bg-emerald-50/70 border border-emerald-200 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
              <Sparkles size={18} className="text-emerald-600" /> AI Recommended Monthly Cap:{' '}
              <span className="text-emerald-700">₹{aiPlan.suggestedLimit?.toLocaleString()}</span>
            </h3>
            <p className="text-sm text-slate-600 mt-1">{aiPlan.summary}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleApplyAiPlan}
              className="bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold px-4 py-2 rounded-xl flex items-center gap-1.5 transition-colors"
            >
              <Check size={16} /> Apply Limit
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
      )}

      <div className="animate-card-enter bg-white p-4 sm:p-6 rounded-2xl border border-slate-200 shadow-sm">
        <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
          <div className="md:col-span-3">
            <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">
              Monthly Spending Limit for {month} (₹)
            </label>
            <input
              type="number"
              min="1"
              step="any"
              required
              value={limit}
              onChange={(e) => setLimit(e.target.value)}
              placeholder="e.g. 25000"
              className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-4 outline-none focus:ring-1 focus:ring-emerald-500"
            />
          </div>
          <button
            type="submit"
            className="w-full bg-emerald-500 hover:bg-emerald-600 text-white font-semibold py-2.5 rounded-xl flex justify-center items-center gap-2 transition-colors"
          >
            <PlusCircle size={18} /> {activeBudget ? 'Update Budget' : 'Save Budget'}
          </button>
        </form>
      </div>

      {isLoading ? (
        <div className="text-slate-500 font-medium">Loading budget...</div>
      ) : !activeBudget ? (
        <div className="bg-white p-10 rounded-2xl border border-slate-200 text-center text-slate-500 shadow-sm space-y-2">
          <p>
            No monthly budget set for <strong>{month}</strong> yet.
          </p>
          <p className="text-sm text-slate-400">
            Total expenses logged this month: <strong>₹{totalSpent.toLocaleString()}</strong>.
            Enter a monthly limit above or click <strong>AI Budget Suggestion</strong>.
          </p>
        </div>
      ) : (
        <div className="animate-card-enter card-hover bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 shadow-sm space-y-5">
          <div className="flex flex-col sm:flex-row justify-between items-start gap-3">
            <div className="flex items-center gap-3">
              <div
                className={`p-3 rounded-xl ${
                  displayPercent >= 100
                    ? 'bg-red-100 text-red-600'
                    : displayPercent >= 80
                      ? 'bg-amber-100 text-amber-600'
                      : 'bg-emerald-100 text-emerald-600'
                }`}
              >
                <PiggyBank size={24} />
              </div>
              <div>
                <h2 className="text-xl font-bold text-slate-800">Budget Utilization ({month})</h2>
                <p className="text-sm text-slate-500">
                  Spent ₹{displaySpent.toLocaleString()} of ₹{displayLimit.toLocaleString()}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span
                className={`text-sm font-bold px-3 py-1 rounded-full ${
                  displayPercent >= 100
                    ? 'bg-red-100 text-red-600'
                    : displayPercent >= 80
                      ? 'bg-amber-100 text-amber-700'
                      : 'bg-emerald-100 text-emerald-700'
                }`}
              >
                {displayPercent}% Used
              </span>
              <button
                type="button"
                onClick={() => handleEditClick(activeBudget)}
                aria-label="Edit monthly budget"
                className="p-2 text-slate-400 hover:text-blue-600 transition-colors"
              >
                <Pencil size={17} />
              </button>
              <button
                type="button"
                onClick={() => handleDelete(activeBudget._id)}
                aria-label="Delete monthly budget"
                className="p-2 text-slate-400 hover:text-red-500 transition-colors"
              >
                <Trash2 size={17} />
              </button>
            </div>
          </div>

          <div className="w-full bg-slate-100 rounded-full h-3.5 overflow-hidden">
            <div
              className={`h-3.5 rounded-full transition-all duration-700 ${
                displayPercent >= 100
                  ? 'bg-red-500'
                  : displayPercent >= 80
                    ? 'bg-amber-500'
                    : 'bg-emerald-500'
              }`}
              style={{ width: `${Math.min(100, displayPercent)}%` }}
            />
          </div>

          <div className="pt-2 flex items-center justify-between text-sm font-semibold">
            {remaining < 0 ? (
              <span className="flex items-center gap-1.5 text-red-600">
                <AlertTriangle size={16} /> Over budget by ₹{Math.abs(remaining).toLocaleString()}
              </span>
            ) : displayPercent >= 80 ? (
              <span className="flex items-center gap-1.5 text-amber-600">
                <AlertTriangle size={16} /> ₹{remaining.toLocaleString()} remaining (Near Limit)
              </span>
            ) : (
              <span className="flex items-center gap-1.5 text-emerald-600">
                <CheckCircle2 size={16} /> ₹{remaining.toLocaleString()} remaining this month
              </span>
            )}
          </div>
        </div>
      )}

      {expenseBreakdown.length > 0 && (
        <div
          style={{ animationDelay: '90ms' }}
          className="animate-card-enter bg-white p-4 sm:p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4"
        >
          <div className="flex items-center gap-2">
            <Receipt size={18} className="text-slate-500" />
            <h3 className="text-lg font-bold text-slate-800">Top Expenses in {month}</h3>
          </div>
          <div className="space-y-2.5">
            {expenseBreakdown.map((item, idx) => (
              <div
                key={item.title}
                style={{ animationDelay: `${Math.min(idx, 8) * 40}ms` }}
                className="animate-list-enter flex justify-between items-center p-3 rounded-xl bg-slate-50 border border-slate-100 text-sm"
              >
                <div>
                  <span className="font-semibold text-slate-800">{item.title}</span>
                  <span className="text-xs text-slate-400 ml-2">
                    ({item.count} {item.count === 1 ? 'entry' : 'entries'})
                  </span>
                </div>
                <span className="font-bold text-red-500">₹{item.spent.toLocaleString()}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
