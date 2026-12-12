import { Link, Outlet } from 'react-router';
import { useMe } from '../api/auth';
import { MessagePage } from '../components/MessagePage';

/** Lets only admins reach the routes inside it. The server enforces the role regardless. */
export function RequireAdmin() {
  const { data: user } = useMe();
  if (!user) return null;
  if (user.role === 'admin') return <Outlet />;
  return (
    <MessagePage title="Admins only" message="Your account can’t manage events.">
      <Link to="/">Browse events</Link>
    </MessagePage>
  );
}
