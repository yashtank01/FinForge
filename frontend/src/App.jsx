import { lazy, Suspense, useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Outlet, Navigate, useLocation, useNavigate, Link } from 'react-router-dom';
import { ShieldCheck, LogOut, HelpCircle } from 'lucide-react';
import Navbar from './components/Navbar';
import ProtectedRoute from './components/ProtectedRoute';
import OnboardingTutorial from './components/OnboardingTutorial';
import {
  apiRequest,
  clearUserSession,
  getStoredUser,
  isTutorialCompleted,
  markTutorialCompleted,
} from './lib/api';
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
  const userId = user?.id;

  const [showTutorial, setShowTutorial] = useState(() => {
    if (!userId) return false;
    return sessionStorage.getItem('pending_onboarding_user') === userId;
  });

  useEffect(() => {
    if (!userId || isTutorialCompleted(userId)) return;
    if (sessionStorage.getItem('pending_onboarding_user') === userId) return;

    let isMounted = true;
    apiRequest('/api/analytics/summary')
      .then((summary) => {
        if (isMounted && summary?.hasData === false) {
          setShowTutorial(true);
        }
      })
      .catch(() => {});

    return () => {
      isMounted = false;
    };
  }, [userId]);

  const handleCloseTutorial = () => {
    markTutorialCompleted(userId);
    setShowTutorial(false);
  };

  const handleTutorialNavigate = (targetPath) => {
    markTutorialCompleted(userId);
    setShowTutorial(false);
    navigate(targetPath);
  };

  const handleMobileLogout = () => {
    clearUserSession();
    navigate('/');
  };

  return (
    <div className="flex min-h-screen bg-slate-100 font-sans overflow-x-clip">
      <Navbar
        isSidebarOpen={isSidebarOpen}
        setIsSidebarOpen={setIsSidebarOpen}
        onOpenTutorial={() => setShowTutorial(true)}
      />

      <main
        className={`flex-1 min-w-0 min-h-screen transition-all duration-300 ${
          isSidebarOpen ? 'md:ml-64' : 'md:ml-20'
        }`}
      >
        <div className="md:hidden flex items-center justify-between px-4 py-3 bg-white/95 backdrop-blur-md border-b border-slate-200/80 sticky top-0 z-30 shadow-2xs">
          <Link to="/dashboard" className="flex items-center gap-2 font-extrabold text-slate-800 pressable">
            <span className="w-8 h-8 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center">
              <ShieldCheck size={18} className="text-emerald-600" />
            </span>
            <span className="tracking-tight">FinForge</span>
          </Link>
          <div className="flex items-center gap-1.5">
            {user?.name && (
              <div className="flex items-center gap-1.5 bg-slate-100 px-2.5 py-1 rounded-full">
                <span className="w-5 h-5 rounded-full bg-emerald-500 text-white text-[10px] font-bold flex items-center justify-center uppercase">
                  {user.name.trim().charAt(0)}
                </span>
                <span className="text-xs font-semibold text-slate-700 max-w-[76px] truncate">
                  {user.name.split(' ')[0]}
                </span>
              </div>
            )}
            <button
              type="button"
              onClick={() => setShowTutorial(true)}
              aria-label="Open app tutorial"
              className="pressable p-1.5 rounded-full text-slate-600 bg-slate-50 border border-slate-200 hover:bg-emerald-50 hover:text-emerald-600 hover:border-emerald-200"
            >
              <HelpCircle size={15} />
            </button>
            <button
              type="button"
              onClick={handleMobileLogout}
              aria-label="Logout"
              className="pressable flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-semibold text-slate-600 bg-slate-50 border border-slate-200 hover:bg-red-50 hover:text-red-600 hover:border-red-200"
            >
              <LogOut size={14} />
              <span>Logout</span>
            </button>
          </div>
        </div>

        <div key={location.pathname} className="p-3.5 pb-24 sm:p-6 md:p-8 md:pb-8 animate-page-enter">
          <Outlet />
        </div>
      </main>

      {showTutorial && (
        <OnboardingTutorial
          userName={user?.name}
          onClose={handleCloseTutorial}
          onNavigateTarget={handleTutorialNavigate}
        />
      )}

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200/80 rounded-t-2xl px-1.5 pt-1.5 pb-2 grid grid-cols-7 gap-0.5 shadow-[0_-8px_28px_-8px_rgba(15,23,42,0.14)]"
      >
        {NAV_LINKS.map((item) => {
          const Icon = item.icon;
          const isActive = location.pathname === item.path;
          return (
            <Link
              key={item.path}
              to={item.path}
              className={`pressable relative flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-xl text-[10px] font-semibold whitespace-nowrap ${
                isActive
                  ? 'text-emerald-600 bg-emerald-50/90 shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              {isActive && (
                <span className="absolute -top-1.5 w-5 h-0.5 rounded-full bg-emerald-500 animate-banner-in" />
              )}
              <Icon size={18} strokeWidth={isActive ? 2.4 : 1.9} />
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
