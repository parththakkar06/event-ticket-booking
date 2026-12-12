import { createContext, useContext, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router';

const HasNavigated = createContext(false);

/** Whether the user has moved inside the app since it was opened. */
export const useHasNavigated = () => useContext(HasNavigated);

export function NavigationTracker({ children }: { children: ReactNode }) {
  const { key } = useLocation();
  const [firstKey] = useState(key);
  const [hasNavigated, setHasNavigated] = useState(false);
  // Stays true, also after going back to the first page.
  if (key !== firstKey && !hasNavigated) setHasNavigated(true);

  return <HasNavigated value={hasNavigated}>{children}</HasNavigated>;
}
