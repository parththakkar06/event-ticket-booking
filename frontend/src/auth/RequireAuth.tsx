import { Navigate, Outlet, useLocation } from 'react-router';
import { useAuth } from './AuthProvider';

/** Lets only logged-in users reach the routes inside it. */
export function RequireAuth() {
  const { isLoggedIn, hasLoggedOut } = useAuth();
  const { pathname, search } = useLocation();
  if (isLoggedIn) return <Outlet />;
  // No return path after a logout: the next person to log in may be someone else.
  if (hasLoggedOut) return <Navigate to="/login" replace />;
  return <Navigate to={`/login?next=${encodeURIComponent(pathname + search)}`} replace />;
}
