import { useSyncExternalStore } from "react";

const listeners = new Set<() => void>();
let timer: ReturnType<typeof setTimeout>;

/** Waits for the start of the next second, so the page never lags behind. */
function scheduleTick(): void {
  timer = setTimeout(
    () => {
      scheduleTick();
      for (const listener of listeners) listener();
    },
    1000 - (Date.now() % 1000),
  );
}

/** One timer serves the whole page, and only while something listens. */
function subscribe(listener: () => void): () => void {
  if (listeners.size === 0) scheduleTick();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) clearTimeout(timer);
  };
}

/**
 * What `read` makes of the current time, up to date to the second. It has to be
 * a plain value, because the component redraws only when that value changes.
 */
export const useTime = <Value extends string | number | boolean>(
  read: (now: Date) => Value,
): Value => useSyncExternalStore(subscribe, () => read(new Date()));
