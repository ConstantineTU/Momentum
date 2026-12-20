import { describe, expect, test, vi } from "vitest";
import { createMemoryStorage } from "../testing/memory-storage.ts";
import { timesOfDay } from "../time/time-of-day.ts";
import {
  feedAddress,
  feedCacheKey,
  readCachedFeed,
  refreshFeed,
} from "./feed-client.ts";

const photo = (name: string) => ({
  author: { name },
  license: {
    name: "CC0 1.0",
    url: "https://creativecommons.org/publicdomain/zero/1.0/",
  },
  source: "https://commons.wikimedia.org/wiki/File:A.jpg",
  width: 5472,
  height: 3648,
  images: [{ width: 1920, url: "https://thumb.wikimedia.org/a.jpg" }],
});
const feedOf = (name: string) => ({
  version: 1,
  date: "2026-12-17",
  photos: Object.fromEntries(timesOfDay.map((time) => [time, [photo(name)]])),
});

const now = new Date("2026-12-17T12:00:00Z");
const hoursAgo = (hours: number) => now.getTime() - hours * 3_600_000;
/** A cache where some tab has left the feed. */
async function cacheWith(checkedAt: number, feed: unknown = feedOf("old")) {
  const { local } = createMemoryStorage();
  await local.write({
    [feedCacheKey]: { address: feedAddress, checkedAt, feed },
  });
  return local;
}
const answering = (body: unknown) =>
  vi.fn(async (address: string) => {
    void address;
    return { ok: true, status: 200, json: async () => body };
  });
const authorOf = (feed: Awaited<ReturnType<typeof readCachedFeed>>) =>
  feed?.photos.night[0]?.author.name;

test("a first run asks for the feed and keeps it", async () => {
  const { local } = createMemoryStorage();
  const fetch = answering(feedOf("new"));
  expect(await readCachedFeed(local)).toBeNull();

  await refreshFeed(local, fetch, now);

  expect(fetch.mock.calls).toEqual([[feedAddress]]);
  expect(authorOf(await readCachedFeed(local))).toBe("new");
});

test.each([
  { hours: 5.9, requests: 0, author: "old" },
  { hours: 6, requests: 1, author: "new" },
  // The clock has been set back.
  { hours: -1, requests: 1, author: "new" },
])("$hours hours after the last check", async ({ hours, requests, author }) => {
  const cache = await cacheWith(hoursAgo(hours));
  const fetch = answering(feedOf("new"));

  await refreshFeed(cache, fetch, now);
  await refreshFeed(cache, fetch, now);

  expect(fetch).toHaveBeenCalledTimes(requests);
  expect(authorOf(await readCachedFeed(cache))).toBe(author);
});

describe("the last good feed stays", () => {
  test.each([
    {
      problem: "another version",
      fetch: answering({ ...feedOf("new"), version: 2 }),
    },
    {
      problem: "no photo for some time of day",
      fetch: answering({ ...feedOf("new"), photos: {} }),
    },
    {
      problem: "a page about an error",
      fetch: vi.fn(async () => ({
        ok: false,
        status: 500,
        json: () => Promise.reject(new SyntaxError("<!doctype")),
      })),
    },
  ])("after $problem, for another six hours", async ({ fetch }) => {
    const cache = await cacheWith(hoursAgo(7));

    await refreshFeed(cache, fetch, now);
    await refreshFeed(cache, fetch, now);

    expect(authorOf(await readCachedFeed(cache))).toBe("old");
    expect(fetch).toHaveBeenCalledOnce();
  });

  test("when another tab has got it during a failure", async () => {
    const { local } = createMemoryStorage();
    const failure = async () => {
      await refreshFeed(local, answering(feedOf("new")), now);
      return {
        ok: false,
        status: 500,
        json: () => Promise.reject(new SyntaxError("<")),
      };
    };

    await refreshFeed(local, failure, now);

    expect(authorOf(await readCachedFeed(local))).toBe("new");
  });

  test("without a network, and the next tab asks again", async () => {
    const cache = await cacheWith(hoursAgo(7));
    const offline = () => Promise.reject(new TypeError("Failed to fetch"));

    await expect(refreshFeed(cache, offline, now)).rejects.toThrow();
    expect(authorOf(await readCachedFeed(cache))).toBe("old");

    await refreshFeed(cache, answering(feedOf("new")), now);
    expect(authorOf(await readCachedFeed(cache))).toBe("new");
  });
});

test("a feed is checked again when it is read", async () => {
  const strange = {
    ...photo("strange"),
    images: [{ width: 1920, url: "https://example.com/a.jpg" }],
  };
  const feed = feedOf("good");
  const cache = await cacheWith(hoursAgo(1), {
    ...feed,
    photos: { ...feed.photos, night: [strange, photo("good")] },
  });

  expect((await readCachedFeed(cache))!.photos.night).toEqual([photo("good")]);
});

test("a kept feed is taken without kinds, as before, and with them", async () => {
  const feed = feedOf("photographer");
  const painting = {
    ...photo("painter"),
    kind: "painting",
    institution: "Rijksmuseum",
  };
  const withKinds = {
    ...feed,
    photos: { ...feed.photos, night: [painting, photo("photographer")] },
  };

  expect(await readCachedFeed(await cacheWith(hoursAgo(1), feed))).toEqual(
    feed,
  );
  expect(
    await readCachedFeed(await cacheWith(hoursAgo(1), withKinds)),
  ).toStrictEqual(withKinds);
});

test("a feed from another address is not this one", async () => {
  const { local } = createMemoryStorage();
  await local.write({
    [feedCacheKey]: {
      address: "https://example.com/feed.json",
      checkedAt: hoursAgo(1),
      feed: feedOf("foreign"),
    },
  });
  const fetch = answering(feedOf("new"));

  expect(await readCachedFeed(local)).toBeNull();
  await refreshFeed(local, fetch, now);
  expect(fetch).toHaveBeenCalledOnce();
});
