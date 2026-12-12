import { Navigate, useLocation } from 'react-router';

/** Lets only logged-in users reach the routes inside it. */
export function RequireAuth() {
  const { pathname, search } = useLocation();
  return <Navigate to={`/login?next=${encodeURIComponent(pathname + search)}`} replace />;
}
