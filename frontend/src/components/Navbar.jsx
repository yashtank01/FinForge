import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  LogOut,
  Menu,
  ChevronLeft,
  ShieldCheck,
  HelpCircle,
} from 'lucide-react';
import { clearUserSession, getStoredUser } from '../lib/api';
import { NAV_LINKS } from '../lib/navigation';

export default function Navbar({ isSidebarOpen, setIsSidebarOpen, onOpenTutorial }) {
  const location = useLocation();
  const navigate = useNavigate();
  const user = getStoredUser();

  const handleLogout = () => {
    clearUserSession();
    navigate('/');
  };

  return (
    <aside
      className={`hidden md:flex fixed top-0 left-0 h-screen bg-[#0f172a] text-slate-300 transition-all duration-300 flex-col z-50 ${
        isSidebarOpen ? 'w-64' : 'w-20'
      }`}
    >
      {/* Header & Toggle Button */}
      <div className="flex items-center justify-between p-4 h-20 border-b border-slate-800">
        {isSidebarOpen && (
          <Link
            to="/dashboard"
            className="flex items-center gap-2 text-emerald-400 font-bold text-xl tracking-tight"
          >
            <ShieldCheck size={24} /> FinForge
          </Link>
        )}
        <button
          type="button"
          onClick={() => setIsSidebarOpen(!isSidebarOpen)}
          aria-label={isSidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'}
          className="p-2 rounded-lg hover:bg-slate-800 text-slate-400 transition-colors mx-auto"
        >
          {isSidebarOpen ? <ChevronLeft size={20} /> : <Menu size={20} />}
        </button>
      </div>

      {/* Main Navigation */}
      <nav className="flex-1 px-3 py-6 space-y-2 overflow-y-auto">
        {NAV_LINKS.map((link) => {
          const Icon = link.icon;
          const isActive = location.pathname === link.path;
          return (
            <Link
              key={link.name}
              to={link.path}
              className={`flex items-center gap-3 px-3 py-3 rounded-xl transition-colors ${
                isActive ? 'bg-emerald-500 text-white' : 'hover:bg-slate-800 hover:text-slate-100'
              } ${!isSidebarOpen && 'justify-center'}`}
              title={link.name}
            >
              <Icon size={20} />
              {isSidebarOpen && <span className="font-medium">{link.name}</span>}
            </Link>
          );
        })}
      </nav>

      {/* Bottom User & Logout Section */}
      <div className="p-4 border-t border-slate-800 space-y-2">
        {isSidebarOpen && user && (
          <div className="px-3 py-2 rounded-xl bg-slate-800/60 border border-slate-800 mb-1">
            <p className="text-sm font-semibold text-slate-100 truncate">{user.name}</p>
            <p className="text-xs text-slate-400 truncate">{user.email}</p>
          </div>
        )}
        <button
          type="button"
          onClick={onOpenTutorial}
          className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-slate-800 text-slate-300 hover:text-emerald-400 transition-colors ${
            !isSidebarOpen && 'justify-center'
          }`}
          title="App Tutorial"
        >
          <HelpCircle size={20} />
          {isSidebarOpen && <span className="font-medium">App Guide</span>}
        </button>
        <button
          type="button"
          onClick={handleLogout}
          className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-slate-800 hover:text-slate-100 transition-colors ${
            !isSidebarOpen && 'justify-center'
          }`}
          title="Logout"
        >
          <LogOut size={20} />
          {isSidebarOpen && <span className="font-medium">Logout</span>}
        </button>
      </div>
    </aside>
  );
}
