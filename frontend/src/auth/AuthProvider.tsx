import { createContext, useContext, useState, useSyncExternalStore, type ReactNode } from 'react';
import { tokenStorage } from './tokenStorage';

interface Auth {
  isLoggedIn: boolean;
  /** True after the user chose to log out, as opposed to their session ending. */
  hasLoggedOut: boolean;
  logOut: () => void;
}

const AuthContext = createContext<Auth | null>(null);

/** Keeps the app in step with the stored token, wherever it changes. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const token = useSyncExternalStore(tokenStorage.subscribe, tokenStorage.get);
  const [hasLoggedOut, setHasLoggedOut] = useState(false);

  function logOut() {
    setHasLoggedOut(true);
    tokenStorage.clear();
  }

  return (
    <AuthContext value={{ isLoggedIn: token !== null, hasLoggedOut, logOut }}>
      {children}
    </AuthContext>
  );
}

export function useAuth(): Auth {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error('useAuth must be used inside AuthProvider.');
  return auth;
}
