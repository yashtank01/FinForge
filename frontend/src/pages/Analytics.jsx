import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  PieChart,
  Pie,
  Cell,
  Tooltip as PieTooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as ChartTooltip,
  Legend,
  LineChart,
  Line,
} from 'recharts';
import { apiRequest, readSessionJson } from '../lib/api';
import ErrorBanner from '../components/ErrorBanner';

const COLORS = ['#f43f5e', '#f59e0b', '#3b82f6', '#8b5cf6', '#10b981', '#06b6d4', '#ec4899'];

export default function Analytics() {
  const navigate = useNavigate();
  const [transactions, setTransactions] = useState(() => readSessionJson('cached_trans', []));
  const [error, setError] = useState('');

  useEffect(() => {
    let isMounted = true;

    apiRequest('/api/transactions')
      .then((data) => {
        if (!isMounted) return;
        const sortedData = [...data].sort((a, b) => new Date(a.date) - new Date(b.date));
        setTransactions(sortedData);
        sessionStorage.setItem('cached_trans', JSON.stringify(sortedData));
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

  const expenses = transactions.filter((t) => t.type === 'expense');
  const categoryTotals = expenses.reduce((acc, t) => {
    const category = t.category || 'General';
    acc[category] = (acc[category] || 0) + t.amount;
    return acc;
  }, {});
  const pieData = Object.entries(categoryTotals).map(([name, value]) => ({ name, value }));

  const monthlyDataMap = transactions.reduce((acc, t) => {
    const dt = new Date(t.date);
    if (Number.isNaN(dt.getTime())) return acc;
    const sortKey = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
    const monthLabel = dt.toLocaleString('default', { month: 'short', year: 'numeric' });
    if (!acc[sortKey]) {
      acc[sortKey] = { sortKey, month: monthLabel, income: 0, expense: 0, investment: 0, netSavings: 0 };
    }
    if (t.type === 'income') acc[sortKey].income += t.amount;
    if (t.type === 'expense') acc[sortKey].expense += t.amount;
    if (t.type === 'investment') acc[sortKey].investment += t.amount;
    acc[sortKey].netSavings = acc[sortKey].income - acc[sortKey].expense;
    return acc;
  }, {});

  const sortedMonths = Object.values(monthlyDataMap).sort((a, b) =>
    a.sortKey.localeCompare(b.sortKey)
  );

  const chartData = sortedMonths.reduce((acc, data) => {
    const prevNetWorth = acc.length > 0 ? acc[acc.length - 1].netWorth : 0;
    acc.push({ ...data, netWorth: prevNetWorth + data.netSavings });
    return acc;
  }, []);

  const formatAxisCurrency = (val) => {
    const abs = Math.abs(val);
    if (abs >= 100000) return `${val < 0 ? '-' : ''}₹${(abs / 100000).toFixed(1)}L`;
    if (abs >= 1000) return `${val < 0 ? '-' : ''}₹${(abs / 1000).toFixed(0)}k`;
    return `₹${val}`;
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6 sm:space-y-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-800">Wealth Analytics</h1>
        <p className="text-slate-500 mt-1 text-sm sm:text-base">
          Deep dive into your financial growth and spending patterns.
        </p>
      </div>

      <ErrorBanner message={error} onDismiss={() => setError('')} />

      {transactions.length === 0 ? (
        <div className="bg-white p-8 sm:p-10 rounded-2xl border border-slate-200 text-center text-slate-500 shadow-sm">
          Add some income and expenses in the Transactions tab to see your charts come to life!
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
            <div
              style={{ animationDelay: '0ms' }}
              className="animate-card-enter card-hover bg-white p-4 sm:p-6 rounded-2xl border border-slate-200 shadow-sm lg:col-span-2 min-w-0"
            >
              <h3 className="text-lg font-bold text-slate-800 mb-4 sm:mb-6">Net Worth Trajectory</h3>
              <div className="h-56 sm:h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                    <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 12 }} dy={10} />
                    <YAxis
                      width={56}
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: '#64748b', fontSize: 12 }}
                      dx={-4}
                      tickFormatter={formatAxisCurrency}
                    />
                    <ChartTooltip
                      cursor={{ stroke: '#cbd5e1', strokeWidth: 2 }}
                      formatter={(value) => `₹${Number(value).toLocaleString()}`}
                    />
                    <Line
                      type="monotone"
                      dataKey="netWorth"
                      stroke="#10b981"
                      strokeWidth={4}
                      dot={{ r: 5, fill: '#10b981', strokeWidth: 2, stroke: '#fff' }}
                      activeDot={{ r: 7 }}
                      name="Net Worth"
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div
              style={{ animationDelay: '75ms' }}
              className="animate-card-enter card-hover bg-white p-4 sm:p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col min-w-0"
            >
              <h3 className="text-lg font-bold text-slate-800 mb-2">Expense Breakdown by Category</h3>
              {pieData.length > 0 ? (
                <>
                  <div className="h-48 my-auto">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={pieData}
                          innerRadius={50}
                          outerRadius={70}
                          paddingAngle={5}
                          dataKey="value"
                        >
                          {pieData.map((entry, index) => (
                            <Cell key={`cell-${entry.name}`} fill={COLORS[index % COLORS.length]} />
                          ))}
                        </Pie>
                        <PieTooltip formatter={(value) => `₹${Number(value).toLocaleString()}`} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="space-y-2 mt-4 max-h-32 overflow-y-auto pr-2">
                    {pieData.map((item, index) => (
                      <div key={item.name} className="flex justify-between items-center text-sm">
                        <div className="flex items-center gap-2 min-w-0">
                          <div
                            className="w-3 h-3 rounded-full shrink-0"
                            style={{ backgroundColor: COLORS[index % COLORS.length] }}
                          ></div>
                          <span className="text-slate-600 truncate max-w-[140px]">{item.name}</span>
                        </div>
                        <span className="font-bold text-slate-800 shrink-0">
                          ₹{item.value.toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <div className="my-auto text-center text-slate-400 text-sm">
                  No expenses logged yet.
                </div>
              )}
            </div>
          </div>

          <div
            style={{ animationDelay: '150ms' }}
            className="animate-card-enter card-hover bg-white p-4 sm:p-6 rounded-2xl border border-slate-200 shadow-sm min-w-0"
          >
            <h3 className="text-lg font-bold text-slate-800 mb-4 sm:mb-6">
              Cash Flow (Income, Expenses &amp; Investments)
            </h3>
            <div className="h-56 sm:h-80">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} barGap={6}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 12 }} dy={10} />
                  <YAxis
                    width={56}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#64748b', fontSize: 12 }}
                    dx={-4}
                    tickFormatter={formatAxisCurrency}
                  />
                  <ChartTooltip
                    cursor={{ fill: '#f8fafc' }}
                    formatter={(value) => `₹${Number(value).toLocaleString()}`}
                  />
                  <Legend wrapperStyle={{ paddingTop: '20px' }} />
                  <Bar dataKey="income" name="Income" fill="#3b82f6" radius={[4, 4, 0, 0]} maxBarSize={50} />
                  <Bar dataKey="expense" name="Expenses" fill="#f43f5e" radius={[4, 4, 0, 0]} maxBarSize={50} />
                  <Bar dataKey="investment" name="Investments" fill="#8b5cf6" radius={[4, 4, 0, 0]} maxBarSize={50} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
