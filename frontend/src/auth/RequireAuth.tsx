import { Navigate, Outlet, useLocation } from 'react-router';
import { useAuth } from './AuthProvider';

/** Lets only logged-in users reach the routes inside it. */
export function RequireAuth() {
  const { isLoggedIn } = useAuth();
  const { pathname, search } = useLocation();
  if (isLoggedIn) return <Outlet />;
  return <Navigate to={`/login?next=${encodeURIComponent(pathname + search)}`} replace />;
}
