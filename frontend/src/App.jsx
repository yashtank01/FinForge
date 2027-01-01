import { lazy, Suspense, useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Outlet, Navigate, useLocation, Link } from 'react-router-dom';
import { Menu, ShieldCheck, LayoutDashboard, Receipt, PiggyBank, Target, Sparkles } from 'lucide-react';
import Navbar from './components/Navbar';
import ProtectedRoute from './components/ProtectedRoute';

const Landing = lazy(() => import('./pages/Landing'));
const Auth = lazy(() => import('./pages/Auth'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Transactions = lazy(() => import('./pages/Transactions'));
const Habits = lazy(() => import('./pages/Habits'));
const Goals = lazy(() => import('./pages/Goals'));
const Budgets = lazy(() => import('./pages/Budgets'));
const Analytics = lazy(() => import('./pages/Analytics'));
const AICoach = lazy(() => import('./pages/AICoach'));

const MOBILE_BOTTOM_NAV = [
  { name: 'Home', path: '/dashboard', icon: LayoutDashboard },
  { name: 'Ledger', path: '/transactions', icon: Receipt },
  { name: 'Budget', path: '/budgets', icon: PiggyBank },
  { name: 'Goals', path: '/goals', icon: Target },
  { name: 'AI', path: '/ai-coach', icon: Sparkles },
];

const PageFallback = () => (
  <div className="flex items-center justify-center min-h-[60vh] text-slate-500 font-medium">
    Loading...
  </div>
);

const DashboardLayout = () => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );
  const location = useLocation();

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 768) {
        setIsSidebarOpen(true);
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handleMobileNavSelect = () => {
    if (window.innerWidth < 768) {
      setIsSidebarOpen(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-slate-100 font-sans overflow-x-clip">
      <Navbar
        isSidebarOpen={isSidebarOpen}
        setIsSidebarOpen={setIsSidebarOpen}
        onNavigate={handleMobileNavSelect}
      />

      {isSidebarOpen && (
        <button
          type="button"
          aria-label="Close sidebar overlay"
          onClick={() => setIsSidebarOpen(false)}
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-[1px] z-40 md:hidden transition-opacity"
        />
      )}

      <main
        className={`flex-1 min-w-0 min-h-screen transition-all duration-300 ${
          isSidebarOpen ? 'md:ml-64' : 'md:ml-20'
        }`}
      >
        <div className="md:hidden flex items-center justify-between px-4 py-3 bg-white/95 backdrop-blur border-b border-slate-200 sticky top-0 z-30">
          <button
            type="button"
            onClick={() => setIsSidebarOpen(true)}
            className="p-2 -ml-1 rounded-xl text-slate-700 hover:bg-slate-100 active:scale-95 transition-all"
            aria-label="Open navigation menu"
          >
            <Menu size={22} />
          </button>
          <Link to="/dashboard" className="flex items-center gap-1.5 font-extrabold text-slate-800">
            <ShieldCheck size={20} className="text-emerald-500" />
            <span>FinForge</span>
          </Link>
          <Link
            to="/ai-coach"
            aria-label="Open AI Coach"
            className="p-2 -mr-1 rounded-xl text-emerald-600 hover:bg-emerald-50 transition-colors"
          >
            <Sparkles size={20} />
          </Link>
        </div>

        <div key={location.pathname} className="p-4 pb-24 sm:p-6 md:p-8 md:pb-8 animate-page-enter">
          <Outlet />
        </div>
      </main>

      {/* Mobile Bottom Quick-Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur border-t border-slate-200 px-2 py-1.5 flex items-center justify-around shadow-lg"
      >
        {MOBILE_BOTTOM_NAV.map((item) => {
          const Icon = item.icon;
          const isActive = location.pathname === item.path;
          return (
            <Link
              key={item.path}
              to={item.path}
              className={`flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-xl text-[11px] font-semibold transition-colors ${
                isActive ? 'text-emerald-600 bg-emerald-50' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Icon size={19} />
              <span>{item.name}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
};

function App() {
  return (
    <Router>
      <Suspense fallback={<PageFallback />}>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/auth" element={<Auth />} />

          <Route element={<DashboardLayout />}>
            <Route element={<ProtectedRoute />}>
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/transactions" element={<Transactions />} />
              <Route path="/budgets" element={<Budgets />} />
              <Route path="/analytics" element={<Analytics />} />
              <Route path="/goals" element={<Goals />} />
              <Route path="/habits" element={<Habits />} />
              <Route path="/ai-coach" element={<AICoach />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </Router>
  );
}

export default App;
