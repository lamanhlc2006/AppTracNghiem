import { useEffect, useState } from 'react';

/** Increment a counter whenever the window regains focus or the document becomes visible. */
export function useFocusRefreshTick(): number {
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const bump = () => setTick((n) => n + 1);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        bump();
      }
    };
    window.addEventListener('focus', bump);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('focus', bump);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  return tick;
}
