import type { ReactNode } from 'react';
import { Link, Navigate, useLocation, useSearchParams } from 'react-router';
import { useAuth } from '../../auth/AuthProvider';
import { PageHeading } from '../../components/PageHeading';
import { returnPath } from '../../lib/returnPath';

const TAGLINE = 'Book seats for concerts, sports, theatre and conferences';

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
    <main className="mx-auto max-w-2xl px-4 py-8 sm:flex sm:min-h-dvh sm:flex-col sm:justify-center">
      <div className="mb-4 sm:hidden">
        <p className="text-title font-semibold condensed">Event Ticket Booking</p>
        <p className="mt-1 text-secondary">{TAGLINE}</p>
      </div>
      <div className="ticket-edge flex w-full">
        <div className="hidden w-52 shrink-0 flex-col justify-between rounded-l-ticket bg-ink p-6 text-card perforated-r sm:flex">
          <p className="text-title font-semibold condensed">Event Ticket Booking</p>
          <p>{TAGLINE}</p>
        </div>
        <div className="min-w-0 grow rounded-ticket bg-card p-5 sm:rounded-l-none sm:p-8 sm:perforated-l">
          <PageHeading className="mb-6">{title}</PageHeading>
          {children}
          <p className="mt-4 text-secondary">
            {alternative.question}{' '}
            <Link
              to={{ pathname: alternative.to, search }}
              className="inline-flex min-h-11 items-center font-medium text-ink underline underline-offset-4"
            >
              {alternative.label}
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}
