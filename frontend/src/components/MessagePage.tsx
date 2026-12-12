import type { ReactNode } from 'react';

interface MessagePageProps {
  /** h2 when the message fills part of a page that has its own h1. */
  heading?: 'h1' | 'h2';
  title: string;
  message: string;
  /** What the user can do next: a link or a button. */
  children: ReactNode;
}

/** Explains why there is nothing to show, such as an error, and offers the next step. */
export function MessagePage({
  heading: Heading = 'h1',
  title,
  message,
  children,
}: MessagePageProps) {
  return (
    <section className="mx-auto max-w-lg px-4 py-16">
      <Heading className="text-heading font-semibold condensed">{title}</Heading>
      <p className="mt-2 mb-6 text-secondary">{message}</p>
      {children}
    </section>
  );
}
