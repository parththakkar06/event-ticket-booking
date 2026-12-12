/** Where the access token lives between page loads (ADR-0006). */
const KEY = 'access_token';

export const tokenStorage = {
  get: () => localStorage.getItem(KEY),
  set: (token: string) => localStorage.setItem(KEY, token),
  clear: () => localStorage.removeItem(KEY),
};
