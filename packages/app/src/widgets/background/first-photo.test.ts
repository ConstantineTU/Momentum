import {
  type FileStore,
  type PhotoCache,
  photoKey,
  settings,
} from "@momentum/core";
import { createMemoryStorage } from "@momentum/core/testing";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import bundled from "../../assets/backgrounds/backgrounds.json" with { type: "json" };
import { createPlatform } from "../../platform/create-platform.ts";
import { createTestTabs } from "../../testing/test-channel.ts";
import { createTestFiles } from "../../testing/test-files.ts";
import { openFirstPhoto } from "./first-photo.ts";

const photo = (name: string) => ({
  author: { name },
  license: {
    name: "CC BY-SA 4.0",
    url: "https://creativecommons.org/licenses/by-sa/4.0/",
  },
  source: `https://commons.wikimedia.org/wiki/File:${name}.jpg`,
  width: 6000,
  height: 4000,
  images: [{ width: 3840, url: `https://thumb.wikimedia.org/${name}.jpg` }],
});
const copyOf = (name: string) => photo(name).images[0]!.url;

/** A photo of the feed that a tab has prepared for the time of day. */
const preparedFor = (time: string, name: string) => ({
  photo: { from: "web", credit: photo(name), isFound: false },
  copy: copyOf(name),
  isCached: true,
  time,
  signature: "feed",
  isSpare: false,
});

/** Pictures in the cache of pictures, under the address of their copy. */
function picturesOf(...names: string[]): PhotoCache {
  const kept = new Map(
    names.map((name) => [copyOf(name), new File([name], `${name}.jpg`)]),
  );
  return {
    put: async () => true,
    get: async (address) => kept.get(address) ?? null,
    removeExcept: async () => {},
  };
}

