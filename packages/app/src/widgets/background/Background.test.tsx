import {
  type FileStore,
  type HistoryEntry,
  ownPhotoKey,
  type PhotoCache,
  photoKey,
  settings,
  type StoragePort,
  type TimeOfDay,
  timeOfDay,
} from "@momentum/core";
import { createMemoryStorage } from "@momentum/core/testing";
import {
  act,
  cleanup,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { StrictMode } from "react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import bundled from "../../assets/backgrounds/backgrounds.json" with { type: "json" };
import { renderInApp } from "../../testing/render-in-app.tsx";
import { createTestFiles } from "../../testing/test-files.ts";
import { Background } from "./Background.tsx";
import { preparePhotos } from "./prepare.ts";

// Preparing the next photos has tests of its own. Here it is only counted.
vi.mock("./prepare.ts", () => ({ preparePhotos: vi.fn(async () => {}) }));

const noon = new Date(2026, 11, 17, 12, 0);
const times = ["night", "morning", "afternoon", "evening"] as const;

const photo = (name: string) => ({
  author: {
    name,
    url: `https://commons.wikimedia.org/wiki/User:${name.replace(" ", "_")}`,
  },
  license: {
    name: "CC BY-SA 4.0",
    url: "https://creativecommons.org/licenses/by-sa/4.0/",
  },
  source: `https://commons.wikimedia.org/wiki/File:${name.replace(" ", "_")}.jpg`,
  width: 6000,
  height: 4000,
  images: [
    {
      width: 3840,
      url: `https://thumb.wikimedia.org/${name.replace(" ", "-")}.jpg`,
    },
  ],
});
/** Three photos for every time of day: "night 1", "night 2" and so on. */
const feed = {
  version: 1,
  date: "2026-12-17",
  photos: Object.fromEntries(
    times.map((time) => [
      time,
      [1, 2, 3].map((number) => photo(`${time} ${number}`)),
    ]),
  ),
};
const address = "https://constantinetu.github.io/Momentum/feed/v1/feed.json";
const cachedFeed = {
  "cache/feed": { address, checkedAt: noon.getTime() - 3_600_000, feed },
};

const fileName = (url: string) => url.replace(/.*\//, "");

/** What happens to the pictures of Wikimedia, which the page downloads. */
let pictures: "arrive" | "fail" | "hang";
/** The pictures of Wikimedia that have been downloaded. */
const downloaded: string[] = [];
function download(url: string, init?: RequestInit) {
  downloaded.push(url);
  switch (pictures) {
    case "arrive":
      return Promise.resolve({
        ok: true,
        status: 200,
        blob: async () => new File([url], fileName(url)),
      });
    case "fail":
      return Promise.reject(new TypeError("Failed to fetch"));
    case "hang":
      // Like fetch, it gives up when its signal says so.
      return new Promise((_, reject) =>
        init?.signal?.addEventListener("abort", () =>
          reject(init.signal!.reason as Error),
        ),
      );
  }
}
/** The network: Wikimedia sends its pictures, and the rest is up to the test. */
const stubNetwork = (
  answer: (url: string, init?: RequestInit) => Promise<unknown> = () =>
    Promise.reject(new TypeError("There is no network in unit tests.")),
) =>
  vi.stubGlobal("fetch", (url: string, init?: RequestInit) =>
    url.startsWith("https://thumb.wikimedia.org/")
      ? download(url, init)
      : answer(url, init),
  );

/** The addresses that pictures have been drawn from. */
const drawn: string[] = [];
/** Pictures that are drawn only when the test lets them. */
const held = new Map<string, () => void>();
class FakeImage {
  naturalWidth = 1920;
  onload = () => {};
  onerror = () => {};
  readonly decode = () => Promise.resolve();
  set src(url: string) {
    drawn.push(url);
    // A site that promised more.
    if (url.includes("preview")) this.naturalWidth = 1024;
    if (url === "blob:broken") {
      queueMicrotask(() => this.onerror());
    } else if (held.has(url)) {
      held.set(url, () => this.onload());
    } else {
      queueMicrotask(() => this.onload());
    }
  }
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(noon);
  vi.stubGlobal("Image", FakeImage);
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
  // The bytes of a picture are a file named after it.
  vi.spyOn(URL, "createObjectURL").mockImplementation(
    (content) => `blob:${(content as File).name}`,
  );
  // The first photo that may come.
  vi.spyOn(Math, "random").mockReturnValue(0);
  vi.mocked(preparePhotos).mockClear();
  stubNetwork();
  pictures = "arrive";
  downloaded.length = 0;
  drawn.length = 0;
  held.clear();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const user = () => userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
const settle = () => act(() => vi.advanceTimersByTimeAsync(50));
const arrow = (name: "Next photo" | "Previous photo") =>
  screen.getByRole("button", { name });
const isBusy = () => arrow("Next photo").getAttribute("aria-busy");
const isOff = (name: "Next photo" | "Previous photo") =>
  arrow(name).getAttribute("aria-disabled");
/** The picture on top, by the name of its file. */
const shownPicture = () =>
  [...document.querySelectorAll("img")].at(-1)?.src.replace(/.*\/|\.\w+$/g, "");
/** "Photo: Anna · CC BY-SA 4.0 · Wikimedia Commons" */
const author = () =>
  [...document.querySelectorAll("p")]
    .map(({ textContent }) => /^Photo: (.+?) · /.exec(textContent)?.[1])
    .find(Boolean);
const bundledNow = () =>
  bundled[timeOfDay(new Date()) as TimeOfDay].map(
    (item): string => item.author.name,
  );

/** A record of the history: a tab showed the photo of the feed at the time. */
const shownAt = (name: string, time: number) => ({
  [`history/${photoKey(photo(name).source)}`]: {
    schema: 1,
    data: {
      photo: { from: "web", credit: photo(name), isFound: false },
      shownAt: time,
    },
  },
});
const before = (milliseconds: number) => noon.getTime() - milliseconds;
/** The photos of the history by author, file or name, the newest first. */
const historyOf = async (storage: StoragePort) =>
  Object.values(await storage.local.list("history/"))
    .map((record) => (record as { readonly data: HistoryEntry }).data)
    .sort((left, right) => right.shownAt - left.shownAt)
    .map(({ photo: kept }) =>
      kept.from === "web"
        ? kept.credit.author.name
        : kept.from === "own"
          ? kept.fileId
          : kept.picture,
    );

/** Pictures that every tab finds, as in Cache Storage, which takes a moment. */
function sharedPictures(): PhotoCache {
  const kept = new Map<string, Blob>();
  return {
    async put(url, picture) {
      kept.set(url, picture);
      return true;
    },
    async get(url) {
      await new Promise((resolve) => setTimeout(resolve, 10));
      return kept.get(url) ?? null;
    },
    removeExcept: async () => {},
  };
}

/**
 * Photos of the afternoon that other tabs have prepared, in the slots of the
 * queue and with their bytes in the cache: "kept-queued-1.jpg" and so on.
 */
async function prepare(...names: string[]) {
  const photos = sharedPictures();
  const slots: Record<string, unknown> = {};
  for (const [index, name] of names.entries()) {
    const copy = photo(name).images[0]!.url;
    await photos.put(copy, new File([copy], `kept-${fileName(copy)}`));
    slots[`cache/prepared/${index}`] = {
      photo: { from: "web", credit: photo(name), isFound: false },
      copy,
      isCached: true,
      time: "afternoon",
      signature: "feed",
      isSpare: false,
    };
  }
  return { photos, storedLocally: { ...cachedFeed, ...slots } };
}

describe("the photo that a tab opens with", () => {
  const firstPhoto = () => ({
    shown: {
      key: photoKey(photo("afternoon 3").source),
      photo: { from: "web", credit: photo("afternoon 3"), isFound: false },
      credit: photo("afternoon 3"),
      isFound: false,
      url: "blob:kept-afternoon-3.jpg",
      shownAt: noon.getTime(),
    } as const,
    feedChecked: Promise.withResolvers<void>(),
  });
  /** Whether each picture on the page fades in, the one on top last. */
  const fades = () =>
    [...document.querySelectorAll("img")].map(({ parentElement }) =>
      parentElement!.classList.contains("fade-in-0"),
    );
  /** The corner each picture drifts to, or nothing when it stands still. */
  const drifts = () =>
    [...document.querySelectorAll("img")].map(
      ({ className }) => /photo-drift-\d/.exec(className)?.[0],
    );

  test("is there with the first frame, and stays once the set is known", async () => {
    await renderInApp(<Background />, {
      storedLocally: cachedFeed,
      firstPhoto: firstPhoto(),
    });
    expect(shownPicture()).toBe("blob:kept-afternoon-3");

    await settle();

    expect(author()).toBe("afternoon 3");
    expect(downloaded).toEqual([]);
    // The tab that has chosen it records it and prepares the next ones.
    expect(preparePhotos).not.toHaveBeenCalled();
  });

  test("is drawn without fading in, and the next photo fades in", async () => {
    await renderInApp(<Background />, {
      storedLocally: cachedFeed,
      firstPhoto: firstPhoto(),
    });
    expect(fades()).toEqual([false]);

    await user().click(arrow("Next photo"));

    await waitFor(() => expect(author()).toBe("afternoon 1"));
    expect(fades()).toEqual([false, true]);
  });

  test("drifts to one of four corners, the same one for the same photo", async () => {
    await renderInApp(<Background />, {
      stored: { [settings.photoMotion.key]: { schema: 1, data: true } },
      storedLocally: cachedFeed,
      firstPhoto: firstPhoto(),
    });
    // Motion also on the picture that is drawn without fading in.
    expect(drifts()[0]).toMatch(/^photo-drift-[0-3]$/);
    expect(document.querySelector("img")!.className).toContain("motion-safe:");

    await user().click(arrow("Next photo"));
    await waitFor(() => expect(author()).toBe("afternoon 1"));
    await user().click(arrow("Next photo"));
    await waitFor(() => expect(author()).toBe("afternoon 2"));
    await user().click(arrow("Previous photo"));
    await waitFor(() => expect(author()).toBe("afternoon 1"));

    // Afternoon 1 is on the page twice.
    const [, firstTime, , secondTime] = drifts();
    expect(firstTime).toMatch(/^photo-drift-[0-3]$/);
    expect(secondTime).toBe(firstTime);
  });

  test("stands still until the motion is turned on in the settings", async () => {
    await renderInApp(<Background />, {
      storedLocally: cachedFeed,
      firstPhoto: firstPhoto(),
    });

    expect(drifts()).toEqual([undefined]);
  });

  test("removes the picture below once, when the fade of the one above ends", async () => {
    await renderInApp(<Background />, {
      storedLocally: cachedFeed,
      firstPhoto: firstPhoto(),
    });
    await user().click(arrow("Next photo"));
    await waitFor(() => expect(author()).toBe("afternoon 1"));
    const [below, above] = document.querySelectorAll("img");

    // The end of the drift of the picture above covers nothing.
    fireEvent.animationEnd(above!);
    expect(document.querySelectorAll("img")).toHaveLength(2);
    fireEvent.animationEnd(above!.parentElement!);

    expect(document.querySelectorAll("img")).toHaveLength(1);
    expect(document.contains(below!)).toBe(false);
  });
});

test("a first tab without a network has a photo of the package", async () => {
  const { storage } = await renderInApp(<Background />);
  await waitFor(() => expect(author()).toBeTruthy());

  const shown = bundled.afternoon.find(
    (item) => item.picture === shownPicture(),
  )!;
  expect(author()).toBe(shown.author.name);
  expect(screen.getByRole("link", { name: shown.license.name })).toBeTruthy();
  await settle();
  expect(await historyOf(storage)).toEqual([shown.picture]);
});

test("a photo of the feed comes with its author, its licence and its source", async () => {
  const request = vi.fn(() => Promise.reject(new TypeError("No network")));
  stubNetwork(request);
  await renderInApp(<Background />, { storedLocally: cachedFeed });
  await waitFor(() => expect(author()).toBe("afternoon 1"));

  const links = screen
    .getAllByRole<HTMLAnchorElement>("link")
    .map(({ href, textContent }) => ({ href, text: textContent }));
  const { author: person, license, source } = photo("afternoon 1");
  expect(links).toEqual([
    { href: person.url, text: person.name },
    { href: license.url, text: license.name },
    { href: source, text: "Wikimedia Commons" },
  ]);
  // The feed has been checked an hour ago.
  expect(request).not.toHaveBeenCalled();
});

test("a picture of Wikimedia that nobody has prepared comes over fetch, as bytes", async () => {
  await renderInApp(<Background />, { storedLocally: cachedFeed });

  await waitFor(() => expect(shownPicture()).toBe("blob:afternoon-1"));
  expect(downloaded).toEqual([photo("afternoon 1").images[0]!.url]);
  expect(drawn).toEqual(["blob:afternoon-1.jpg"]);
});

test("back brings the photo that a closed tab showed", async () => {
  const storage = createMemoryStorage();
  await renderInApp(<Background />, { storage, storedLocally: cachedFeed });
  await waitFor(() => expect(author()).toBe("afternoon 1"));
  await settle();
  cleanup();

  await renderInApp(<Background />, { storage });
  await waitFor(() => expect(author()).toBe("afternoon 2"));
  await user().click(arrow("Previous photo"));

  await waitFor(() => expect(author()).toBe("afternoon 1"));
});

test("two steps back and two forward come back, and the third forward brings a prepared photo", async () => {
  const { photos, storedLocally } = await prepare("queued 1", "queued 2");
  await renderInApp(<Background />, {
    photos,
    storedLocally: {
      ...storedLocally,
      ...shownAt("afternoon 1", before(2000)),
      ...shownAt("afternoon 2", before(1000)),
    },
  });
  await waitFor(() => expect(author()).toBe("queued 1"));

  for (const [name, shown] of [
    ["Previous photo", "afternoon 2"],
    ["Previous photo", "afternoon 1"],
    ["Next photo", "afternoon 2"],
    ["Next photo", "queued 1"],
    ["Next photo", "queued 2"],
  ] as const) {
    await user().click(arrow(name));
    await waitFor(() => expect(author()).toBe(shown));
  }
  expect(shownPicture()).toBe("blob:kept-queued-2");
});

test("forward with a prepared photo shows its bytes, and the arrows never wait", async () => {
  const { photos, storedLocally } = await prepare("queued 1", "queued 2");
  const bytes = "blob:kept-queued-2.jpg";
  held.set(bytes, () => {});
  await renderInApp(<Background />, { photos, storedLocally });
  await waitFor(() => expect(author()).toBe("queued 1"));
  const changes: MutationRecord[] = [];
  new MutationObserver((records) => changes.push(...records)).observe(
    arrow("Next photo"),
    { attributeFilter: ["aria-busy", "aria-disabled"] },
  );

  await user().click(arrow("Next photo"));
  await waitFor(() => expect(drawn).toContain(bytes));
  await settle();
  act(() => held.get(bytes)!());

  await waitFor(() => expect(shownPicture()).toBe("blob:kept-queued-2"));
  expect(changes).toEqual([]);
  expect(isBusy()).toBe("false");
  expect(downloaded).toEqual([]);
});

test("forward passes over a prepared photo that is on the page already and leaves it for other tabs", async () => {
  const { photos, storedLocally } = await prepare("queued 1", "queued 2");
  const { storage } = await renderInApp(<Background />, {
    photos,
    storedLocally,
  });
  await waitFor(() => expect(author()).toBe("queued 1"));
  await settle();
  // Another tab has prepared the photo on this page once more.
  const slots: Record<string, unknown> = (await prepare("queued 1"))
    .storedLocally;
  const again = slots["cache/prepared/0"];
  await act(() => storage.local.write({ "cache/prepared/0": again }));

  await user().click(arrow("Next photo"));

  await waitFor(() => expect(author()).toBe("queued 2"));
  expect(await storage.local.list("cache/prepared/")).toHaveProperty(
    "cache/prepared/0",
    again,
  );
});

test("the pictures below go when the new one covers them", async () => {
  await renderInApp(<Background />, { storedLocally: cachedFeed });
  await waitFor(() => expect(author()).toBe("afternoon 1"));
  const pictureNames = () =>
    [...document.querySelectorAll("img")].map(({ src }) =>
      src.replace(/.*\/|\.\w+$/g, ""),
    );

  // Faster than the pictures appear, and back to one of them.
  await user().click(arrow("Next photo"));
  await waitFor(() => expect(author()).toBe("afternoon 2"));
  await user().click(arrow("Previous photo"));
  await waitFor(() => expect(author()).toBe("afternoon 1"));
  expect(pictureNames()).toEqual([
    "blob:afternoon-1",
    "blob:afternoon-2",
    "blob:afternoon-1",
  ]);

  const [, second, third] = document.querySelectorAll("img");
  fireEvent.animationEnd(second!.parentElement!);
  expect(pictureNames()).toEqual(["blob:afternoon-2", "blob:afternoon-1"]);
  fireEvent.animationEnd(third!.parentElement!);
  expect(pictureNames()).toEqual(["blob:afternoon-1"]);
});

test("the evening changes nothing until an arrow is pressed", async () => {
  vi.setSystemTime(new Date(2026, 11, 17, 17, 59));
  await renderInApp(<Background />, { storedLocally: cachedFeed });
  await waitFor(() => expect(author()).toBe("afternoon 1"));

  await act(() => vi.advanceTimersByTimeAsync(120_000));
  expect(author()).toBe("afternoon 1");

  await user().click(arrow("Next photo"));
  await waitFor(() => expect(author()).toBe("evening 1"));
});

describe("the history behind the arrows", () => {
  test("back stops at the oldest photo, and keeps the focus", async () => {
    await renderInApp(<Background />, { storedLocally: cachedFeed });
    await waitFor(() => expect(author()).toBe("afternoon 1"));
    const back = arrow("Previous photo");
    expect(isOff("Previous photo")).toBe("true");

    await user().click(back);
    await settle();

    expect(document.activeElement).toBe(back);
    expect(isOff("Previous photo")).toBe("true");
    expect(author()).toBe("afternoon 1");
  });

  test("back finds the photo before, also where the browser rounds the time", async () => {
    vi.spyOn(Date, "now").mockReturnValue(noon.getTime());
    await renderInApp(<Background />, { storedLocally: cachedFeed });
    await waitFor(() => expect(author()).toBe("afternoon 1"));
    await user().click(arrow("Next photo"));
    await waitFor(() => expect(author()).toBe("afternoon 2"));

    await user().click(arrow("Previous photo"));

    await waitFor(() => expect(author()).toBe("afternoon 1"));
  });

  test("a tab that is seen again keeps its photo", async () => {
    const visibility = vi.spyOn(document, "visibilityState", "get");
    await renderInApp(<Background />, { storedLocally: cachedFeed });
    await waitFor(() => expect(author()).toBe("afternoon 1"));

    for (const state of ["hidden", "visible"] as const) {
      visibility.mockReturnValue(state);
      act(() => void document.dispatchEvent(new Event("visibilitychange")));
      await settle();
    }

    expect(author()).toBe("afternoon 1");
    expect(preparePhotos).toHaveBeenCalledOnce();
  });

  test("forward goes along the trail of the tab while other tabs add to the history", async () => {
    const { storage } = await renderInApp(<Background />, {
      storedLocally: { ...cachedFeed, ...shownAt("afternoon 2", before(1000)) },
    });
    await waitFor(() => expect(author()).toBe("afternoon 1"));
    await user().click(arrow("Previous photo"));
    await waitFor(() => expect(author()).toBe("afternoon 2"));

    // Another tab shows two photos in the meantime.
    await act(() =>
      storage.local.write({
        ...shownAt("evening 1", Date.now() + 1000),
        ...shownAt("evening 2", Date.now() + 2000),
      }),
    );
    await user().click(arrow("Next photo"));

    await waitFor(() => expect(author()).toBe("afternoon 1"));
  });

  test("a step back changes the time of no record", async () => {
    const { storage } = await renderInApp(<Background />, {
      storedLocally: {
        ...cachedFeed,
        ...shownAt("afternoon 2", before(2000)),
        ...shownAt("afternoon 3", before(1000)),
      },
    });
    await waitFor(() => expect(author()).toBe("afternoon 1"));
    await settle();
    const records = await storage.local.list("history/");
    const written = vi.spyOn(storage.local, "write");

    await user().click(arrow("Previous photo"));
    await waitFor(() => expect(author()).toBe("afternoon 3"));
    await user().click(arrow("Previous photo"));
    await waitFor(() => expect(author()).toBe("afternoon 2"));
    await settle();

    expect(written).not.toHaveBeenCalled();
    expect(await storage.local.list("history/")).toEqual(records);
  });

  test("back goes on from the time that this tab showed the photo, also after another tab shows it again", async () => {
    const { storage } = await renderInApp(<Background />, {
      storedLocally: { ...cachedFeed, ...shownAt("afternoon 2", before(1000)) },
    });
    await waitFor(() => expect(author()).toBe("afternoon 1"));
    await settle();

    // Another tab shows another photo, and then this one again.
    await act(() =>
      storage.local.write({
        ...shownAt("afternoon 3", Date.now() + 1000),
        ...shownAt("afternoon 1", Date.now() + 2000),
      }),
    );
    await user().click(arrow("Previous photo"));

    await waitFor(() => expect(author()).toBe("afternoon 2"));
  });

  test("an own photo whose file has gone is passed over", async () => {
    await renderInApp(<Background />, {
      storedLocally: {
        ...cachedFeed,
        ...shownAt("afternoon 2", before(2000)),
        [`history/${ownPhotoKey("gone")}`]: {
          schema: 1,
          data: {
            photo: { from: "own", fileId: "gone" },
            shownAt: before(1000),
          },
        },
      },
    });
    await waitFor(() => expect(author()).toBe("afternoon 1"));

    await user().click(arrow("Previous photo"));

    await waitFor(() => expect(author()).toBe("afternoon 2"));
    expect(isOff("Previous photo")).toBe("true");
  });

  test("a picture of the package comes back with its credit and its file", async () => {
    const matterhorn = bundled.evening.find(
      ({ picture }) => picture === "matterhorn",
    )!;
    await renderInApp(<Background />, {
      storedLocally: {
        ...cachedFeed,
        [`history/${photoKey(matterhorn.source)}`]: {
          schema: 1,
          data: {
            photo: { from: "package", picture: "matterhorn" },
            shownAt: before(1000),
          },
        },
      },
    });
    await waitFor(() => expect(author()).toBe("afternoon 1"));

    await user().click(arrow("Previous photo"));

    await waitFor(() => expect(shownPicture()).toBe("matterhorn"));
    expect(author()).toBe(matterhorn.author.name);
  });

  test("of two quick forwards, the second stays and the first lets its picture go", async () => {
    const revoke = vi.spyOn(URL, "revokeObjectURL");
    const { photos, storedLocally } = await prepare(
      "queued 1",
      "queued 2",
      "queued 3",
    );
    const slow = "blob:kept-queued-2.jpg";
    held.set(slow, () => {});
    const { storage } = await renderInApp(<Background />, {
      photos,
      storedLocally,
    });
    await waitFor(() => expect(author()).toBe("queued 1"));

    await user().click(arrow("Next photo"));
    await waitFor(() => expect(drawn).toContain(slow));
    await user().click(arrow("Next photo"));
    await waitFor(() => expect(author()).toBe("queued 3"));
    act(() => held.get(slow)!());
    await settle();

    expect(author()).toBe("queued 3");
    expect(revoke).toHaveBeenCalledWith(slow);
    expect(await historyOf(storage)).toEqual(["queued 3", "queued 1"]);
  });

  test("in StrictMode a change writes the history once and prepares once", async () => {
    const storage = createMemoryStorage();
    const written = vi.spyOn(storage.local, "write");
    const historyWrites = () =>
      written.mock.calls.filter(([entries]) =>
        Object.keys(entries).some((key) => key.startsWith("history/")),
      ).length;
    await renderInApp(
      <StrictMode>
        <Background />
      </StrictMode>,
      { storage, storedLocally: cachedFeed },
    );
    await waitFor(() => expect(author()).toBe("afternoon 1"));
    await settle();

    const first = photoKey(photo("afternoon 1").source);
    expect(downloaded).toHaveLength(1);
    expect(historyWrites()).toBe(1);
    expect(preparePhotos).toHaveBeenCalledOnce();
    expect(preparePhotos).toHaveBeenLastCalledWith(
      expect.objectContaining({ shown: first, history: [first] }),
    );

    await user().click(arrow("Next photo"));
    await waitFor(() => expect(author()).toBe("afternoon 2"));
    await settle();

    const second = photoKey(photo("afternoon 2").source);
    expect(historyWrites()).toBe(2);
    expect(preparePhotos).toHaveBeenCalledTimes(2);
    expect(preparePhotos).toHaveBeenLastCalledWith(
      expect.objectContaining({ shown: second, history: [second, first] }),
    );
  });

  test("a private window leaves the prepared photos alone", async () => {
    const { photos, storedLocally } = await prepare("queued 1");
    const { storage } = await renderInApp(<Background />, {
      photos,
      storedLocally,
      isPrivate: true,
    });

    await waitFor(() => expect(author()).toBe("afternoon 1"));
    await settle();
    expect(Object.keys(await storage.local.list("cache/prepared/"))).toEqual([
      "cache/prepared/0",
    ]);
  });
});

describe("a picture that does not come", () => {
  test("gives way to the next one, then to the package, and the arrows go on", async () => {
    await renderInApp(<Background />, { storedLocally: cachedFeed });
    await waitFor(() => expect(author()).toBe("afternoon 1"));
    pictures = "fail";
    downloaded.length = 0;

    await user().click(arrow("Next photo"));

    await waitFor(() => expect(bundledNow()).toContain(author()));
    expect(downloaded.map(fileName)).toEqual([
      "afternoon-2.jpg",
      "afternoon-3.jpg",
    ]);
    expect(isOff("Next photo")).toBe("false");
    expect(isBusy()).toBe("false");

    pictures = "arrive";
    await user().click(arrow("Next photo"));
    await waitFor(() => expect(author()).toBe("afternoon 1"));
  });

  test("is never replaced by the photo that is already there", async () => {
    pictures = "fail";
    await renderInApp(<Background />, { storedLocally: cachedFeed });

    for (const press of [1, 2, 3, 4]) {
      await waitFor(() => expect(downloaded).toHaveLength(2 * press));
      await waitFor(() => expect(bundledNow()).toContain(author()));
      const shown = shownPicture();
      await user().click(arrow("Next photo"));
      await waitFor(() => expect(shownPicture()).not.toBe(shown));
    }
  });

  test("gets four seconds, while the arrows say that they are busy", async () => {
    await renderInApp(<Background />, { storedLocally: cachedFeed });
    await waitFor(() => expect(author()).toBe("afternoon 1"));
    expect(isBusy()).toBe("false");

    pictures = "hang";
    downloaded.length = 0;
    await user().click(arrow("Next photo"));
    await waitFor(() => expect(isBusy()).toBe("true"));
    expect(isOff("Next photo")).toBe("false");
    await act(() => vi.advanceTimersByTimeAsync(3000));
    // The old one stays until there is a new one.
    expect(author()).toBe("afternoon 1");
    expect(downloaded).toHaveLength(1);

    await act(() => vi.advanceTimersByTimeAsync(6000));
    expect(downloaded).toHaveLength(2);
    expect(bundledNow()).toContain(author());
    expect(isBusy()).toBe("false");
  });
});

test("a feed that comes while the tab is open waits for the next tab", async () => {
  stubNetwork(async () => ({ ok: true, json: async () => feed }));
  const storage = createMemoryStorage();
  await renderInApp(<Background />, { storage });
  await waitFor(() => expect(bundledNow()).toContain(author()));
  const first = author();
  await settle();
  expect(author()).toBe(first);
  expect(await storage.local.list("cache/feed")).not.toEqual({});
  await user().click(arrow("Next photo"));
  await waitFor(() => expect(author()).not.toBe(first));
  expect(bundledNow()).toContain(author());

  cleanup();
  await renderInApp(<Background />, { storage });

  await waitFor(() => expect(author()).toMatch(/^afternoon \d$/));
});

test("a photo of nobody in particular has no link to its author", async () => {
  const { url, ...nameless } = photo("Anna").author;
  void url;
  await renderInApp(<Background />, {
    storedLocally: {
      "cache/feed": {
        ...cachedFeed["cache/feed"],
        feed: {
          ...feed,
          photos: {
            ...feed.photos,
            afternoon: [{ ...photo("Anna"), author: nameless }],
          },
        },
      },
    },
  });

  await waitFor(() => expect(author()).toBe("Anna"));
  const names = within(document.body)
    .getAllByRole("link")
    .map((link) => link.textContent);
  expect(names).toEqual(["CC BY-SA 4.0", "Wikimedia Commons"]);
});

describe("own photos", () => {
  const ownSource = {
    [settings.backgroundSource.key]: { schema: 1, data: "own-photos" },
  };
  let files: FileStore;
  const add = (...names: string[]) =>
    act(async () => {
      for (const name of names) {
        await files.add(
          { id: name, name, size: 1, createdAt: Date.now(), preview: "" },
          new File([], name),
        );
      }
    });
  const open = (
    stored = ownSource,
    storedLocally: Record<string, unknown> = cachedFeed,
  ) => renderInApp(<Background />, { files, stored, storedLocally });
  const expectShown = (name: string) =>
    waitFor(() => expect(shownPicture()).toBe(name));
  /** How many addresses the bytes of the own photo have had. */
  const addressesOf = (name: string) =>
    vi
      .mocked(URL.createObjectURL)
      .mock.calls.filter(([content]) => (content as File).name === name).length;

  beforeEach(() => {
    files = createTestFiles();
  });

  test("have no author to name, and suit any time of day", async () => {
    await add("one", "two", "three");
    const { list } = files;
    vi.spyOn(files, "list").mockImplementation(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
      return list();
    });
    await open();
    await expectShown("blob:one");
    screen.getByText("Your photo");
    expect(screen.queryAllByRole("link")).toEqual([]);
    // No landscape on the way to it.
    expect(drawn).toEqual(["blob:one"]);

    await user().click(arrow("Next photo"));
    await expectShown("blob:two");
    vi.setSystemTime(new Date(2026, 11, 17, 23, 0));
    await user().click(arrow("Next photo"));
    await expectShown("blob:one");
  });

  test("leave the page to the landscapes until there is one", async () => {
    await open();
    await waitFor(() => expect(author()).toBe("afternoon 1"));

    await add("one");
    await expectShown("blob:one");

    // The next ones wait for an arrow.
    await add("two");
    await settle();
    await expectShown("blob:one");
    await user().click(arrow("Next photo"));
    await expectShown("blob:two");
  });

  test("come and go with the choice in the settings", async () => {
    await add("one");
    const app = await open({});
    await waitFor(() => expect(author()).toBe("afternoon 1"));
    const choose = (source: "own-photos" | "feed") =>
      act(() => app.settings.save(settings.backgroundSource, source));

    await choose("own-photos");
    await expectShown("blob:one");
    await choose("feed");
    await expectShown("blob:afternoon-1");
    // The address of a covered photo is gone, so it needs a new one.
    expect(addressesOf("one")).toBe(1);
    await choose("own-photos");
    await expectShown("blob:one");
    expect(addressesOf("one")).toBe(2);
  });

  test("are shown at once when the user chooses them, recorded and prepared, once also in StrictMode", async () => {
    await add("one");
    const storage = createMemoryStorage();
    const written = vi.spyOn(storage.local, "write");
    const app = await renderInApp(
      <StrictMode>
        <Background />
      </StrictMode>,
      { storage, files, storedLocally: cachedFeed },
    );
    await waitFor(() => expect(author()).toBe("afternoon 1"));
    await settle();

    await act(() => app.settings.save(settings.backgroundSource, "own-photos"));
    await expectShown("blob:one");
    await settle();

    expect(addressesOf("one")).toBe(1);
    expect(await historyOf(storage)).toEqual(["one", "afternoon 1"]);
    const historyWrites = written.mock.calls.filter(([entries]) =>
      Object.keys(entries).some((key) => key.startsWith("history/")),
    );
    expect(historyWrites).toHaveLength(2);
    expect(preparePhotos).toHaveBeenCalledTimes(2);
    expect(preparePhotos).toHaveBeenLastCalledWith(
      expect.objectContaining({
        shown: ownPhotoKey("one"),
        choice: expect.objectContaining({
          source: "own-photos",
          ownPhotos: ["one"],
        }),
      }),
    );
  });

  test("wait for a tab that nobody sees to be seen", async () => {
    await add("one");
    const visibility = vi.spyOn(document, "visibilityState", "get");
    visibility.mockReturnValue("hidden");
    const app = await open({});
    await waitFor(() => expect(author()).toBe("afternoon 1"));

    await act(() => app.settings.save(settings.backgroundSource, "own-photos"));
    await settle();
    expect(author()).toBe("afternoon 1");
    expect(preparePhotos).toHaveBeenCalledOnce();

    visibility.mockReturnValue("visible");
    act(() => void document.dispatchEvent(new Event("visibilitychange")));

    await expectShown("blob:one");
  });

  test("of a single file leave forward off, and back still goes through the history", async () => {
    await add("one");
    await open(ownSource, {
      ...cachedFeed,
      ...shownAt("afternoon 2", before(1000)),
    });
    await expectShown("blob:one");
    expect(isOff("Next photo")).toBe("true");

    await user().click(arrow("Previous photo"));
    await waitFor(() => expect(author()).toBe("afternoon 2"));
    expect(isOff("Next photo")).toBe("false");
    await user().click(arrow("Next photo"));

    await expectShown("blob:one");
  });

  test("do not stay on the page when they are deleted", async () => {
    await add("one", "two");
    await open();
    await expectShown("blob:one");

    await act(() => files.remove("one"));
    await expectShown("blob:two");
    await act(() => files.remove("two"));
    await waitFor(() => expect(author()).toMatch(/^afternoon/));
  });

  test("give way to each other when one cannot be read", async () => {
    await add("one", "two");
    const { read } = files;
    vi.spyOn(files, "read").mockImplementation(async (fileId) =>
      fileId === "one" ? null : read(fileId),
    );
    await open();

    await expectShown("blob:two");
  });

  test("leave the memory when their picture is broken", async () => {
    const revoke = vi.spyOn(URL, "revokeObjectURL");
    await add("broken", "two");
    await open();

    await expectShown("blob:two");
    expect(revoke.mock.calls).toEqual([["blob:broken"]]);
  });

  test("leave the memory once another picture covers them", async () => {
    const revoke = vi.spyOn(URL, "revokeObjectURL");
    await add("one", "two");
    await open();
    await expectShown("blob:one");
    await user().click(arrow("Next photo"));
    await expectShown("blob:two");
    expect(revoke).not.toHaveBeenCalled();

    fireEvent.animationEnd(
      [...document.querySelectorAll("img")].at(-1)!.parentElement!,
    );

    expect(revoke.mock.calls).toEqual([["blob:one"]]);
  });
});

test("a page of landscapes does not even look for found photos", async () => {
  const storage = createMemoryStorage();
  const read = vi.spyOn(storage.local, "read");
  await renderInApp(<Background />, { storage, storedLocally: cachedFeed });
  await waitFor(() => expect(author()).toMatch(/^afternoon/));
  await settle();

  expect(read.mock.calls.flat(2)).not.toContain("cache/openverse");
});

describe("photos for the tags", () => {
  const withTags = (tags: string) => ({
    [settings.backgroundSource.key]: { schema: 1, data: "openverse" },
    [settings.openverseTags.key]: { schema: 1, data: tags },
  });
  const result = (name: string) => ({
    creator: name,
    creator_url: `https://www.flickr.com/people/${name}`,
    license: "by",
    license_version: "2.0",
    license_url: "https://creativecommons.org/licenses/by/2.0/",
    foreign_landing_url: `https://www.flickr.com/photos/${name}`,
    url: `https://live.staticflickr.com/${name}.jpg`,
    width: 2048,
    height: 1365,
  });
  /** Openverse, as long as it answers. */
  const answer = (...names: string[]) => {
    const request = vi.fn(async () => ({
      ok: true,
      json: async () => ({ results: names.map(result) }),
    }));
    stubNetwork(request);
    return request;
  };
  const open = (
    tags: string,
    options: Parameters<typeof renderInApp>[1] = {},
  ) =>
    renderInApp(<Background />, {
      stored: withTags(tags),
      storedLocally: cachedFeed,
      ...options,
    });

  test("name the author, the licence, the site and Openverse", async () => {
    answer("anna");
    await open("lake");
    await waitFor(() => expect(author()).toBe("anna"));

    const links = screen
      .getAllByRole<HTMLAnchorElement>("link")
      .map(({ href, textContent }) => ({ href, text: textContent }));
    const { creator_url, license_url, foreign_landing_url } = result("anna");
    expect(links).toEqual([
      { href: creator_url, text: "anna" },
      { href: license_url, text: "CC BY 2.0" },
      { href: foreign_landing_url, text: "flickr.com" },
      { href: "https://openverse.org/", text: "Openverse" },
    ]);
    screen.getByText(/found with/);
  });

  test("are asked for once, and are there for the next tab", async () => {
    const request = answer("anna", "boris");
    const storage = createMemoryStorage();
    await open("lake", { storage });
    await waitFor(() => expect(author()).toBe("anna"));
    await user().click(arrow("Next photo"));
    await waitFor(() => expect(author()).toBe("boris"));
    await settle();

    cleanup();
    drawn.length = 0;
    const { read } = storage.local;
    vi.spyOn(storage.local, "read").mockImplementation(async (keys) => {
      if (keys.includes("cache/openverse")) {
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
      return read(keys);
    });
    await renderInApp(<Background />, { storage });
    await waitFor(() => expect(author()).toBe("anna"));

    expect(request).toHaveBeenCalledOnce();
    // No landscape on the way to it.
    expect(drawn).toEqual([result("anna").url]);
  });

  test("are asked for once, also when the page stops waiting", async () => {
    const answered = Promise.withResolvers<Response>();
    // Like fetch, it gives up when its signal says so.
    const request = vi.fn(
      (url: string, init?: RequestInit) =>
        new Promise<Response>((resolve, reject) => {
          void url;
          init?.signal?.addEventListener("abort", () =>
            reject(init.signal!.reason as Error),
          );
          void answered.promise.then(resolve);
        }),
    );
    stubNetwork(request);
    const app = await open("lake");
    await waitFor(() => expect(request).toHaveBeenCalledOnce());
    const choose = (source: "openverse" | "feed") =>
      act(() => app.settings.save(settings.backgroundSource, source));

    await choose("feed");
    await settle();
    await choose("openverse");
    answered.resolve(Response.json({ results: [result("anna")] }));

    await waitFor(() => expect(author()).toBe("anna"));
    expect(request).toHaveBeenCalledOnce();
  });

  test("change with the tags", async () => {
    answer("anna", "boris");
    const app = await open("lake");
    await waitFor(() => expect(author()).toBe("anna"));
    await user().click(arrow("Next photo"));
    await waitFor(() => expect(author()).toBe("boris"));

    answer("clara", "dora");
    await act(() => app.settings.save(settings.openverseTags, "sea"));

    await waitFor(() => expect(author()).toBe("clara"));
  });

  test("leave out a picture that is smaller than promised", async () => {
    answer("preview", "anna");
    await open("lake");
    await waitFor(() => expect(author()).toBe("anna"));
    expect(drawn).toContain(result("preview").url);
  });

  test.each([
    { reason: "there are no tags", tags: "", requests: 0 },
    { reason: "nothing has been found", tags: "qwertyzxcv", requests: 2 },
  ])("leave landscapes when $reason", async ({ tags, requests }) => {
    const request = answer();
    await open(tags);

    await waitFor(() => expect(author()).toBe("afternoon 1"));
    await settle();
    expect(request).toHaveBeenCalledTimes(requests);
    expect(author()).toBe("afternoon 1");
  });

  test("are asked for by the tab that the user can see", async () => {
    const request = answer("anna");
    const visibility = vi.spyOn(document, "visibilityState", "get");
    visibility.mockReturnValue("hidden");
    await open("lake");
    await waitFor(() => expect(author()).toMatch(/^afternoon/));
    await settle();
    expect(request).not.toHaveBeenCalled();

    visibility.mockReturnValue("visible");
    act(() => void document.dispatchEvent(new Event("visibilitychange")));

    await waitFor(() => expect(author()).toBe("anna"));
  });

  test("wait for a network before they are asked for", async () => {
    const request = answer("anna");
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    const { storage } = await open("lake");
    await waitFor(() => expect(author()).toBe("afternoon 1"));
    await settle();
    expect(request).not.toHaveBeenCalled();
    expect(await storage.local.list("cache/openverse")).toEqual({});

    act(() => void window.dispatchEvent(new Event("online")));

    await waitFor(() => expect(author()).toBe("anna"));
  });
});
