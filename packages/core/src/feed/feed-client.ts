import type { Fetch } from "../ports/fetch.ts";
import type { StorageArea } from "../ports/storage.ts";
import { z } from "../zod.ts";
import { type Feed, readFeed } from "./feed-schema.ts";

/** Every installed copy asks here, so the address is permanent. */
export const feedAddress =
  "https://constantinetu.github.io/Momentum/feed/v1/feed.json";

/** Where all tabs keep the last good feed. */
export const feedCacheKey = "cache/feed";

const pause = 6 * 3_600_000;

const cacheSchema = z.object({
  /** Where the feed is from: one from elsewhere is not this one. */
  address: z.literal(feedAddress),
  /** When a tab last got an answer, in milliseconds since 1970. */
  checkedAt: z.int(),
  feed: z.unknown(),
});

async function readCache(cache: StorageArea) {
  const { [feedCacheKey]: stored } = await cache.read([feedCacheKey]);
  return cacheSchema.safeParse(stored).data ?? null;
}

/** The last good feed, checked like a new one. */
export async function readCachedFeed(cache: StorageArea): Promise<Feed | null> {
  return readFeed((await readCache(cache))?.feed);
}

/**
 * Puts the current feed into the cache, unless a tab has asked for it in the
 * last six hours. One that cannot be used never replaces a good one. Rejects
 * without a network, and then the next tab asks again.
 */
export async function refreshFeed(
  cache: StorageArea,
  fetch: Fetch,
  now: Date,
): Promise<void> {
  const known = await readCache(cache);
  const age = known ? now.getTime() - known.checkedAt : pause;
  if (age >= 0 && age < pause) return;

  const answer = await fetch(feedAddress);
  // A page about an error is no feed either. Another tab may have had more luck
  // in the meantime.
  const feed =
    readFeed(await answer.json().catch(() => null)) ??
    (await readCache(cache))?.feed ??
    null;
  await cache.write({
    [feedCacheKey]: { address: feedAddress, checkedAt: now.getTime(), feed },
  });
}
