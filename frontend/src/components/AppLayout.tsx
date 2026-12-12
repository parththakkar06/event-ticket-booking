import { Outlet } from 'react-router';
import { useMe } from '../api/auth';

/** The header and main area around every page that needs a login. */
export function AppLayout() {
  const { data: user } = useMe();

  return (
    <>
      <header>{user?.name}</header>
      <main>
        <Outlet />
      </main>
    </>
  );
}
