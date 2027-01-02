import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  TrendingUp,
  TrendingDown,
  Wallet,
  Bell,
  Sparkles,
  AlertTriangle,
  ArrowRight,
  X,
} from 'lucide-react';
import { apiRequest, getStoredUser, readSessionJson } from '../lib/api';
import ErrorBanner from '../components/ErrorBanner';

function ScoreRing({ score, hasData = true }) {
  const targetScore = Math.max(0, Math.min(100, Number(score) || 0));
  const [displayScore, setDisplayScore] = useState(0);
  const currentScoreRef = useRef(0);

  useEffect(() => {
    let frameId;
    const fromScore = currentScoreRef.current;
    const duration = 680;
    const startTime = performance.now();

    const tick = (now) => {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const nextValue = Math.round(fromScore + (targetScore - fromScore) * eased);
      currentScoreRef.current = nextValue;
      setDisplayScore(nextValue);
      if (progress < 1) {
        frameId = requestAnimationFrame(tick);
      }
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [targetScore]);

  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (displayScore / 100) * circumference;
  const strokeColor = !hasData
    ? '#cbd5e1'
    : targetScore >= 80
      ? '#10b981'
      : targetScore >= 60
        ? '#3b82f6'
        : targetScore >= 40
          ? '#f59e0b'
          : '#ef4444';

  return (
    <div className="relative w-24 h-24 sm:w-28 sm:h-28 flex items-center justify-center shrink-0">
      <svg className="w-24 h-24 sm:w-28 sm:h-28 -rotate-90 drop-shadow-xs" viewBox="0 0 100 100">
        <circle cx="50" cy="50" r={radius} stroke="#e2e8f0" strokeWidth="10" fill="none" />
        <circle
          cx="50"
          cy="50"
          r={radius}
          stroke={strokeColor}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          fill="none"
          className="transition-[stroke] duration-500"
        />
      </svg>
      <div className="absolute text-center">
        <span className="text-xl sm:text-2xl font-extrabold text-slate-800 tabular-nums">
          {displayScore}
        </span>
        <span className="block text-[10px] font-semibold uppercase text-slate-400">/ 100</span>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const navigate = useNavigate();
  const [user] = useState(() => getStoredUser());

  const [transactions, setTransactions] = useState(() => readSessionJson('cached_trans', []));
  const [habits, setHabits] = useState(() => readSessionJson('cached_habits', []));
  const [healthSummary, setHealthSummary] = useState(() =>
    readSessionJson('cached_health_summary', null)
  );
  const [showHabitAlert, setShowHabitAlert] = useState(true);
  const [showBudgetAlert, setShowBudgetAlert] = useState(true);
  const [error, setError] = useState('');

  const userId = user?.id;

  useEffect(() => {
    if (!userId) {
      navigate('/auth', { replace: true });
      return;
    }

    let isMounted = true;

    const handleFetchError = (err) => {
      if (!isMounted) return;
      if (err.status === 401) {
        navigate('/auth', { replace: true });
        return;
      }
      setError(err.message);
    };

    // Fetch each resource independently so Health Score updates immediately without waiting for other endpoints
    apiRequest('/api/transactions')
      .then((transData) => {
        if (!isMounted) return;
        const sortedTrans = [...transData].sort((a, b) => new Date(b.date) - new Date(a.date));
        setTransactions(sortedTrans);
        sessionStorage.setItem('cached_trans', JSON.stringify(sortedTrans));
        setError('');
      })
      .catch(handleFetchError);

    apiRequest('/api/habits')
      .then((habData) => {
        if (!isMounted) return;
        setHabits(habData);
        sessionStorage.setItem('cached_habits', JSON.stringify(habData));
      })
      .catch(handleFetchError);

    apiRequest('/api/analytics/summary')
      .then((summaryData) => {
        if (!isMounted) return;
        setHealthSummary(summaryData);
        sessionStorage.setItem('cached_health_summary', JSON.stringify(summaryData));
      })
      .catch(handleFetchError);

    return () => {
      isMounted = false;
    };
  }, [userId, navigate]);

  const income = transactions.filter((t) => t.type === 'income').reduce((acc, t) => acc + t.amount, 0);
  const expenses = transactions.filter((t) => t.type === 'expense').reduce((acc, t) => acc + t.amount, 0);
  const investments = transactions
    .filter((t) => t.type === 'investment')
    .reduce((acc, t) => acc + t.amount, 0);

  const cashBalance = income - expenses - investments;
  const netWorth = cashBalance + investments;

  const today = new Date().toDateString();
  const pendingHabitsCount = habits.filter(
    (h) =>
      h.frequency === 'Daily' &&
      (!h.lastCompleted || new Date(h.lastCompleted).toDateString() !== today)
  ).length;

  const budgetAlerts = healthSummary?.budgetAlerts || [];

  useEffect(() => {
    if (pendingHabitsCount === 0 && budgetAlerts.length === 0) return;
    const timer = setTimeout(() => {
      setShowHabitAlert(false);
      setShowBudgetAlert(false);
    }, 8000);
    return () => clearTimeout(timer);
  }, [pendingHabitsCount, budgetAlerts.length]);

  return (
    <div className="max-w-7xl mx-auto space-y-5 sm:space-y-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-800 tracking-tight">
          Financial Overview
        </h1>
        <p className="text-slate-500 mt-1 text-sm sm:text-base">
          Welcome back, <span className="font-semibold text-emerald-600">{user?.name}</span>! Here is
          your real-time financial health.
        </p>

        <ErrorBanner message={error} onDismiss={() => setError('')} className="mt-4" />

        {showHabitAlert && pendingHabitsCount > 0 && (
          <div className="animate-banner-in mt-4 flex items-center justify-between gap-3 bg-blue-50 border border-blue-200 text-blue-700 px-4 py-3 rounded-xl shadow-sm">
            <div className="flex items-center gap-3">
              <Bell size={20} className="text-blue-500 shrink-0" />
              <span className="font-medium text-sm">
                Reminder: You have {pendingHabitsCount} daily habit{pendingHabitsCount > 1 ? 's' : ''}{' '}
                left to complete today. Keep your streak alive!
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowHabitAlert(false)}
              aria-label="Dismiss habit reminder"
              className="p-1 text-blue-500 hover:text-blue-800 rounded-lg transition-colors shrink-0"
            >
              <X size={16} />
            </button>
          </div>
        )}

        {showBudgetAlert && budgetAlerts.length > 0 && (
          <div className="animate-banner-in mt-3 flex flex-wrap items-center justify-between gap-3 bg-amber-50 border border-amber-200 text-amber-800 px-4 py-3 rounded-xl shadow-sm">
            <div className="flex items-center gap-2 text-sm font-medium">
              <AlertTriangle size={18} className="text-amber-600 shrink-0" />
              <span>
                Budget Alert:{' '}
                {budgetAlerts
                  .map((b) => `${b.category} (${b.percentUsed}%)`)
                  .join(', ')}
              </span>
            </div>
            <div className="flex items-center gap-3">
              <Link
                to="/budgets"
                className="text-xs font-bold text-amber-800 hover:text-amber-950 flex items-center gap-1"
              >
                Review Budgets <ArrowRight size={14} />
              </Link>
              <button
                type="button"
                onClick={() => setShowBudgetAlert(false)}
                aria-label="Dismiss budget alert"
                className="p-1 text-amber-600 hover:text-amber-900 rounded-lg transition-colors"
              >
                <X size={16} />
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6">
        <div
          style={{ animationDelay: '0ms' }}
          className="animate-card-enter card-hover bg-white p-4 sm:p-6 rounded-2xl border border-slate-200 shadow-sm"
        >
          <div className="flex justify-between items-start gap-2">
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-medium text-slate-500">Total Net Worth</p>
              <h3 className="text-lg sm:text-2xl font-bold text-slate-800 mt-1 truncate">
                {netWorth < 0 ? '-' : ''}₹{Math.abs(netWorth).toLocaleString()}
              </h3>
              <p className="text-[10px] sm:text-[11px] text-slate-400 mt-1 truncate">
                Cash: {cashBalance < 0 ? '-' : ''}₹{Math.abs(cashBalance).toLocaleString()} • Inv: ₹
                {investments.toLocaleString()}
              </p>
            </div>
            <div className="bg-emerald-100 text-emerald-600 p-2 rounded-xl shrink-0">
              <Wallet size={18} className="sm:w-5 sm:h-5" />
            </div>
          </div>
        </div>

        <div
          style={{ animationDelay: '60ms' }}
          className="animate-card-enter card-hover bg-white p-4 sm:p-6 rounded-2xl border border-slate-200 shadow-sm"
        >
          <div className="flex justify-between items-start gap-2">
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-medium text-slate-500">Total Income</p>
              <h3 className="text-lg sm:text-2xl font-bold text-emerald-600 mt-1 truncate">
                ₹{income.toLocaleString()}
              </h3>
            </div>
            <div className="bg-blue-100 text-blue-600 p-2 rounded-xl shrink-0">
              <TrendingUp size={18} className="sm:w-5 sm:h-5" />
            </div>
          </div>
        </div>

        <div
          style={{ animationDelay: '120ms' }}
          className="animate-card-enter card-hover bg-white p-4 sm:p-6 rounded-2xl border border-slate-200 shadow-sm"
        >
          <div className="flex justify-between items-start gap-2">
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-medium text-slate-500">Total Expenses</p>
              <h3 className="text-lg sm:text-2xl font-bold text-red-500 mt-1 truncate">
                ₹{expenses.toLocaleString()}
              </h3>
            </div>
            <div className="bg-red-100 text-red-600 p-2 rounded-xl shrink-0">
              <TrendingDown size={18} className="sm:w-5 sm:h-5" />
            </div>
          </div>
        </div>

        <div
          style={{ animationDelay: '180ms' }}
          className="animate-card-enter card-hover bg-white p-4 sm:p-6 rounded-2xl border border-slate-200 shadow-sm"
        >
          <div className="flex justify-between items-start gap-2">
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-medium text-slate-500">Investments</p>
              <h3 className="text-lg sm:text-2xl font-bold text-purple-600 mt-1 truncate">
                ₹{investments.toLocaleString()}
              </h3>
            </div>
            <div className="bg-purple-100 text-purple-600 p-2 rounded-xl shrink-0">
              <TrendingUp size={18} className="sm:w-5 sm:h-5" />
            </div>
          </div>
        </div>
      </div>

      {!healthSummary ? (
        <div
          style={{ animationDelay: '210ms' }}
          className="animate-card-enter bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-6"
        >
          <div className="flex flex-col sm:flex-row items-center gap-5">
            <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full skeleton-shimmer shrink-0" />
            <div className="flex-1 w-full space-y-3">
              <div className="h-5 w-48 rounded-lg skeleton-shimmer" />
              <div className="h-4 w-64 rounded-lg skeleton-shimmer" />
              <div className="flex flex-wrap gap-2">
                <div className="h-6 w-24 rounded-lg skeleton-shimmer" />
                <div className="h-6 w-24 rounded-lg skeleton-shimmer" />
                <div className="h-6 w-24 rounded-lg skeleton-shimmer" />
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div
          style={{ animationDelay: '210ms' }}
          className="animate-card-enter card-hover bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-6"
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 sm:gap-6">
            <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4 sm:gap-6 text-center sm:text-left">
              <ScoreRing score={healthSummary.score} hasData={healthSummary.hasData !== false} />
              <div>
                <div className="flex items-center justify-center sm:justify-start gap-2">
                  <Sparkles size={18} className="text-emerald-500" />
                  <h3 className="text-lg font-bold text-slate-800">Financial Health Score</h3>
                </div>
                <p className="text-sm text-slate-500 mt-1">
                  Rating:{' '}
                  <span className="font-bold text-slate-800">{healthSummary.grade}</span> • Savings
                  Rate:{' '}
                  <span className="font-bold text-emerald-600">
                    {healthSummary.metrics.savingsRate}%
                  </span>
                </p>
                <div className="flex flex-wrap justify-center sm:justify-start gap-1.5 sm:gap-2 mt-3 text-[11px] sm:text-xs font-semibold">
                  <span className="bg-slate-100 text-slate-700 px-2.5 py-1 rounded-lg">
                    Savings {healthSummary.breakdown.savingsScore}/30
                  </span>
                  <span className="bg-slate-100 text-slate-700 px-2.5 py-1 rounded-lg">
                    Investing {healthSummary.breakdown.investmentScore ?? 0}/20
                  </span>
                  <span className="bg-slate-100 text-slate-700 px-2.5 py-1 rounded-lg">
                    Budgets {healthSummary.breakdown.budgetScore}/20
                  </span>
                  <span className="bg-slate-100 text-slate-700 px-2.5 py-1 rounded-lg">
                    Goals {healthSummary.breakdown.goalScore}/15
                  </span>
                  <span className="bg-slate-100 text-slate-700 px-2.5 py-1 rounded-lg">
                    Habits {healthSummary.breakdown.habitScore}/15
                  </span>
                </div>
              </div>
            </div>

            <div className="lg:max-w-md w-full bg-slate-50 border border-slate-100 rounded-xl p-4">
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Smart Insights
                </p>
                <Link
                  to="/ai-coach"
                  className="text-xs font-bold text-emerald-600 hover:text-emerald-700 flex items-center gap-1"
                >
                  Ask AI Coach <ArrowRight size={13} />
                </Link>
              </div>
              <ul className="space-y-1.5 text-sm text-slate-600">
                {healthSummary.insights.map((tip) => (
                  <li key={tip} className="flex items-start gap-2">
                    <span className="text-emerald-500 font-bold">•</span>
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      <div
        style={{ animationDelay: '270ms' }}
        className="animate-card-enter bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-6"
      >
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-lg font-bold text-slate-800">Recent Activity</h3>
          <Link
            to="/transactions"
            className="text-sm font-semibold text-emerald-600 hover:text-emerald-700 flex items-center gap-1"
          >
            Manage All <ArrowRight size={15} />
          </Link>
        </div>

        {transactions.length === 0 ? (
          <div className="text-center py-8 bg-slate-50 rounded-xl border border-dashed border-slate-200">
            <p className="text-slate-500 font-medium">No transactions found.</p>
            <p className="text-sm text-slate-400 mt-1">
              Start tracking your income and expenses to see them here!
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {transactions.slice(0, 5).map((t, idx) => (
              <div
                key={t._id}
                style={{ animationDelay: `${290 + idx * 45}ms` }}
                className="animate-list-enter flex justify-between items-center gap-3 p-3.5 sm:p-4 border border-slate-100 rounded-xl hover:bg-slate-50 transition-colors"
              >
                <div className="flex items-center gap-3 sm:gap-4 min-w-0">
                  <div
                    className={`p-2.5 sm:p-3 rounded-xl shrink-0 ${
                      t.type === 'income'
                        ? 'bg-emerald-100 text-emerald-600'
                        : t.type === 'investment'
                          ? 'bg-purple-100 text-purple-600'
                          : 'bg-red-100 text-red-600'
                    }`}
                  >
                    {t.type === 'income' ? <TrendingUp size={20} /> : <TrendingDown size={20} />}
                  </div>
                  <div className="min-w-0">
                    <h4 className="font-semibold text-slate-800 truncate">{t.title}</h4>
                    <p className="text-xs text-slate-500 truncate">
                      {t.category} • {new Date(t.date).toLocaleDateString()}
                    </p>
                  </div>
                </div>

                <span
                  className={`font-bold shrink-0 text-sm sm:text-base ${
                    t.type === 'income'
                      ? 'text-emerald-600'
                      : t.type === 'investment'
                        ? 'text-purple-600'
                        : 'text-red-500'
                  }`}
                >
                  {t.type === 'income' ? '+' : t.type === 'investment' ? '↗ ' : '-'}₹
                  {t.amount.toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
