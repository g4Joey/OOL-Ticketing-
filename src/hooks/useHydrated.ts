import { useSyncExternalStore } from "react";

const noop = () => () => {};

/**
 * False during server render and hydration, true once React is interactive.
 * Use it to hide controls that do nothing until JavaScript loads, so a tap on
 * a slow connection is never silently ignored.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(noop, () => true, () => false);
}
