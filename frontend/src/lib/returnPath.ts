/**
 * The page to open after logging in, taken from the `next` query parameter.
 *
 * Anyone can write that parameter into a link, so only a path inside this app is
 * accepted. The browser's own URL parser decides, because it has surprising rules:
 * `//host`, `/\host` and even `/<tab>/host` all mean another site.
 */
export function returnPath(next: string | null): string {
  if (!next?.startsWith('/')) return '/';
  const url = new URL(next, window.location.origin);
  return url.origin === window.location.origin ? url.pathname + url.search : '/';
}
