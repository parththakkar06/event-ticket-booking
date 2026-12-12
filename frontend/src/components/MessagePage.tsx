import type { ReactNode } from 'react';

interface MessagePageProps {
  title: string;
  message: string;
  /** What the user can do next: a link or a button. */
  children: ReactNode;
}

/** A page that only explains something, such as an error, and offers the next step. */
export function MessagePage({ title, message, children }: MessagePageProps) {
  return (
    <section className="mx-auto max-w-lg px-4 py-16">
      <h1 className="text-heading font-semibold condensed">{title}</h1>
      <p className="mt-2 mb-6 text-secondary">{message}</p>
      {children}
    </section>
  );
}
