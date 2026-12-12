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
    <section>
      <h1>{title}</h1>
      <p>{message}</p>
      {children}
    </section>
  );
}
