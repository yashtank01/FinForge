import { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  TrendingUp,
  TrendingDown,
  PlusCircle,
  Trash2,
  Pencil,
  Download,
  Search,
  X,
  AlertCircle,
  Sparkles,
} from 'lucide-react';
import { apiRequest, readSessionJson } from '../lib/api';

const CATEGORIES = [
  'General',
  'Salary',
  'Housing',
  'Food',
  'Transport',
  'Investment',
  'Entertainment',
  'Utilities',
  'Shopping',
  'Healthcare',
];

function getTodayDateString() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
}

function toInputDate(dateValue) {
  const dt = new Date(dateValue);
  if (Number.isNaN(dt.getTime())) return getTodayDateString();
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
    dt.getDate()
  ).padStart(2, '0')}`;
}

function escapeCsvCell(value) {
  const str = String(value ?? '');
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export default function Transactions() {
  const navigate = useNavigate();
  const [transactions, setTransactions] = useState(() => readSessionJson('cached_trans', []));
  const [form, setForm] = useState({
    title: '',
    amount: '',
    category: 'General',
    type: 'expense',
    date: getTodayDateString(),
  });
  const [editingId, setEditingId] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [monthFilter, setMonthFilter] = useState('');
  const [aiInput, setAiInput] = useState('');
  const [isParsingAi, setIsParsingAi] = useState(false);
  const [error, setError] = useState('');

  const loadTransactions = useCallback(async () => {
    try {
      const data = await apiRequest('/api/transactions');
      const sortedTrans = [...data].sort((a, b) => new Date(b.date) - new Date(a.date));
      setTransactions(sortedTrans);
      sessionStorage.setItem('cached_trans', JSON.stringify(sortedTrans));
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

    apiRequest('/api/transactions')
      .then((data) => {
        if (!isMounted) return;
        const sortedTrans = [...data].sort((a, b) => new Date(b.date) - new Date(a.date));
        setTransactions(sortedTrans);
        sessionStorage.setItem('cached_trans', JSON.stringify(sortedTrans));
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
    setForm({
      title: '',
      amount: '',
      category: 'General',
      type: 'expense',
      date: getTodayDateString(),
    });
    setEditingId(null);
  };

  const handleAiParse = async (e) => {
    e.preventDefault();
    const trimmed = aiInput.trim();
    if (!trimmed) return;
    setError('');
    setIsParsingAi(true);
    try {
      const data = await apiRequest('/api/ai/parse-transaction', {
        method: 'POST',
        body: { text: trimmed },
      });
      if (data.parsed) {
        setForm({
          title: data.parsed.title || '',
          amount: data.parsed.amount ? String(data.parsed.amount) : '',
          category: data.parsed.category || 'General',
          type: data.parsed.type || 'expense',
          date: data.parsed.date || getTodayDateString(),
        });
        setAiInput('');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setIsParsingAi(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const payload = { ...form, amount: Number(form.amount) };
      if (editingId) {
        await apiRequest(`/api/transactions/${editingId}`, {
          method: 'PUT',
          body: payload,
        });
      } else {
        await apiRequest('/api/transactions', {
          method: 'POST',
          body: payload,
        });
      }
      resetForm();
      await loadTransactions();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleStartEdit = (t) => {
    setEditingId(t._id);
    setForm({
      title: t.title,
      amount: String(t.amount),
      category: t.category || 'General',
      type: t.type,
      date: toInputDate(t.date),
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this transaction?')) return;
    setError('');
    try {
      await apiRequest(`/api/transactions/${id}`, { method: 'DELETE' });
      if (editingId === id) resetForm();
      await loadTransactions();
    } catch (err) {
      setError(err.message);
    }
  };

  const filteredTransactions = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return transactions.filter((t) => {
      if (typeFilter !== 'all' && t.type !== typeFilter) return false;
      if (categoryFilter !== 'all' && t.category !== categoryFilter) return false;
      if (monthFilter) {
        const dt = new Date(t.date);
        const ym = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
        if (ym !== monthFilter) return false;
      }
      if (
        q &&
        !t.title.toLowerCase().includes(q) &&
        !(t.category || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [transactions, searchTerm, typeFilter, categoryFilter, monthFilter]);

  const handleExportCsv = () => {
    const headers = ['Date', 'Title', 'Category', 'Type', 'Amount'];
    const rows = filteredTransactions.map((t) => [
      toInputDate(t.date),
      t.title,
      t.category,
      t.type,
      t.amount,
    ]);
    const csv = [headers, ...rows]
      .map((row) => row.map(escapeCsvCell).join(','))
      .join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `finforge-transactions-${getTodayDateString()}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const filteredNet = filteredTransactions.reduce((sum, t) => {
    if (t.type === 'income') return sum + t.amount;
    if (t.type === 'expense') return sum - t.amount;
    return sum;
  }, 0);

  return (
    <div className="max-w-6xl mx-auto space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-800">Transactions</h1>
          <p className="text-slate-500 mt-1">
            Log, edit, filter, and export your income, expenses, and investments.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportCsv}
          disabled={filteredTransactions.length === 0}
          className="bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-semibold py-2.5 px-4 rounded-xl flex items-center gap-2 transition-colors disabled:opacity-50"
        >
          <Download size={18} /> Export CSV
        </button>
      </div>

      {error && (
        <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-xl text-sm">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      <div className="bg-slate-900 text-white p-5 rounded-2xl shadow-sm">
        <form onSubmit={handleAiParse} className="flex flex-col sm:flex-row gap-3 items-center">
          <div className="flex items-center gap-2 text-emerald-400 font-semibold text-sm shrink-0">
            <Sparkles size={18} /> AI Quick-Fill:
          </div>
          <input
            type="text"
            value={aiInput}
            onChange={(e) => setAiInput(e.target.value)}
            placeholder='Try "Spent 450 on Uber yesterday" or "Received 50000 freelance salary"'
            className="w-full bg-slate-800 border border-slate-700 rounded-xl py-2.5 px-4 text-sm text-white placeholder:text-slate-400 outline-none focus:ring-1 focus:ring-emerald-400"
          />
          <button
            type="submit"
            disabled={isParsingAi || !aiInput.trim()}
            className="w-full sm:w-auto bg-emerald-500 hover:bg-emerald-600 text-white font-semibold py-2.5 px-5 rounded-xl text-sm shrink-0 transition-colors disabled:opacity-50"
          >
            {isParsingAi ? 'Parsing...' : 'Parse'}
          </button>
        </form>
      </div>

      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">
            {editingId ? 'Edit Transaction' : 'New Transaction'}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800 flex items-center gap-1"
            >
              <X size={14} /> Cancel Edit
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-7 gap-4 items-end">
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">
              Title
            </label>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-4 focus:ring-1 focus:ring-emerald-500 outline-none"
              placeholder="e.g. Salary, Groceries"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">
              Amount (₹)
            </label>
            <input
              type="number"
              min="0.01"
              step="any"
              required
              value={form.amount}
              onChange={(e) => setForm({ ...form, amount: e.target.value })}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-4 focus:ring-1 focus:ring-emerald-500 outline-none"
              placeholder="5000"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">
              Category
            </label>
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-4 focus:ring-1 focus:ring-emerald-500 outline-none"
            >
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">
              Type
            </label>
            <select
              value={form.type}
              onChange={(e) => setForm({ ...form, type: e.target.value })}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-4 focus:ring-1 focus:ring-emerald-500 outline-none"
            >
              <option value="expense">Expense</option>
              <option value="income">Income</option>
              <option value="investment">Investment</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">
              Date
            </label>
            <input
              type="date"
              required
              value={form.date}
              onChange={(e) => setForm({ ...form, date: e.target.value })}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-3 focus:ring-1 focus:ring-emerald-500 outline-none"
            />
          </div>
          <button
            type="submit"
            className="w-full bg-emerald-500 hover:bg-emerald-600 text-white font-semibold py-2.5 px-4 rounded-xl flex justify-center items-center gap-2 transition-colors"
          >
            <PlusCircle size={18} /> {editingId ? 'Update' : 'Add'}
          </button>
        </form>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h3 className="text-lg font-bold text-slate-800">
              Your History ({filteredTransactions.length})
            </h3>
            <p className="text-xs text-slate-500">
              Filtered Net Cash Flow:{' '}
              <span
                className={`font-bold ${
                  filteredNet >= 0 ? 'text-emerald-600' : 'text-red-500'
                }`}
              >
                {filteredNet >= 0 ? '+' : '-'}₹{Math.abs(filteredNet).toLocaleString()}
              </span>
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="relative">
              <Search size={16} className="absolute left-3 top-3 text-slate-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search title..."
                className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2 pl-9 pr-3 text-sm outline-none focus:ring-1 focus:ring-emerald-500"
              />
            </div>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="bg-slate-50 border border-slate-200 rounded-xl py-2 px-3 text-sm outline-none focus:ring-1 focus:ring-emerald-500"
            >
              <option value="all">All Types</option>
              <option value="income">Income</option>
              <option value="expense">Expense</option>
              <option value="investment">Investment</option>
            </select>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="bg-slate-50 border border-slate-200 rounded-xl py-2 px-3 text-sm outline-none focus:ring-1 focus:ring-emerald-500"
            >
              <option value="all">All Categories</option>
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
            <input
              type="month"
              value={monthFilter}
              onChange={(e) => setMonthFilter(e.target.value)}
              aria-label="Filter by month"
              className="bg-slate-50 border border-slate-200 rounded-xl py-2 px-3 text-sm outline-none focus:ring-1 focus:ring-emerald-500"
            />
          </div>
        </div>

        <div className="space-y-3">
          {filteredTransactions.length === 0 ? (
            <p className="text-slate-500 py-4 text-center bg-slate-50 rounded-xl border border-dashed border-slate-200">
              {transactions.length === 0
                ? 'No transactions logged yet.'
                : 'No transactions match your current filters.'}
            </p>
          ) : null}
          {filteredTransactions.map((t) => (
            <div
              key={t._id}
              className="flex justify-between items-center p-4 border border-slate-100 rounded-xl bg-slate-50 hover:bg-slate-100 transition-colors gap-4"
            >
              <div className="flex items-center gap-4 min-w-0">
                <div
                  className={`p-3 rounded-xl shrink-0 ${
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
                  <p className="text-xs text-slate-500">
                    {t.category} • {new Date(t.date).toLocaleDateString()}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <span
                  className={`font-bold ${
                    t.type === 'income'
                      ? 'text-emerald-600'
                      : t.type === 'investment'
                        ? 'text-purple-600'
                        : 'text-red-500'
                  }`}
                >
                  {t.type === 'income' ? '+' : '-'}₹{t.amount.toLocaleString()}
                </span>
                <button
                  type="button"
                  onClick={() => handleStartEdit(t)}
                  aria-label={`Edit ${t.title}`}
                  title="Edit transaction"
                  className="p-2 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-white transition-colors"
                >
                  <Pencil size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(t._id)}
                  aria-label={`Delete ${t.title}`}
                  title="Delete transaction"
                  className="p-2 rounded-lg text-slate-400 hover:text-red-500 hover:bg-white transition-colors"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
