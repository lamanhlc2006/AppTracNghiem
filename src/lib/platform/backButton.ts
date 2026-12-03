import { useEffect, useRef } from 'react';

export type BackHandler = () => boolean;

const backHandlers: BackHandler[] = [];

/**
 * Push a LIFO back-button handler. Return `true` from the handler to consume the
 * back event and stop lower-priority handlers or route navigation.
 */
export function registerBackHandler(handler: BackHandler): () => void {
  backHandlers.push(handler);
  return () => {
    const idx = backHandlers.lastIndexOf(handler);
    if (idx !== -1) {
      backHandlers.splice(idx, 1);
    }
  };
}

/** Run registered handlers from top of stack down until one returns `true`. */
export function runRegisteredBackHandlers(): boolean {
  for (let i = backHandlers.length - 1; i >= 0; i -= 1) {
    const handler = backHandlers[i];
    if (handler && handler()) {
      return true;
    }
  }
  return false;
}

/** Register a React component's back-button handler while `active` is true. */
export function useBackHandler(active: boolean, handler: BackHandler): void {
  const handlerRef = useRef(handler);
  useEffect(() => {
    handlerRef.current = handler;
  }, [handler]);

  useEffect(() => {
    if (!active) {
      return;
    }
    return registerBackHandler(() => handlerRef.current());
  }, [active]);
}
