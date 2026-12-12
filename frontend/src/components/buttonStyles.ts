const BASE =
  'inline-flex min-h-11 items-center justify-center rounded-control px-5 py-2 text-body font-medium transition-colors disabled:border-transparent disabled:bg-raised disabled:text-secondary';

/** Shared by buttons and by links that look like one. At least 44px tall, for touch. */
export const buttonStyles = {
  primary: `${BASE} bg-ink text-card hover:bg-ink-hover`,
  secondary: `${BASE} border border-field bg-card text-ink hover:bg-raised`,
};
