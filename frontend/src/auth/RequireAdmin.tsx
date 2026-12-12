import { Link, Outlet } from 'react-router';
import { useMe } from '../api/auth';
import { errorMessage } from '../api/errorMessage';
import { buttonStyles } from '../components/buttonStyles';
import { MessagePage } from '../components/MessagePage';

/** Lets only admins reach the routes inside it. The server enforces the role regardless. */
export function RequireAdmin() {
  const { data: user, isPending, error, refetch } = useMe();

  if (isPending)
    return (
      <p role="status" className="px-4 py-16 text-center text-secondary">
        Checking your access…
      </p>
    );
  if (error) {
    return (
      <MessagePage title="We couldn’t check your access" message={errorMessage(error)}>
        <button type="button" className={buttonStyles.primary} onClick={() => void refetch()}>
          Try again
        </button>
      </MessagePage>
    );
  }
  if (user.role === 'admin') return <Outlet />;
  return (
    <MessagePage title="Admins only" message="Your account can’t manage events.">
      <Link to="/" className={buttonStyles.primary}>
        Browse events
      </Link>
    </MessagePage>
  );
}
