import {
  findPrepared,
  type Photo,
  type PhotoCache,
  photoPool,
  poolPhotoKey,
  readPrepared,
  removePrepared,
  type StorageArea,
} from "@momentum/core";
import { createMemoryStorage } from "@momentum/core/testing";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { createMemoryPhotoCache } from "../../platform/memory-photo-cache.ts";
import { createPhotoCache } from "../../platform/photo-cache.ts";
import { createTestFiles } from "../../testing/test-files.ts";
import { preparePhotos } from "./prepare.ts";

const times = ["night", "morning", "afternoon", "evening"] as const;

const photo = (name: string): Photo => ({
  author: { name },
  license: {
    name: "CC BY-SA 4.0",
    url: "https://creativecommons.org/licenses/by-sa/4.0/",
  },
  source: `https://commons.wikimedia.org/wiki/File:${name.replace(" ", "_")}.jpg`,
  width: 6000,
  height: 4000,
  images: [1280, 1920, 3840].map((width) => ({
    width,
    url: `https://thumb.wikimedia.org/${width}px-${name.replace(" ", "-")}.jpg`,
  })),
});
/** Three photos for every time of day: "night 1", "night 2" and so on. */
const feed = {
  version: 1,
  date: "2026-12-20",
  photos: Object.fromEntries(
    times.map((time) => [
      time,
      [1, 2, 3].map((number) => photo(`${time} ${number}`)),
    ]),
  ),
};
const feedSources = Object.values(feed.photos)
  .flat()
  .map(({ source }) => source);
const storeFeed = (cache: StorageArea) =>
  cache.write({
    "cache/feed": {
      address: "https://constantinetu.github.io/Momentum/feed/v1/feed.json",
      checkedAt: Date.now(),
      feed,
    },
  });
const fromFlickr: Photo = {
  ...photo("flickr"),
  source: "https://www.flickr.com/photos/somebody/1",
  images: [{ width: 4000, url: "https://live.staticflickr.com/1/flickr.jpg" }],
};

const ofFeed = {
  source: "feed",
  tags: "",
  ownPhotos: [],
  foundPhotos: [],
} as const;
const prepare = (
  cache: StorageArea,
  photos: PhotoCache,
  options: Partial<Parameters<typeof preparePhotos>[0]> = {},
) =>
  preparePhotos({
    cache,
    photos,
    isPrivate: false,
    choice: ofFeed,
    feedChecked: Promise.resolve(),
    shown: undefined,
    history: [],
    ...options,
  });
const entriesOf = async (cache: StorageArea) => [
  ...(await readPrepared(cache)).values(),
];
const sourceOf = ({ photo: prepared }: { readonly photo: unknown }) =>
  (prepared as { credit?: Photo }).credit?.source;

/** The answers of the network: the bytes of a picture are its address. */
const answer = (url: string) => ({
  ok: true,
  status: 200,
  blob: async () => new Blob([url], { type: "image/jpeg" }),
});
const loaded: string[] = [];
class FakeImage {
  naturalWidth = 4000;
  onload = () => {};
  onerror = () => {};
  readonly decode = () => Promise.resolve();
  set src(url: string) {
    loaded.push(url);
    queueMicrotask(() => this.onload());
  }
}

/** Cache Storage, which happy-dom lacks. */
function fakeCacheStorage() {
  const named = new Map<string, Map<string, Response>>();
  const urlOf = (request: RequestInfo) =>
    new URL(typeof request === "string" ? request : request.url).href;
  const open = async (name: string) => {
    const responses = named.get(name) ?? new Map<string, Response>();
    named.set(name, responses);
    return {
      put: async (request: RequestInfo, response: Response) =>
        void responses.set(urlOf(request), response),
      match: async (request: RequestInfo) =>
        responses.get(urlOf(request))?.clone(),
      keys: async () => [...responses.keys()].map((url) => new Request(url)),
      delete: async (request: RequestInfo) => responses.delete(urlOf(request)),
    };
  };
  vi.stubGlobal("caches", { open });
  return named;
}

let cache: StorageArea;
let download: ReturnType<typeof vi.fn>;