/** Pictures that load only when the test lets them. */
const held = new Set<string>();
/** Pictures that load and never get decoded, as in a tab that nobody sees. */
const undecoded = new Set<string>();
class FakeImage {
  naturalWidth = 1920;
  onload = () => {};
  onerror = () => {};
  #url = "";
  readonly decode = () =>
    undecoded.has(this.#url) ? new Promise<void>(() => {}) : Promise.resolve();
  set src(url: string) {
    this.#url = url;
    if (!held.has(url)) queueMicrotask(() => this.onload());
  }
}

beforeEach(() => {
  vi.useFakeTimers();
  // The evening has begun five minutes ago.
  vi.setSystemTime(new Date(2026, 11, 20, 18, 5));
  vi.stubGlobal("Image", FakeImage);
  // The bytes of a picture are a file named after it.
  vi.spyOn(URL, "createObjectURL").mockImplementation(
    (content) => `blob:${(content as File).name}`,
  );
  // The first photo that may come.
  vi.spyOn(Math, "random").mockReturnValue(0);
  held.clear();
  undecoded.clear();
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

/** A new tab begins to open its first photo while its stores load. */
async function open({
  slots = {},
  photos = picturesOf(),
  stored = {},
  files = createTestFiles(),
  isPrivate = false,
}: {
  readonly slots?: Record<string, unknown>;
  readonly photos?: PhotoCache;
  readonly stored?: Record<string, unknown>;
  readonly files?: FileStore;
  readonly isPrivate?: boolean;
} = {}) {
  const storage = createMemoryStorage();
  await storage.sync.write(stored);
  await storage.local.write(slots);
  const platform = createPlatform(
    storage,
    { linkTarget: "_self" },
    files,
    createTestTabs()(),
    photos,
    isPrivate,
  );
  const opening = openFirstPhoto(
    platform,
    Promise.all([platform.settings.load(), platform.localData.load()]),
  );
  const slotKeys = async () =>
    Object.keys(await storage.local.list("cache/prepared/"));
  return { opening, slotKeys };
}

const eveningPicture = {
  from: "package",
  picture: bundled.evening[0]!.picture,
};

describe("at 18:05", () => {
  test("a photo prepared for the afternoon gives way to a picture of the package for the evening", async () => {
    const { opening } = await open({
      slots: { "cache/prepared/0": preparedFor("afternoon", "lake") },
      photos: picturesOf("lake"),
    });

    const { shown } = await opening;

    expect(shown.photo).toEqual(eveningPicture);
  });

  test("a photo prepared for the evening comes with its bytes", async () => {
    const { opening } = await open({
      slots: {
        "cache/prepared/0": preparedFor("afternoon", "lake"),
        "cache/prepared/1": preparedFor("evening", "dunes"),
      },
      photos: picturesOf("lake", "dunes"),
    });

    const { shown, isPrepared } = await opening;

    expect(shown.url).toBe("blob:dunes.jpg");
    expect(shown.credit).toEqual(photo("dunes"));
    expect(isPrepared).toBe(true);
  });
});

test("a picture of the package passes over those shown lately", async () => {
  const [newest, older, other] = bundled.evening;
  const shownLately = Object.fromEntries(
    [newest!, older!].map(({ source, picture }, index) => [
      `history/${photoKey(source)}`,
      {
        schema: 1,
        data: {
          photo: { from: "package", picture },
          shownAt: Date.now() - (index + 1) * 60_000,
        },
      },
    ]),
  );
  const { opening } = await open({ slots: shownLately });

  const { shown } = await opening;

  expect(shown.photo).toEqual({ from: "package", picture: other!.picture });
});

test("a prepared photo whose bytes have gone leaves its slot, and a picture of the package comes at once", async () => {
  const { opening, slotKeys } = await open({
    slots: { "cache/prepared/0": preparedFor("evening", "dunes") },
  });

  // No time passes.
  const { shown, isPrepared } = await opening;
  await vi.advanceTimersByTimeAsync(0);

  expect(shown.photo).toEqual(eveningPicture);
  expect(isPrepared).toBe(false);
  expect(await slotKeys()).toEqual([]);
});

test("a cache that does not answer leaves the page to a picture of the package at the limit, and the photo to the next tab", async () => {
  const { opening, slotKeys } = await open({
    slots: { "cache/prepared/0": preparedFor("evening", "dunes") },
    photos: {
      ...picturesOf(),
      get: () => new Promise<Blob | null>(() => {}),
    },
  });
  let opened: Awaited<typeof opening> | undefined;
  void opening.then((first) => (opened = first));

  await vi.advanceTimersByTimeAsync(299);
  expect(opened).toBeUndefined();
  await vi.advanceTimersByTimeAsync(1);

  expect(opened?.shown.photo).toEqual(eveningPicture);
  expect(await slotKeys()).toEqual(["cache/prepared/0"]);
});

test("bytes that cannot be drawn by the limit let go of their address", async () => {
  const revoke = vi.spyOn(URL, "revokeObjectURL");
  undecoded.add("blob:dunes.jpg");
  const { opening, slotKeys } = await open({
    slots: { "cache/prepared/0": preparedFor("evening", "dunes") },
    photos: picturesOf("dunes"),
  });

  await vi.advanceTimersByTimeAsync(300);
  const { shown } = await opening;

  expect(shown.photo).toEqual(eveningPicture);
  expect(revoke).toHaveBeenCalledWith("blob:dunes.jpg");
  expect(await slotKeys()).toEqual(["cache/prepared/0"]);
});

test("a private window shows a picture of the package and leaves the slots alone", async () => {
  const photos = picturesOf("dunes");
  const read = vi.spyOn(photos, "get");
  const { opening, slotKeys } = await open({
    slots: { "cache/prepared/0": preparedFor("evening", "dunes") },
    photos,
    isPrivate: true,
  });

  const { shown } = await opening;

  expect(shown.photo).toEqual(eveningPicture);
  expect(read).not.toHaveBeenCalled();
  expect(await slotKeys()).toEqual(["cache/prepared/0"]);
});

describe("a photo for the tags from a site that does not let the page read it", () => {
  const address = "https://pd.w.org/2021/12/pond-2048x1366.jpg";
  const pond = {
    ...photo("pond"),
    author: { name: "annezazu", url: "https://nomad.blog/" },
    source: "https://wordpress.org/photos/photo/12261b91fb/",
    images: [{ width: 2048, url: address }],
  };
  const withTags = {
    [settings.backgroundSource.key]: { schema: 1, data: "openverse" },
    [settings.openverseTags.key]: { schema: 1, data: "lake" },
  };
  const slots = {
    "cache/prepared/0": {
      photo: { from: "web", credit: pond, isFound: true },
      copy: address,
      isCached: false,
      time: "any",
      signature: "openverse lake",
      isSpare: false,
    },
  };

  test("comes by its address from the cache of the browser", async () => {
    const request = vi.fn();
    vi.stubGlobal("fetch", request);
    const { opening } = await open({ slots, stored: withTags });

    const { shown } = await opening;

    expect(shown.url).toBe(address);
    expect(shown.isFound).toBe(true);
    expect(request).not.toHaveBeenCalled();
  });

  test("is thrown out by a tab that the user sees when it has not come by the limit", async () => {
    held.add(address);
    const { opening, slotKeys } = await open({ slots, stored: withTags });

    await vi.advanceTimersByTimeAsync(300);
    const { shown } = await opening;
    await vi.advanceTimersByTimeAsync(0);

    expect(shown.photo).toEqual(eveningPicture);
    expect(await slotKeys()).toEqual([]);
  });

  test("stays for the next tab when nobody sees this one", async () => {
    vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    held.add(address);
    const { opening, slotKeys } = await open({ slots, stored: withTags });

    await vi.advanceTimersByTimeAsync(300);
    const { shown } = await opening;
    await vi.advanceTimersByTimeAsync(0);

    expect(shown.photo).toEqual(eveningPicture);
    expect(await slotKeys()).toEqual(["cache/prepared/0"]);
  });
});

describe("own photos", () => {
  const ownSource = {
    [settings.backgroundSource.key]: { schema: 1, data: "own-photos" },
  };
  /** The files of the user, with a photo named "one". */
  async function withPhoto() {
    const files = createTestFiles();
    await files.add(
      { id: "one", name: "one", size: 1, createdAt: Date.now(), preview: "" },
      new File(["one"], "one"),
    );
    return files;
  }

  test("need no network, so without a prepared one the first frame has one of them", async () => {
    const { opening } = await open({
      stored: ownSource,
      files: await withPhoto(),
    });

    const { shown, isPrepared } = await opening;

    expect(shown.photo).toEqual({ from: "own", fileId: "one" });
    expect(shown.url).toBe("blob:one");
    expect(shown.credit).toBe("own");
    expect(isPrepared).toBe(false);
  });

  test("give way to a picture of the package when the file has gone", async () => {
    const files = await withPhoto();
    vi.spyOn(files, "read").mockResolvedValue(null);
    const { opening } = await open({ stored: ownSource, files });

    const { shown } = await opening;

    expect(shown.photo).toEqual(eveningPicture);
  });

  test("come to a private window as well", async () => {
    const { opening } = await open({
      stored: ownSource,
      files: await withPhoto(),
      isPrivate: true,
    });

    const { shown } = await opening;

    expect(shown.url).toBe("blob:one");
  });
});
