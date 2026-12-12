import { useEffect, useState } from 'react';

const EVERY_MS = 30_000;

/** The current time, updated every 30 seconds, for things that change by themselves. */
export function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), EVERY_MS);
    return () => clearInterval(timer);
  }, []);
  return now;
}