beforeEach(async () => {
  vi.useFakeTimers({ now: new Date(2026, 11, 20, 17, 30), toFake: ["Date"] });
  vi.stubGlobal("Image", FakeImage);
  download = vi.fn(async (url: string) => answer(url));
  vi.stubGlobal("fetch", download);
  loaded.length = 0;
  cache = createMemoryStorage().local;
  await storeFeed(cache);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

test("a photo shown at 17:30 prepares two of the afternoon and one of the evening", async () => {
  await prepare(cache, createMemoryPhotoCache());

  const entries = await entriesOf(cache);
  expect(entries.map(({ time }) => time).sort()).toEqual([
    "afternoon",
    "afternoon",
    "evening",
  ]);
  expect(new Set(entries.map(sourceOf)).size).toBe(3);
});

test("the bytes of a copy of Wikimedia wait under its address", async () => {
  fakeCacheStorage();
  const photos = createPhotoCache();

  await prepare(cache, photos);

  const [entry] = await entriesOf(cache);
  expect(entry).toMatchObject({ isCached: true });
  const copy = (entry as { readonly copy: string }).copy;
  expect(copy).toMatch(/^https:\/\/thumb\.wikimedia\.org\//);
  expect(await (await photos.get(copy))?.text()).toBe(copy);
  expect(loaded).toEqual([]);
});

test("a picture of another site is only loaded, and its bytes are not kept", async () => {
  await prepare(cache, createMemoryPhotoCache(), {
    choice: {
      ...ofFeed,
      source: "openverse",
      tags: "a",
      foundPhotos: [fromFlickr],
    },
  });

  expect(await entriesOf(cache)).toEqual([
    expect.objectContaining({
      copy: "https://live.staticflickr.com/1/flickr.jpg",
      isCached: false,
    }),
  ]);
  expect(loaded).toEqual(["https://live.staticflickr.com/1/flickr.jpg"]);
  expect(download).not.toHaveBeenCalled();
});

test.each([
  {
    failure: "404",
    fetch: async () => ({
      ok: false,
      status: 404,
      blob: async () => new Blob(["Not found"]),
    }),
  },
  {
    failure: "no network",
    fetch: () => Promise.reject(new TypeError("Failed to fetch")),
  },
])("after $failure nothing is prepared", async ({ fetch }) => {
  vi.stubGlobal("fetch", fetch);

  await expect(prepare(cache, createMemoryPhotoCache())).resolves.toBe(
    undefined,
  );

  expect(await entriesOf(cache)).toEqual([]);
});

test("photos for the tags come from those found, and Openverse is not asked", async () => {
  const found = [photo("lake 1"), photo("lake 2"), photo("lake 3")];

  await prepare(cache, createMemoryPhotoCache(), {
    choice: {
      ...ofFeed,
      source: "openverse",
      tags: "lake",
      foundPhotos: found,
    },
  });

  const entries = await entriesOf(cache);
  expect(entries).toHaveLength(2);
  for (const entry of entries) {
    expect(entry).toMatchObject({ time: "any", photo: { isFound: true } });
    expect(found.map(({ source }) => source)).toContain(sourceOf(entry));
  }
  for (const [address] of download.mock.calls) {
    expect(address).toMatch(/^https:\/\/thumb\.wikimedia\.org\//);
  }
});

test("without own photos the feed stands in, until the first own photo comes", async () => {
  const photos = createMemoryPhotoCache();
  const files = createTestFiles();
  const own = { ...ofFeed, source: "own-photos" } as const;
  await prepare(cache, photos, { choice: own });
  expect((await entriesOf(cache)).map(({ isSpare }) => isSpare)).toEqual([
    true,
    true,
    true,
  ]);

  await files.add(
    { id: "first", kind: "photo", name: "first.jpg", size: 5, createdAt: 1 },
    new Blob(["first"]),
  );
  const withPhoto = { ...own, ownPhotos: ["first"] };
  await prepare(cache, photos, { choice: withPhoto });

  const next = await findPrepared(
    { cache, photos, files },
    photoPool({ ...withPhoto, feed: null }, "afternoon"),
    "afternoon",
  );
  expect(next?.entry.photo).toEqual({ from: "own", fileId: "first" });
  expect(await next?.picture?.text()).toBe("first");
});

test("the first tab waits for the feed, and puts no picture of the package in the slots", async () => {
  const empty = createMemoryStorage().local;
  const checked = Promise.withResolvers<void>();

  const prepared = prepare(empty, createMemoryPhotoCache(), {
    feedChecked: checked.promise,
  });
  // Everything that does not wait for the check has happened.
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(await entriesOf(empty)).toEqual([]);
  await storeFeed(empty);
  checked.resolve();
  await prepared;

  const entries = await entriesOf(empty);
  expect(entries).toHaveLength(3);
  for (const entry of entries) expect(feedSources).toContain(sourceOf(entry));
});

describe("a slow copy", () => {
  beforeEach(async () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 20, 17, 30) });
    // happy-dom times such a signal with timers of its own, out of reach of the
    // fake ones.
    vi.spyOn(AbortSignal, "timeout").mockImplementation((time) => {
      const controller = new AbortController();
      setTimeout(
        () => controller.abort(new DOMException("Timed out", "TimeoutError")),
        time,
      );
      return controller.signal;
    });
    // Two of the three slots are full, so that one photo is prepared.
    const [one] = feed.photos.afternoon!;
    const [, evening] = feed.photos.evening!;
    const full = (credit: Photo, time: string) => ({
      photo: { from: "web", credit, isFound: false },
      copy: credit.images[0]!.url,
      isCached: true,
      time,
      signature: "feed",
      isSpare: false,
    });
    await cache.write({
      "cache/prepared/1": full(one!, "afternoon"),
      "cache/prepared/2": full(evening!, "evening"),
    });
  });
  /** Sends each picture after the time, unless the download is given up. */
  const slowNetwork =
    (time: number) =>
    (url: string, { signal }: RequestInit) =>
      new Promise((resolve, reject) => {
        setTimeout(() => resolve(answer(url)), time);
        signal!.addEventListener("abort", () => reject(signal!.reason));
      });

  test("that takes 15 seconds still fills a slot", async () => {
    vi.stubGlobal("fetch", slowNetwork(15_000));

    const prepared = prepare(cache, createMemoryPhotoCache());
    await vi.advanceTimersByTimeAsync(15_000);
    await prepared;

    expect(await entriesOf(cache)).toHaveLength(3);
  });

  test("is given up after two minutes", async () => {
    vi.stubGlobal("fetch", slowNetwork(3_600_000));
    const ended = vi.fn();

    void prepare(cache, createMemoryPhotoCache()).then(ended);
    await vi.advanceTimersByTimeAsync(119_999);
    expect(ended).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);

    expect(ended).toHaveBeenCalled();
    expect(await entriesOf(cache)).toHaveLength(2);
  });
});

