import type { ReactNode } from 'react';
import { PageHeading } from './PageHeading';

interface MessagePageProps {
  /** h2 when the message fills part of a page that has its own h1. */
  heading?: 'h1' | 'h2';
  title: string;
  message: string;
  /** What the user can do next, unless the page already offers it: a link or a button. */
  children?: ReactNode;
}

/** Explains why there is nothing to show, such as an error, and offers the next step. */
export function MessagePage({ heading = 'h1', title, message, children }: MessagePageProps) {
  return (
    <section className={heading === 'h1' ? 'mx-auto max-w-lg px-4 py-16' : 'max-w-lg py-8'}>
      {heading === 'h1' ? (
        <PageHeading>{title}</PageHeading>
      ) : (
        <h2 className="text-title font-semibold condensed">{title}</h2>
      )}
      <p className="mt-2 wrap-anywhere text-secondary">{message}</p>
      {children && <div className="mt-6">{children}</div>}
    </section>
  );
}
