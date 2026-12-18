import type { Fetch } from "@momentum/core";

const timeLimit = 10_000;

/**
 * A `fetch` that gives up after the time limit, so that a connection that hangs
 * counts as none. The signals can end it earlier.
 */
export const fetchWithin =
  (limit: number, ...signals: readonly AbortSignal[]): Fetch =>
  (address) =>
    fetch(address, {
      signal: AbortSignal.any([...signals, AbortSignal.timeout(limit)]),
    });

/** A `fetch` that gives up after ten seconds. */
export const fetchInTime = (...signals: readonly AbortSignal[]): Fetch =>
  fetchWithin(timeLimit, ...signals);
