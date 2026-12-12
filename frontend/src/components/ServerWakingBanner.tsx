import { useEffect, useState } from 'react';
import { useServerHealth } from '../api/health';

const PATIENCE_MS = 2000;

/** Explains the wait while the free-tier server starts up (ADR-0010). */
export function ServerWakingBanner() {
  const { isSuccess: isAwake } = useServerHealth();
  const [isSlow, setIsSlow] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setIsSlow(true), PATIENCE_MS);
    return () => clearTimeout(timer);
  }, []);

  // The status region is always present: screen readers announce text that appears
  // inside one, but may miss a region that appears together with its text.
  return (
    <div role="status">
      {isSlow && !isAwake && (
        <p className="bg-ink px-4 py-3 text-center text-card">
          Waking up the server, this can take up to a minute.
        </p>
      )}
    </div>
  );
}
