import type { PhotoCache } from "@momentum/core";
import { createMemoryPhotoCache } from "./memory-photo-cache.ts";

// A cache of its own, and no other is touched: the origin of the demo is shared
// with the other sites of the account on GitHub Pages.
const cacheName = "momentum:v1:photos";
const storedAtHeader = "momentum-stored-at";

async function openCache(): Promise<Cache | null> {
  try {
    return await caches.open(cacheName);
  } catch {
    // An insecure page has no Cache Storage, and some private windows refuse it.
    return null;
  }
}

/** When the picture was stored, or 0 for one of unknown age. */
async function storedAt(cache: Cache, request: Request): Promise<number> {
  const answer = await cache.match(request);
  return Number(answer?.headers.get(storedAtHeader)) || 0;
}

/**
 * Pictures in the Cache Storage of the browser, which every tab reads. Where
 * the browser keeps none for the page, they stay in this tab.
 */
export function createPhotoCache(): PhotoCache {
  const memory = createMemoryPhotoCache();
  let opened: Promise<Cache | null> | undefined;
  /** The cache, opened with the first need for it. */
  const cache = () => (opened ??= openCache());

  return {
    async put(address, picture) {
      const kept = await cache();
      if (!kept) return memory.put(address, picture);
      await kept.put(
        address,
        new Response(picture, {
          headers: {
            "content-type": picture.type,
            [storedAtHeader]: String(Date.now()),
          },
        }),
      );
      return true;
    },
    async get(address) {
      const kept = await cache();
      if (!kept) return memory.get(address);
      const answer = await kept.match(address);
      return answer ? answer.blob() : null;
    },
    async removeExcept(addresses, storedBefore) {
      const kept = await cache();
      if (!kept) return memory.removeExcept(addresses, storedBefore);
      // As the cache writes them.
      const claimed = addresses.map((address) => new URL(address).href);
      const requests = await kept.keys();
      await Promise.all(
        requests
          .filter(({ url }) => !claimed.includes(url))
          .map(async (request) => {
            if ((await storedAt(kept, request)) < storedBefore) {
              await kept.delete(request);
            }
          }),
      );
    },
  };
}
