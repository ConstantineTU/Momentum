import type { SingleRecord } from "../storage/store.ts";
import { z } from "../zod.ts";

// Keys and stored values are permanent. To change what a record accepts, add a
// migration to it.
const record = <Data>(
  name: string,
  data: z.ZodType<Data>,
  fallback: Data,
): SingleRecord<Data> => ({
  key: `player/${name}`,
  data,
  fallback,
  migrations: [],
});

/**
 * What the player keeps on this device. Whether it is muted is not kept, as in
 * the version of 2021.
 */
export const playerRecords = {
  /** The ID of a track of the package or of the user, null for the first one. */
  track: record("track", z.string().max(100).nullable(), null),
  /** How far into that track, in seconds. */
  position: record("position", z.number().min(0), 0),
  volume: record("volume", z.number().min(0).max(1), 0.25),
};

/** "3:05", or "1:02:09" for an hour or more. */
export function formatPlayTime(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds));
  const [hours, minutes, rest] = [
    Math.floor(whole / 3600),
    Math.floor(whole / 60) % 60,
    whole % 60,
  ];
  const twoDigits = (value: number) => String(value).padStart(2, "0");
  return hours > 0
    ? `${hours}:${twoDigits(minutes)}:${twoDigits(rest)}`
    : `${minutes}:${twoDigits(rest)}`;
}
