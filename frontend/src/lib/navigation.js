import {
  LayoutDashboard,
  Receipt,
  Activity,
  Target,
  PiggyBank,
  PieChart,
  Sparkles,
} from 'lucide-react';

export const NAV_LINKS = [
  { name: 'Dashboard', shortName: 'Home', path: '/dashboard', icon: LayoutDashboard },
  { name: 'Transactions', shortName: 'Ledger', path: '/transactions', icon: Receipt },
  { name: 'Budgets', shortName: 'Budget', path: '/budgets', icon: PiggyBank },
  { name: 'Analytics', shortName: 'Stats', path: '/analytics', icon: PieChart },
  { name: 'Goals', shortName: 'Goals', path: '/goals', icon: Target },
  { name: 'Habits', shortName: 'Habits', path: '/habits', icon: Activity },
  { name: 'AI Coach', shortName: 'AI', path: '/ai-coach', icon: Sparkles },
];
