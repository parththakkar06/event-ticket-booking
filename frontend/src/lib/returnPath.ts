/**
 * The page to open after logging in, taken from the `next` query parameter.
 *
 * Anyone can write that parameter into a link, so only a path inside this app is
 * accepted. Browsers read both `//host` and `/\host` as another site.
 */
export function returnPath(next: string | null): string {
  return next && /^\/(?![/\\])/.test(next) ? next : '/';
}
