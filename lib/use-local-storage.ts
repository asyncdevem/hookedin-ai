'use client';

import { useSyncExternalStore } from 'react';

function subscribe(onChange: () => void) {
  window.addEventListener('storage', onChange);
  return () => window.removeEventListener('storage', onChange);
}

/**
 * Reads a localStorage value during render (re-read on every render and on
 * cross-tab storage events). Returns `undefined` on the server and during
 * hydration, so callers can tell "not known yet" apart from "missing" (null).
 */
export function useLocalStorageValue(key: string): string | null | undefined {
  return useSyncExternalStore(
    subscribe,
    () => localStorage.getItem(key),
    () => undefined
  );
}
