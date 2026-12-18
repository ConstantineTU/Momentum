import { describe, expect, test, vi } from "vitest";
import { createMemoryStorage } from "../testing/memory-storage.ts";
import { readFoundPhotos, searchPhotos } from "./openverse.ts";

/** As Openverse tells of a photo, without what nobody here needs. */
const result = {
  title: "Mountain lake view between trees",
  foreign_landing_url: "https://wordpress.org/photos/photo/12261b91fb/",
  url: "https://pd.w.org/2021/12/12261b91fba359867-2048x1366.jpg",
  creator: "annezazu",
  creator_url: "https://nomad.blog/",
  license: "cc0",
  license_version: "1.0",
  license_url: "https://creativecommons.org/publicdomain/zero/1.0/",
  source: "wordpress",
  width: 2048,
  height: 1366,
};
const photo = {
  author: { name: "annezazu", url: "https://nomad.blog/" },
  license: { name: "CC0 1.0", url: result.license_url },
  source: result.foreign_landing_url,
  width: 2048,
  height: 1366,
  images: [{ width: 2048, url: result.url }],
};

const now = new Date("2026-12-17T12:00:00Z");
const later = (hours: number) => new Date(now.getTime() + hours * 3_600_000);
const failure = (name: string) => Object.assign(new Error(name), { name });
const answering = (...results: object[]) =>
  vi.fn(async (address: string) => {
    void address;
    return {
      ok: true,
      status: 200,
      json: async () => ({ result_count: 1, results }),
    };
  });
/** What Openverse says when an address has made all the searches it may. */
const refusal = (seconds: number) =>
  "Request was throttled. Please register with our API and respect the rate " +
  "limits. See https://api.openverse.org/v1/#tag/auth for how to register. " +
  `Expected available in ${seconds} seconds.`;
const refusing = (detail: string) =>
  vi.fn(async (address: string) => {
    void address;
    return { ok: false, status: 429, json: async () => ({ detail }) };
  });
const newCache = () => createMemoryStorage().local;

test("the tags are asked for with everything that a background needs", async () => {
  const fetch = answering(result);

  const found = await searchPhotos(
    newCache(),
    fetch,
    " Mountains,  lake,",
    now,
  );

  expect(found).toEqual({ photos: [photo], answered: true });
  expect(decodeURIComponent(fetch.mock.calls[0]![0])).toBe(
    "https://api.openverse.org/v1/images/?q=mountains+lake" +
      "&aspect_ratio=wide&size=large" +
      "&license=cc0,pdm,by,by-sa&excluded_source=stocksnap,rawpixel" +
      "&category=photograph",
  );
  expect(fetch).toHaveBeenCalledOnce();
});

