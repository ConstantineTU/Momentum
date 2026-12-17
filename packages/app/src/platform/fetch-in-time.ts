import type { Fetch } from "@momentum/core";

const timeLimit = 10_000;

/**
 * A `fetch` that gives up after ten seconds, so that a connection that hangs
 * counts as none. The signals can end it earlier.
 */
export const fetchInTime =
  (...signals: readonly AbortSignal[]): Fetch =>
  (address) =>
    fetch(address, {
      signal: AbortSignal.any([...signals, AbortSignal.timeout(timeLimit)]),
    });
