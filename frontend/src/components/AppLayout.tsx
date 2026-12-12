import { NavLink, Outlet } from 'react-router';
import { useMe } from '../api/auth';
import { useAuth } from '../auth/AuthProvider';

/** The header and main area around every page that needs a login. */
export function AppLayout() {
  const { logOut } = useAuth();
  const { data: user } = useMe();

  return (
    <>
      <header>
        <nav aria-label="Main">
          <NavLink to="/" end>
            Events
          </NavLink>
          <NavLink to="/bookings">My bookings</NavLink>
          {user?.role === 'admin' && <NavLink to="/admin/events">Manage events</NavLink>}
        </nav>
        <span>{user?.name}</span>
        <button type="button" onClick={logOut}>
          Log out
        </button>
      </header>
      <main>
        <Outlet />
      </main>
    </>
  );
}