describe("the answer is kept for a day", () => {
  test.each([
    { hours: 23.9, requests: 1 },
    { hours: 24, requests: 2 },
    // The clock has been set back.
    { hours: -1, requests: 2 },
  ])("$hours hours later", async ({ hours, requests }) => {
    const cache = newCache();
    const fetch = answering(result);
    await searchPhotos(cache, fetch, "mountains, lake", now);

    const found = await searchPhotos(
      cache,
      fetch,
      "Mountains lake",
      later(hours),
    );

    expect(found.photos).toEqual([photo]);
    expect(fetch).toHaveBeenCalledTimes(requests);
    expect(
      await readFoundPhotos(cache, "mountains,lake", later(hours)),
    ).toEqual(found);
  });

  test("also when it is that there are no such photos", async () => {
    const cache = newCache();
    const fetch = answering();
    await searchPhotos(cache, fetch, "qwertyzxcv", now);

    const found = await searchPhotos(cache, fetch, "qwertyzxcv", later(23));

    expect(found).toEqual({ photos: [], answered: true });
    // Among the photographs and everywhere, but only once.
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});

test("a full storage does not hide what has been found", async () => {
  const full = {
    ...newCache(),
    write: () => Promise.reject(new Error("Full")),
  };
  const found = await searchPhotos(full, answering(result), "lake", now);
  expect(found.photos).toEqual([photo]);
});

test("commas alone are not worth a search", async () => {
  const fetch = answering(result);
  const found = await searchPhotos(newCache(), fetch, " , ,", now);

  expect(found).toEqual({ photos: [], answered: true });
  expect(fetch).not.toHaveBeenCalled();
});

test("a late answer leaves alone what a later search has found", async () => {
  const cache = newCache();
  const late = Promise.withResolvers<{
    ok: boolean;
    status: number;
    json(): Promise<unknown>;
  }>();
  const lateSearch = searchPhotos(cache, () => late.promise, "lake", now);
  await vi.waitFor(async () =>
    expect(await readFoundPhotos(cache, "lake", now)).not.toBeNull(),
  );
  // An hour later, another tab no longer waits for it.
  const fetch = answering({ ...result, creator: "Boris" });
  await searchPhotos(cache, fetch, "lake", later(1));

  late.resolve({
    ok: true,
    status: 200,
    json: async () => ({ results: [result] }),
  });
  await lateSearch;

  const found = await readFoundPhotos(cache, "lake", later(1));
  expect(found!.photos[0]!.author.name).toBe("Boris");
  expect(fetch).toHaveBeenCalledOnce();
});

test("other tags are asked for at once, and those before them stay", async () => {
  const cache = newCache();
  const fetch = answering(result);
  await searchPhotos(cache, fetch, "mountains", now);
  expect(await readFoundPhotos(cache, "sea", now)).toBeNull();

  await searchPhotos(cache, fetch, "sea", now);
  const found = await searchPhotos(cache, fetch, "mountains", later(1));

  expect(fetch).toHaveBeenCalledTimes(2);
  expect(found).toEqual({ photos: [photo], answered: true });
});

test("the last ten sets of tags are kept", async () => {
  const cache = newCache();
  const fetch = answering(result);
  for (const index of Array.from({ length: 11 }, (_, position) => position)) {
    await searchPhotos(cache, fetch, `tag${index}`, now);
  }

  expect(await readFoundPhotos(cache, "tag0", now)).toBeNull();
  expect(await readFoundPhotos(cache, "tag1", now)).toEqual({
    photos: [photo],
    answered: true,
  });
});

test("a cache of an older version counts for nothing", async () => {
  const cache = newCache();
  await cache.write({
    "cache/openverse": {
      words: "lake",
      askedAt: now.getTime(),
      answered: true,
      photos: [photo],
    },
  });
  const fetch = answering(result);

  await searchPhotos(cache, fetch, "lake", now);

  expect(fetch).toHaveBeenCalledOnce();
});

test("what no photograph shows is looked for everywhere", async () => {
  const fetch = vi.fn(async (address: string) => ({
    ok: true,
    status: 200,
    json: async () => ({
      results: address.includes("category=photograph") ? [] : [result],
    }),
  }));
  const cache = newCache();

  const found = await searchPhotos(cache, fetch, "northern lights", now);

  expect(found).toEqual({ photos: [photo], answered: true });
  expect(fetch).toHaveBeenCalledTimes(2);
});

test("a photo of Wikimedia comes in copies and not as a whole", async () => {
  const name = "Nuuk%2C_Greenland_skyline_at_night.jpg";
  const fetch = answering({
    ...result,
    url: `https://upload.wikimedia.org/wikipedia/commons/7/75/${name}`,
    width: 7128,
    height: 4752,
  });

  const { photos } = await searchPhotos(newCache(), fetch, "lake", now);

  const folder = `https://thumb.wikimedia.org/wikipedia/commons/thumb/7/75/${name}`;
  expect(photos[0]!.images).toEqual(
    [1280, 1920, 3840].map((width) => ({
      width,
      url: `${folder}/${width}px-${name}`,
    })),
  );
});

describe("a photo is left out", () => {
  test.each([
    { reason: "it is too small", change: { width: 1600, height: 1067 } },
    { reason: "it is a panorama", change: { width: 5722, height: 817 } },
    { reason: "nobody is named", change: { creator: null } },
    { reason: "the name is too long", change: { creator: "a".repeat(101) } },
    {
      reason: "its address is not safe",
      change: { url: "http://example.com/a.jpg" },
    },
    {
      reason: "the page about it is not safe",
      change: { foreign_landing_url: "http://example.com/a" },
    },
    { reason: "it has no page", change: { foreign_landing_url: null } },
    { reason: "it has no licence", change: { license_url: null } },
    {
      reason: "its licence is somewhere else",
      change: { license_url: "https://example.com/licenses/by/4.0/" },
    },
    { reason: "its licence forbids a lot", change: { license: "by-nc-nd" } },
  ])("when $reason", async ({ change }) => {
    const fetch = answering({ ...result, ...change }, result);
    const { photos } = await searchPhotos(newCache(), fetch, "lake", now);
    expect(photos).toEqual([photo]);
  });

  test("by the cache as well", async () => {
    const cache = newCache();
    await searchPhotos(cache, answering(result), "lake", now);
    const [[key, stored]] = Object.entries(await cache.list("cache/")) as [
      [string, { searches: [object] }],
    ];
    const images = [{ width: 2048, url: "http://example.com/a.jpg" }];
    const [search] = stored.searches;
    await cache.write({
      [key]: {
        ...stored,
        searches: [{ ...search, photos: [{ ...photo, images }, photo] }],
      },
    });

    expect((await readFoundPhotos(cache, "lake", now))!.photos).toEqual([
      photo,
    ]);
  });
});

test.each([
  { license: "by", version: "2.0", name: "CC BY 2.0" },
  { license: "by-sa", version: "4.0", name: "CC BY-SA 4.0" },
  { license: "pdm", version: "1.0", name: "Public domain" },
])("$license is called $name", async ({ license, version, name }) => {
  const fetch = answering({ ...result, license, license_version: version });
  const { photos } = await searchPhotos(newCache(), fetch, "lake", now);
  expect(photos[0]!.license.name).toBe(name);
});

test.each([null, "http://www.flickr.com/people/1", "javascript:alert(1)"])(
  "an author with the page %s is named without it",
  async (creator_url) => {
    const fetch = answering({ ...result, creator_url });
    const { photos } = await searchPhotos(newCache(), fetch, "lake", now);
    expect(photos[0]!.author).toEqual({ name: "annezazu" });
  },
);

describe("without an answer", () => {
  const failures = {
    "a failure of the server": async () => ({
      ok: false,
      status: 503,
      json: async () => ({ detail: "Service unavailable" }),
    }),
    "no JSON": async () => ({
      ok: true,
      status: 200,
      json: () => Promise.reject(new SyntaxError("<!doctype")),
    }),
    "something else": async () => ({
      ok: true,
      status: 200,
      json: async () => ({}),
    }),
    "no time left": () => Promise.reject(failure("TimeoutError")),
  };
  /** Tried again an hour after it was asked for. */
  const failedAt = (askedAt: Date) => ({
    answered: false,
    retryAt: askedAt.getTime() + 3_600_000,
    limited: false,
  });

  test.each(Object.entries(failures))(
    "the next try is an hour later: %s",
    async (_, fail) => {
      const cache = newCache();
      const fetch = vi.fn(fail);
      expect(await searchPhotos(cache, fetch, "lake", now)).toEqual({
        photos: [],
        ...failedAt(now),
      });

      await searchPhotos(cache, fetch, "lake", later(0.9));
      expect(fetch).toHaveBeenCalledOnce();

      const found = await searchPhotos(
        cache,
        answering(result),
        "lake",
        later(1),
      );
      expect(found).toEqual({ photos: [photo], answered: true });
    },
  );

  test("the photos of yesterday stay", async () => {
    const cache = newCache();
    await searchPhotos(cache, answering(result), "lake", now);

    const found = await searchPhotos(
      cache,
      failures["a failure of the server"],
      "lake",
      later(25),
    );

    expect(found).toEqual({ photos: [photo], ...failedAt(later(25)) });
  });

  test("the photos that another tab has got meanwhile stay", async () => {
    const cache = newCache();
    const fail = async () => {
      // Another tab, which has started a moment earlier, gets an answer.
      await searchPhotos(cache, answering(result), "lake", later(-0.1));
      throw failure("TimeoutError");
    };

    const found = await searchPhotos(cache, fail, "lake", now);

    expect(found).toEqual({ photos: [photo], ...failedAt(now) });
    expect(await readFoundPhotos(cache, "lake", now)).toEqual(found);
  });

  test("a search under way keeps other tabs from asking for an hour", async () => {
    const cache = newCache();
    await searchPhotos(cache, answering(result), "lake", now);
    // The tab closes before the answer comes.
    void searchPhotos(cache, () => new Promise(() => {}), "lake", later(25));
    await vi.waitFor(async () =>
      expect((await readFoundPhotos(cache, "lake", later(25)))!.answered).toBe(
        false,
      ),
    );

    const fetch = answering(result);
    const found = await searchPhotos(cache, fetch, "lake", later(25.9));

    expect(fetch).not.toHaveBeenCalled();
    expect(found).toEqual({ photos: [photo], ...failedAt(later(25)) });
  });
});

describe("a refusal for the limit of searches", () => {
  test("holds back every search until the time it names", async () => {
    const cache = newCache();
    // 6324 seconds after 12:00 is 13:45:24, and the next full minute is 13:46.
    const limited = {
      photos: [],
      answered: false,
      retryAt: Date.parse("2026-12-17T13:46:00Z"),
      limited: true,
    };
    const refused = await searchPhotos(
      cache,
      refusing(refusal(6324)),
      "lake",
      now,
    );
    expect(refused).toEqual(limited);

    const fetch = answering(result);
    expect(await searchPhotos(cache, fetch, "sea", later(1.7))).toEqual(
      limited,
    );
    expect(await readFoundPhotos(cache, "mountains", later(1.7))).toEqual(
      limited,
    );
    expect(fetch).not.toHaveBeenCalled();

    const found = await searchPhotos(
      cache,
      fetch,
      "sea",
      new Date(limited.retryAt),
    );
    expect(found).toEqual({ photos: [photo], answered: true });
  });

  test("leaves the photos of the tags, and counts as no search", async () => {
    const cache = newCache();
    await searchPhotos(cache, answering(result), "lake", now);

    const refused = await searchPhotos(
      cache,
      refusing(refusal(60)),
      "lake",
      later(25),
    );
    expect(refused).toEqual({
      photos: [photo],
      answered: false,
      retryAt: later(25).getTime() + 60_000,
      limited: true,
    });

    // Openverse has not counted it, so there is no hour to wait.
    const fetch = answering({ ...result, creator: "Boris" });
    const found = await searchPhotos(cache, fetch, "lake", later(25.05));
    expect(found.photos[0]!.author.name).toBe("Boris");
  });

  test.each([
    { message: "no time", detail: "Request was throttled.", hours: 1 },
    { message: "more than a day", detail: refusal(999_999), hours: 24 },
  ])("lasts $hours hours if it names $message", async ({ detail, hours }) => {
    const found = await searchPhotos(newCache(), refusing(detail), "lake", now);
    expect(found).toMatchObject({ retryAt: later(hours).getTime() });
  });

  test("the longer of two holds", async () => {
    const cache = newCache();
    const refuse = async () => {
      // Another tab, which has asked a moment earlier, waits longer.
      await searchPhotos(cache, refusing(refusal(7200)), "lake", now);
      return {
        ok: false,
        status: 429,
        json: async () => ({ detail: refusal(60) }),
      };
    };

    await searchPhotos(cache, refuse, "sea", now);

    expect(await readFoundPhotos(cache, "sea", later(1))).toMatchObject({
      retryAt: later(2).getTime(),
      limited: true,
    });
  });

  test("ends when the clock has been set back by more than a day", async () => {
    const cache = newCache();
    await searchPhotos(cache, refusing(refusal(3600)), "lake", now);
    const fetch = answering(result);

    const found = await searchPhotos(cache, fetch, "lake", later(-25));

    expect(found).toEqual({ photos: [photo], answered: true });
  });
});
