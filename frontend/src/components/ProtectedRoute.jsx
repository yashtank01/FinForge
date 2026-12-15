import { Navigate, Outlet } from 'react-router-dom';
import { clearUserSession, getStoredUser } from '../lib/api';

/**
 * Redirects unauthenticated visitors away from protected user pages.
 */
export default function ProtectedRoute() {
  const token = sessionStorage.getItem('token');
  const user = getStoredUser();

  if (!token || !user?.id) {
    clearUserSession();
    return <Navigate to="/auth" replace />;
  }

  return <Outlet />;
}
