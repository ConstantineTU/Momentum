import { type PoolPhoto, poolPhotoKey } from "./pool.ts";

/**
 * A random photo of the set, other than the one on the screen, those prepared
 * already and those shown lately. Lately means the newest records of the
 * history, but at most half the set. When nothing else is left, those shown
 * lately come back, but the one on the screen never does.
 */
export function pickNewPhoto(
  pool: readonly PoolPhoto[],
  {
    shown,
    prepared,
    history,
  }: {
    /** The key of the photo on the screen, if there is one. */
    readonly shown: string | undefined;
    readonly prepared: readonly string[];
    /** The keys of the history, the newest first. */
    readonly history: readonly string[];
  },
): PoolPhoto | undefined {
  const recent = history.slice(0, Math.floor(pool.length / 2));
  const others = pool.filter((photo) => {
    const key = poolPhotoKey(photo);
    return key !== shown && !prepared.includes(key);
  });
  const fresh = others.filter((photo) => !recent.includes(poolPhotoKey(photo)));
  const choice = fresh.length > 0 ? fresh : others;
  return choice[Math.floor(Math.random() * choice.length)];
}
