import { photoKey, type StoragePort } from "@momentum/core";
import { createMemoryStorage } from "@momentum/core/testing";
import { act, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import bundled from "./assets/backgrounds/backgrounds.json" with { type: "json" };
import english from "./i18n/en.json" with { type: "json" };
import { startApp } from "./start-app.tsx";

test("a storage that cannot be read still gives a working page", async () => {
  const reported = vi.fn();
  vi.stubGlobal("reportError", reported);
  const { sync, local } = createMemoryStorage();
  const failure = new Error("Storage is turned off");
  const container = document.body.appendChild(document.createElement("div"));

  await act(() =>
    startApp(container, {
      storage: {
        sync: { ...sync, list: () => Promise.reject(failure) },
        local,
      },
      shell: { linkTarget: "_self" },
    }),
  );

  screen.getByRole("button", { name: "Settings" });
  screen.getByText(english.notices.notLoaded.settings);
  expect(reported).toHaveBeenCalledWith(failure);
});

test("tasks that cannot be read do not look like an empty list", async () => {
  vi.stubGlobal("reportError", vi.fn());
  const { sync, local } = createMemoryStorage();
  const failure = new Error("Storage is turned off");

  await act(() =>
    startApp(document.body.appendChild(document.createElement("div")), {
      storage: {
        sync,
        local: { ...local, list: () => Promise.reject(failure) },
      },
      shell: { linkTarget: "_self" },
    }),
  );

  screen.getByText(english.notices.notLoaded.localData);
});

test("a page that the browser kept for Back starts anew", async () => {
  const reload = vi.spyOn(location, "reload").mockReturnValue();
  await act(() =>
    startApp(document.createElement("div"), {
      storage: createMemoryStorage(),
      shell: { linkTarget: "_self" },
    }),
  );
  const show = (persisted: boolean) =>
    window.dispatchEvent(Object.assign(new Event("pageshow"), { persisted }));

  show(false);
  expect(reload).not.toHaveBeenCalled();

  show(true);
  expect(reload).toHaveBeenCalledOnce();
});

describe("the first frame", () => {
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
  const copy = photo("dunes").images[0]!.url;
  /** A photo of the feed that another tab has prepared for the evening. */
  const preparedSlot = {
    "cache/prepared/0": {
      photo: { from: "web", credit: photo("dunes"), isFound: false },
      copy,
      isCached: true,
      time: "evening",
      signature: "feed",
      isSpare: false,
    },
  };
  const feed = {
    version: 1,
    date: "2026-12-20",
    photos: Object.fromEntries(
      ["night", "morning", "afternoon", "evening"].map((time) => [
        time,
        [photo(`${time} 1`)],
      ]),
    ),
  };

  /** Cache Storage, where the bytes of the prepared photo wait. */
  const keepBytes = () =>
    vi.stubGlobal("caches", {
      open: async () => ({
        match: async (address: string) =>
          address === copy ? new Response("dunes") : undefined,
        put: async () => {},
        keys: async () => [],
        delete: async () => true,
      }),
    });

  /** Pictures are drawn at once. */
  class FakeImage {
    naturalWidth = 1920;
    onload = () => {};
    onerror = () => {};
    readonly decode = () => Promise.resolve();
    set src(_: string) {
      queueMicrotask(() => this.onload());
    }
  }

  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    // The evening has begun five minutes ago.
    vi.setSystemTime(new Date(2026, 11, 20, 18, 5));
    vi.stubGlobal("Image", FakeImage);
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:dunes");
    vi.spyOn(Math, "random").mockReturnValue(0);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  const settle = () => act(() => vi.advanceTimersByTimeAsync(100));
  /** The addresses of the pictures in the page, the one on top last. */
  const pictures = (page: ParentNode) =>
    [...page.querySelectorAll("img")].map(({ src }) => src);
  /**
   * Opens the page, and tells what pictures it has in the frame that first
   * puts it into the container.
   */
  const open = async (storage: StoragePort) => {
    const container = document.body.appendChild(document.createElement("div"));
    const firstFrame: string[] = [];
    const append = container.appendChild.bind(container);
    vi.spyOn(container, "appendChild").mockImplementation((node) => {
      if (node instanceof Element) firstFrame.push(...pictures(node));
      return append(node);
    });
    await act(() =>
      startApp(container, { storage, shell: { linkTarget: "_self" } }),
    );
    return { container, firstFrame };
  };

  test("has the photo prepared for the evening, and the network is not asked for it", async () => {
    keepBytes();
    const request = vi.fn(() => Promise.reject(new TypeError("No network")));
    vi.stubGlobal("fetch", request);
    const storage = createMemoryStorage();
    await storage.local.write(preparedSlot);

    const { container, firstFrame } = await open(storage);
    await settle();

    expect(firstFrame).toEqual(["blob:dunes"]);
    expect(pictures(container)).toEqual(["blob:dunes"]);
    expect(request.mock.calls.flat()).not.toContain(copy);
  });

  test("without a prepared photo and a network has a picture of the package for the time of day, which stays when the feed comes", async () => {
    const answered = Promise.withResolvers<Response>();
    vi.stubGlobal("fetch", (url: string) =>
      url.endsWith("/feed.json")
        ? answered.promise
        : Promise.reject(new TypeError("No network")),
    );
    const storage = createMemoryStorage();

    const { container, firstFrame } = await open(storage);
    const [first, ...others] = firstFrame;
    answered.resolve(Response.json(feed));
    await settle();

    expect(others).toEqual([]);
    expect(bundled.evening.map(({ picture }) => `${picture}.webp`)).toContain(
      first!.replace(/.*\//, ""),
    );
    expect(await storage.local.list("cache/feed")).not.toEqual({});
    expect(pictures(container)).toEqual([first]);
  });

  test("goes into the history once and leaves its slot once, also in StrictMode", async () => {
    keepBytes();
    const storage = createMemoryStorage();
    await storage.local.write(preparedSlot);
    const written = vi.spyOn(storage.local, "write");
    const removed = vi.spyOn(storage.local, "remove");

    // startApp renders in StrictMode.
    await open(storage);
    await settle();

    const historyWrites = written.mock.calls
      .flatMap(([entries]) => Object.keys(entries))
      .filter((key) => key.startsWith("history/"));
    expect(historyWrites).toEqual([
      `history/${photoKey(photo("dunes").source)}`,
    ]);
    expect(removed.mock.calls).toEqual([[["cache/prepared/0"]]]);
  });
});
