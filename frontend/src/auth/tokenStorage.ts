/** Where the access token lives between page loads (ADR-0006). */
const KEY = 'access_token';

const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((listener) => listener());
}

export const tokenStorage = {
  get: () => localStorage.getItem(KEY),

  set: (token: string) => {
    localStorage.setItem(KEY, token);
    notify();
  },

  clear: () => {
    localStorage.removeItem(KEY);
    notify();
  },

  /**
   * Calls `listener` on every change and returns a function that stops it. Lets React
   * follow a token that the API client, which knows nothing of React, can clear.
   */
  subscribe: (listener: () => void) => {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  },
};
