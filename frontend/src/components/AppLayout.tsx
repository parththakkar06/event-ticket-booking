import { Outlet } from 'react-router';
import { useMe } from '../api/auth';
import { useAuth } from '../auth/AuthProvider';

/** The header and main area around every page that needs a login. */
export function AppLayout() {
  const { logOut } = useAuth();
  const { data: user } = useMe();

  return (
    <>
      <header>
        {user?.name}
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
