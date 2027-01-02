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
} from 'lucide-react';
import { apiRequest, readSessionJson } from '../lib/api';
import ErrorBanner from '../components/ErrorBanner';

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
    type: 'expense',
    date: getTodayDateString(),
  });
  const [editingId, setEditingId] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [monthFilter, setMonthFilter] = useState('');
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
      type: 'expense',
      date: getTodayDateString(),
    });
    setEditingId(null);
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
      if (monthFilter) {
        const dt = new Date(t.date);
        const ym = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
        if (ym !== monthFilter) return false;
      }
      if (q && !t.title.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [transactions, searchTerm, typeFilter, monthFilter]);

  const handleExportCsv = () => {
    const headers = ['Date', 'Title', 'Type', 'Amount'];
    const rows = filteredTransactions.map((t) => [
      toInputDate(t.date),
      t.title,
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
    <div className="max-w-6xl mx-auto space-y-6 sm:space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-800">Transactions</h1>
          <p className="text-slate-500 mt-1 text-sm sm:text-base">
            Log, edit, filter, and export your income, expenses, and investments.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportCsv}
          disabled={filteredTransactions.length === 0}
          className="pressable w-full sm:w-auto justify-center bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-semibold py-2.5 px-4 rounded-xl flex items-center gap-2 disabled:opacity-50"
        >
          <Download size={18} /> Export CSV
        </button>
      </div>

      <ErrorBanner message={error} onDismiss={() => setError('')} />

      <div className="animate-card-enter bg-white p-4 sm:p-6 rounded-2xl border border-slate-200 shadow-sm">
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

        <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-6 gap-4 items-end">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">
              Title
            </label>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-4 focus:ring-1 focus:ring-emerald-500 outline-none"
              placeholder="e.g. Salary, Groceries, Rent"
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
            className="pressable w-full bg-emerald-500 hover:bg-emerald-600 text-white font-semibold py-2.5 px-4 rounded-xl flex justify-center items-center gap-2"
          >
            <PlusCircle size={18} /> {editingId ? 'Update' : 'Add'}
          </button>
        </form>
      </div>

      <div
        style={{ animationDelay: '70ms' }}
        className="animate-card-enter bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-6 space-y-5"
      >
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

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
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
          {filteredTransactions.map((t, idx) => (
            <div
              key={t._id}
              style={{ animationDelay: `${Math.min(idx, 8) * 35}ms` }}
              className="animate-list-enter flex justify-between items-center p-3.5 sm:p-4 border border-slate-100 rounded-xl bg-slate-50 hover:bg-slate-100 transition-colors gap-3"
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
                  <p className="text-xs text-slate-500 capitalize truncate">
                    {t.type} • {new Date(t.date).toLocaleDateString()}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
                <span
                  className={`font-bold text-sm sm:text-base ${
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