test("a private window of the extension neither reads nor writes the slots", async () => {
  const touched = [
    vi.spyOn(cache, "read"),
    vi.spyOn(cache, "write"),
    vi.spyOn(cache, "remove"),
  ];

  await prepare(cache, createMemoryPhotoCache(), { isPrivate: true });

  for (const spy of touched) expect(spy).not.toHaveBeenCalled();
  expect(download).not.toHaveBeenCalled();
});

test("two tabs that take the same photo at once leave the other slots alone", async () => {
  const photos = createMemoryPhotoCache();
  await prepare(cache, photos);
  const before = await readPrepared(cache);
  const taken = poolPhotoKey(before.get("cache/prepared/0")!.photo);
  const written = vi.spyOn(cache, "write");
  const takeAndRefill = async () => {
    await removePrepared(cache, taken);
    await prepare(cache, photos, { shown: taken, history: [taken] });
  };

  await Promise.all([takeAndRefill(), takeAndRefill()]);

  const after = await readPrepared(cache);
  expect(written.mock.calls.map(([entries]) => Object.keys(entries))).toEqual([
    ["cache/prepared/0"],
    ["cache/prepared/0"],
  ]);
  expect(after.get("cache/prepared/1")).toEqual(before.get("cache/prepared/1"));
  expect(after.get("cache/prepared/2")).toEqual(before.get("cache/prepared/2"));
  expect(poolPhotoKey(after.get("cache/prepared/0")!.photo)).not.toBe(taken);
});

test("bytes without a slot stay for ten minutes, and other caches are not touched", async () => {
  const stored = fakeCacheStorage();
  const photos = createPhotoCache();
  vi.setSystemTime(new Date(2026, 11, 20, 12, 0));
  await photos.put("https://thumb.wikimedia.org/old.jpg", new Blob(["old"]));
  vi.setSystemTime(new Date(2026, 11, 20, 12, 6));
  await photos.put("https://thumb.wikimedia.org/new.jpg", new Blob(["new"]));
  const others = await globalThis.caches.open("another-site");
  await others.put("https://example.com/a.jpg", new Response("a"));
  vi.setSystemTime(new Date(2026, 11, 20, 12, 11));

  await prepare(cache, photos);

  const copies = (await entriesOf(cache)).map(
    (entry) => (entry as { readonly copy: string }).copy,
  );
  expect([...stored.get("momentum:v1:photos")!.keys()].sort()).toEqual(
    ["https://thumb.wikimedia.org/new.jpg", ...copies].sort(),
  );
  expect([...stored.get("another-site")!.keys()]).toEqual([
    "https://example.com/a.jpg",
  ]);
});
