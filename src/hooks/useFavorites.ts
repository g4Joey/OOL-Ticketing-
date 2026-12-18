"use client";

import { useCallback, useSyncExternalStore } from "react";
import { parseFavorites, toggleFavorite } from "@/lib/domain/favorites";

const KEY = "vibepass:favorites";
const listeners = new Set<() => void>();
let cache: { raw: string | null; list: string[] } = { raw: null, list: [] };

function read(): string[] {
  const raw = window.localStorage.getItem(KEY);
  if (raw !== cache.raw) cache = { raw, list: parseFavorites(raw) };
  return cache.list;
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => e.key === KEY && cb();
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

const EMPTY: string[] = [];

/** Saved events, kept on-device (works offline and signed-out). */
export function useFavorites() {
  const favorites = useSyncExternalStore(subscribe, read, () => EMPTY);
  const toggle = useCallback((id: string) => {
    const next = toggleFavorite(read(), id);
    window.localStorage.setItem(KEY, JSON.stringify(next));
    listeners.forEach((l) => l());
    return next.includes(id);
  }, []);
  return { favorites, isFavorite: (id: string) => favorites.includes(id), toggle };
}
