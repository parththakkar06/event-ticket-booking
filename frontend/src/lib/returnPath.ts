/** The page to open after logging in, taken from the `next` query parameter. */
export function returnPath(next: string | null): string {
  return next ?? '/';
}
