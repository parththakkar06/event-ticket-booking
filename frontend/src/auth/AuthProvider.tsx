import { createContext, useContext, useSyncExternalStore, type ReactNode } from 'react';
import { tokenStorage } from './tokenStorage';

interface Auth {
  isLoggedIn: boolean;
}

const AuthContext = createContext<Auth | null>(null);

/** Keeps the app in step with the stored token, wherever it changes. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const token = useSyncExternalStore(tokenStorage.subscribe, tokenStorage.get);

  return <AuthContext value={{ isLoggedIn: token !== null }}>{children}</AuthContext>;
}

export function useAuth(): Auth {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error('useAuth must be used inside AuthProvider.');
  return auth;
}
