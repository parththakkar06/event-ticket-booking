import { useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { tokenStorage } from './tokenStorage';

interface Auth {
  isLoggedIn: boolean;
  /** True after the user chose to log out, as opposed to their session ending. */
  hasLoggedOut: boolean;
  logIn: (token: string) => void;
  logOut: () => void;
}

const AuthContext = createContext<Auth | null>(null);

/** Keeps the app in step with the stored token, wherever it changes. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const token = useSyncExternalStore(tokenStorage.subscribe, tokenStorage.get);
  const [hasLoggedOut, setHasLoggedOut] = useState(false);

  // Everything cached was fetched for the old token's user, so it goes with the token.
  const queryClient = useQueryClient();
  useEffect(() => tokenStorage.subscribe(() => queryClient.clear()), [queryClient]);

  function logIn(newToken: string) {
    setHasLoggedOut(false);
    tokenStorage.set(newToken);
  }

  function logOut() {
    setHasLoggedOut(true);
    tokenStorage.clear();
  }

  return (
    <AuthContext value={{ isLoggedIn: token !== null, hasLoggedOut, logIn, logOut }}>
      {children}
    </AuthContext>
  );
}

export function useAuth(): Auth {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error('useAuth must be used inside AuthProvider.');
  return auth;
}
