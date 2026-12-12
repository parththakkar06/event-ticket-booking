import { Link, Outlet } from 'react-router';
import { useMe } from '../api/auth';
import { errorMessage } from '../api/errorMessage';
import { MessagePage } from '../components/MessagePage';

/** Lets only admins reach the routes inside it. The server enforces the role regardless. */
export function RequireAdmin() {
  const { data: user, isPending, error, refetch } = useMe();

  if (isPending) return <p role="status">Checking your access…</p>;
  if (error) {
    return (
      <MessagePage title="We couldn’t check your access" message={errorMessage(error)}>
        <button type="button" onClick={() => void refetch()}>
          Try again
        </button>
      </MessagePage>
    );
  }
  if (user.role === 'admin') return <Outlet />;
  return (
    <MessagePage title="Admins only" message="Your account can’t manage events.">
      <Link to="/">Browse events</Link>
    </MessagePage>
  );
}
