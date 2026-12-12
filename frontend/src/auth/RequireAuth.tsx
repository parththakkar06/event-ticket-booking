import { Navigate, Outlet, useLocation } from 'react-router';
import { tokenStorage } from './tokenStorage';

/** Lets only logged-in users reach the routes inside it. */
export function RequireAuth() {
  const { pathname, search } = useLocation();
  if (tokenStorage.get()) return <Outlet />;
  return <Navigate to={`/login?next=${encodeURIComponent(pathname + search)}`} replace />;
}
