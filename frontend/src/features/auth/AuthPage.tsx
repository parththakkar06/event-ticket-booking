import type { ReactNode } from 'react';
import { Link, Navigate, useLocation, useSearchParams } from 'react-router';
import { useAuth } from '../../auth/AuthProvider';
import { returnPath } from '../../lib/returnPath';

interface AuthPageProps {
  title: string;
  /** The way to the other page, for someone who opened the wrong one. */
  alternative: { question: string; to: string; label: string };
  children: ReactNode;
}

/**
 * The frame shared by the login and registration pages. It sends anyone who is logged in
 * to the page they wanted, which is also how both forms move on after succeeding.
 */
export function AuthPage({ title, alternative, children }: AuthPageProps) {
  const { isLoggedIn } = useAuth();
  const [searchParams] = useSearchParams();
  const { search } = useLocation();

  if (isLoggedIn) return <Navigate to={returnPath(searchParams.get('next'))} replace />;

  return (
    <main>
      <h1>{title}</h1>
      {children}
      <p>
        {alternative.question}{' '}
        <Link to={{ pathname: alternative.to, search }}>{alternative.label}</Link>
      </p>
    </main>
  );
}
