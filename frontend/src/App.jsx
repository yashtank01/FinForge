import { lazy, Suspense, useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Outlet, Navigate, useLocation, useNavigate, Link } from 'react-router-dom';
import { ShieldCheck, LogOut } from 'lucide-react';
import Navbar from './components/Navbar';
import ProtectedRoute from './components/ProtectedRoute';
import { clearUserSession, getStoredUser } from './lib/api';
import { NAV_LINKS } from './lib/navigation';

const Landing = lazy(() => import('./pages/Landing'));
const Auth = lazy(() => import('./pages/Auth'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Transactions = lazy(() => import('./pages/Transactions'));
const Habits = lazy(() => import('./pages/Habits'));
const Goals = lazy(() => import('./pages/Goals'));
const Budgets = lazy(() => import('./pages/Budgets'));
const Analytics = lazy(() => import('./pages/Analytics'));
const AICoach = lazy(() => import('./pages/AICoach'));

const PageFallback = () => (
  <div className="flex items-center justify-center min-h-[60vh] text-slate-500 font-medium">
    Loading...
  </div>
);

const DashboardLayout = () => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const location = useLocation();
  const navigate = useNavigate();
  const user = getStoredUser();

  const handleMobileLogout = () => {
    clearUserSession();
    navigate('/');
  };

  return (
    <div className="flex min-h-screen bg-slate-100 font-sans overflow-x-clip">
      <Navbar
        isSidebarOpen={isSidebarOpen}
        setIsSidebarOpen={setIsSidebarOpen}
      />

      <main
        className={`flex-1 min-w-0 min-h-screen transition-all duration-300 ${
          isSidebarOpen ? 'md:ml-64' : 'md:ml-20'
        }`}
      >
        <div className="md:hidden flex items-center justify-between px-4 py-3 bg-white/95 backdrop-blur border-b border-slate-200 sticky top-0 z-30">
          <Link to="/dashboard" className="flex items-center gap-1.5 font-extrabold text-slate-800">
            <ShieldCheck size={20} className="text-emerald-500" />
            <span>FinForge</span>
          </Link>
          <div className="flex items-center gap-2">
            {user?.name && (
              <span className="text-xs font-semibold text-slate-500 max-w-[120px] truncate">
                {user.name}
              </span>
            )}
            <button
              type="button"
              onClick={handleMobileLogout}
              aria-label="Logout"
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-900 active:scale-95 transition-all"
            >
              <LogOut size={15} />
              <span>Logout</span>
            </button>
          </div>
        </div>

        <div key={location.pathname} className="p-4 pb-24 sm:p-6 md:p-8 md:pb-8 animate-page-enter">
          <Outlet />
        </div>
      </main>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur border-t border-slate-200 px-1 py-1.5 grid grid-cols-7 gap-0.5 shadow-lg"
      >
        {NAV_LINKS.map((item) => {
          const Icon = item.icon;
          const isActive = location.pathname === item.path;
          return (
            <Link
              key={item.path}
              to={item.path}
              className={`flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-xl text-[10px] font-semibold whitespace-nowrap transition-colors ${
                isActive ? 'text-emerald-600 bg-emerald-50' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Icon size={18} />
              <span>{item.shortName}</span>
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
