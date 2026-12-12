import { NavLink, Outlet } from 'react-router';
import { useMe } from '../api/auth';
import { useAuth } from '../auth/AuthProvider';
import { ToastProvider } from './Toast';

const NAV_LINK =
  'flex min-h-11 items-center border-b-2 border-transparent whitespace-nowrap text-secondary transition-colors hover:text-ink aria-[current=page]:border-ink aria-[current=page]:text-ink';

/** The header and main area around every page that needs a login. */
export function AppLayout() {
  const { logOut } = useAuth();
  const { data: user } = useMe();

  return (
    <ToastProvider>
      <header className="border-b border-hairline bg-card">
        {/* On phones the links take their own row under the name and Log out. */}
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 px-4 sm:px-8">
          <span className="text-title font-semibold condensed">Event Ticket Booking</span>
          <nav
            aria-label="Main"
            className="order-last flex w-full gap-6 text-body font-medium sm:order-none sm:w-auto"
          >
            <NavLink to="/" end className={NAV_LINK}>
              Events
            </NavLink>
            <NavLink to="/bookings" className={NAV_LINK}>
              My bookings
            </NavLink>
            {user?.role === 'admin' && (
              <NavLink to="/admin/events" className={NAV_LINK}>
                Manage events
              </NavLink>
            )}
          </nav>
          <div className="ml-auto flex min-w-0 items-center gap-4">
            <span className="hidden max-w-48 truncate text-secondary sm:block">{user?.name}</span>
            <button
              type="button"
              className="min-h-11 font-medium underline-offset-4 hover:underline"
              onClick={logOut}
            >
              Log out
            </button>
          </div>
        </div>
      </header>
      {/* The extra room below lets everything scroll clear of a toast. */}
      <main className="mx-auto max-w-7xl px-4 pt-8 pb-28 sm:px-8">
        <Outlet />
      </main>
    </ToastProvider>
  );
}
