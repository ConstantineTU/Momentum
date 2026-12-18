import {
  type FileStore,
  settings,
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
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import bundled from "../../assets/backgrounds/backgrounds.json" with { type: "json" };
import { renderInApp } from "../../testing/render-in-app.tsx";
import { createTestFiles } from "../../testing/test-files.ts";
import { Background } from "./Background.tsx";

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
  source: "https://commons.wikimedia.org/wiki/File:Lake.jpg",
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

/** What happens to the pictures of the feed. */
let pictures: "arrive" | "fail" | "hang";
const asked: string[] = [];
class FakeImage {
  naturalWidth = 1920;
  onload = () => {};
  onerror = () => {};
  readonly decode = () => Promise.resolve();
  set src(url: string) {
    asked.push(url);
    // A site that promised more.
    if (url.includes("preview")) this.naturalWidth = 1024;
    if (url === "blob:broken") {
      queueMicrotask(() => this.onerror());
    } else if (!url.includes("wikimedia") || pictures === "arrive") {
      queueMicrotask(() => this.onload());
    } else if (pictures === "fail") {
      queueMicrotask(() => this.onerror());
    }
  }
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(noon);
  vi.stubGlobal("Image", FakeImage);
  pictures = "arrive";
  asked.length = 0;
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const user = () => userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
const settle = () => act(() => vi.advanceTimersByTimeAsync(50));
const startAt = (index: number, amount: number) =>
  vi.spyOn(Math, "random").mockReturnValue((index + 0.5) / amount);
const arrow = (name: "Next photo" | "Previous photo") =>
  screen.getByRole("button", { name });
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

test("a first tab without a network has a photo of the package", async () => {
  await renderInApp(<Background />);
  await waitFor(() => expect(author()).toBeTruthy());

  const shown = bundled.afternoon.find(
    (item) => item.picture === shownPicture(),
  )!;
  expect(author()).toBe(shown.author.name);
  expect(screen.getByRole("link", { name: shown.license.name })).toBeTruthy();
});

test("a photo of the feed comes with its author, its licence and its source", async () => {
  const request = vi.fn();
  vi.stubGlobal("fetch", request);
  startAt(1, 3);
  await renderInApp(<Background />, { storedLocally: cachedFeed });
  await waitFor(() => expect(shownPicture()).toBe("afternoon-2"));

  const links = screen
    .getAllByRole<HTMLAnchorElement>("link")
    .map(({ href, textContent }) => ({ href, text: textContent }));
  const { author: person, license, source } = photo("afternoon 2");
  expect(links).toEqual([
    { href: person.url, text: person.name },
    { href: license.url, text: license.name },
    { href: source, text: "Wikimedia Commons" },
  ]);
  // The feed has been checked an hour ago.
  expect(request).not.toHaveBeenCalled();
});

test("the arrows go round within the time of day", async () => {
  startAt(2, 3);
  await renderInApp(<Background />, { storedLocally: cachedFeed });
  await waitFor(() => expect(author()).toBe("afternoon 3"));

  for (const [name, shown] of [
    ["Next photo", "afternoon 1"],
    ["Previous photo", "afternoon 3"],
    ["Previous photo", "afternoon 2"],
  ] as const) {
    await user().click(arrow(name));
    await waitFor(() => expect(author()).toBe(shown));
  }
});

test("the pictures below go when the new one covers them", async () => {
  startAt(0, 3);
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
  expect(pictureNames()).toEqual(["afternoon-1", "afternoon-2", "afternoon-1"]);

  const [, second, third] = document.querySelectorAll("img");
  fireEvent.animationEnd(second!);
  expect(pictureNames()).toEqual(["afternoon-2", "afternoon-1"]);
  fireEvent.animationEnd(third!);
  expect(pictureNames()).toEqual(["afternoon-1"]);
});

test("the evening changes nothing until an arrow is pressed", async () => {
  vi.setSystemTime(new Date(2026, 11, 17, 17, 59));
  startAt(0, 3);
  await renderInApp(<Background />, { storedLocally: cachedFeed });
  await waitFor(() => expect(author()).toBe("afternoon 1"));

  await act(() => vi.advanceTimersByTimeAsync(120_000));
  expect(author()).toBe("afternoon 1");

  await user().click(arrow("Next photo"));
  await waitFor(() => expect(author()).toBe("evening 1"));
});

describe("a picture that does not come", () => {
  test("gives way to the next one, then to the package, and the arrows go on", async () => {
    pictures = "fail";
    startAt(0, 3);
    await renderInApp(<Background />, { storedLocally: cachedFeed });
    await waitFor(() => expect(bundledNow()).toContain(author()));
    expect(asked.map((url) => url.replace(/.*\//, "")).slice(0, 2)).toEqual([
      "afternoon-1.jpg",
      "afternoon-2.jpg",
    ]);
    expect(asked).toHaveLength(3);

    pictures = "arrive";
    await user().click(arrow("Next photo"));

    await waitFor(() => expect(author()).toBe("afternoon 3"));
  });

  test("is never replaced by the photo that is already there", async () => {
    pictures = "fail";
    startAt(0, 4);
    await renderInApp(<Background />, { storedLocally: cachedFeed });

    for (const press of [1, 2, 3, 4]) {
      await waitFor(() => expect(asked).toHaveLength(3 * press));
      await waitFor(() => expect(asked.at(-1)).toContain(shownPicture()));
      const before = shownPicture();
      await user().click(arrow("Next photo"));
      await waitFor(() => expect(shownPicture()).not.toBe(before));
    }
  });

  test("gets four seconds, and the arrows wait with it", async () => {
    startAt(0, 3);
    await renderInApp(<Background />, { storedLocally: cachedFeed });
    await waitFor(() => expect(author()).toBe("afternoon 1"));
    const isBusy = () => arrow("Next photo").getAttribute("aria-busy");
    expect(isBusy()).toBe("false");

    pictures = "hang";
    await user().click(arrow("Next photo"));
    expect(isBusy()).toBe("true");
    await user().click(arrow("Next photo"));
    await act(() => vi.advanceTimersByTimeAsync(3000));
    // The old one stays until there is a new one.
    expect(author()).toBe("afternoon 1");
    expect(asked).toHaveLength(2);

    await act(() => vi.advanceTimersByTimeAsync(6000));
    expect(asked).toHaveLength(4);
    expect(bundledNow()).toContain(author());
    expect(isBusy()).toBe("false");
  });
});

test("a feed that comes while the tab is open waits for the next tab", async () => {
  vi.stubGlobal("fetch", async () => ({ ok: true, json: async () => feed }));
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
  startAt(0, 1);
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
  const open = (stored = ownSource) =>
    renderInApp(<Background />, { files, stored, storedLocally: cachedFeed });
  const expectShown = (name: string) =>
    waitFor(() => expect(shownPicture()).toBe(name));

  beforeEach(() => {
    files = createTestFiles();
    vi.spyOn(URL, "createObjectURL").mockImplementation(
      (content) => `blob:${(content as File).name}`,
    );
  });

  test("have no author to name, and the arrows go through all of them", async () => {
    await add("one", "two", "three");
    const { list } = files;
    vi.spyOn(files, "list").mockImplementation(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
      return list();
    });
    startAt(2, 3);
    await open();
    await expectShown("blob:three");
    screen.getByText("Your photo");
    expect(screen.queryAllByRole("link")).toEqual([]);
    // No landscape on the way to it.
    expect(asked).toEqual(["blob:three"]);

    await user().click(arrow("Next photo"));
    await expectShown("blob:one");
    // They suit any time of day.
    vi.setSystemTime(new Date(2026, 11, 17, 23, 0));
    await user().click(arrow("Next photo"));
    await expectShown("blob:two");
  });

  test("leave the page to the landscapes until there is one", async () => {
    startAt(0, 3);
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
    startAt(0, 3);
    const app = await open({});
    await waitFor(() => expect(author()).toBe("afternoon 1"));
    const choose = (source: "own-photos" | "feed") =>
      act(() => app.settings.save(settings.backgroundSource, source));

    await choose("own-photos");
    await expectShown("blob:one");
    await choose("feed");
    await expectShown("afternoon-1");
    // The address of a covered photo is gone, so it needs a new one.
    expect(URL.createObjectURL).toHaveBeenCalledTimes(1);
    await choose("own-photos");
    await expectShown("blob:one");
    expect(URL.createObjectURL).toHaveBeenCalledTimes(2);
  });

  test("do not stay on the page when they are deleted", async () => {
    await add("one", "two");
    startAt(0, 2);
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
    startAt(0, 2);
    await open();

    await expectShown("blob:two");
  });

  test("leave the memory when their picture is broken", async () => {
    const revoke = vi.spyOn(URL, "revokeObjectURL");
    await add("broken", "two");
    startAt(0, 2);
    await open();

    await expectShown("blob:two");
    expect(revoke.mock.calls).toEqual([["blob:broken"]]);
  });

  test("leave the memory once another picture covers them", async () => {
    const revoke = vi.spyOn(URL, "revokeObjectURL");
    await add("one", "two");
    startAt(0, 2);
    await open();
    await expectShown("blob:one");
    await user().click(arrow("Next photo"));
    await expectShown("blob:two");
    expect(revoke).not.toHaveBeenCalled();

    fireEvent.animationEnd([...document.querySelectorAll("img")].at(-1)!);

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
    vi.stubGlobal("fetch", request);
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

  afterEach(() => vi.unstubAllGlobals());

  test("name the author, the licence, the site and Openverse", async () => {
    answer("anna");
    startAt(0, 1);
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
    startAt(0, 2);
    await open("lake", { storage });
    await waitFor(() => expect(author()).toBe("anna"));
    await user().click(arrow("Next photo"));
    await waitFor(() => expect(author()).toBe("boris"));

    cleanup();
    asked.length = 0;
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
    expect(asked).toEqual([result("anna").url]);
  });

  test("are asked for once, also when the page stops waiting", async () => {
    const answer = Promise.withResolvers<Response>();
    // Like fetch, it gives up when its signal says so.
    const request = vi.fn(
      (address: string, init?: RequestInit) =>
        new Promise<Response>((resolve, reject) => {
          void address;
          init?.signal?.addEventListener("abort", () =>
            reject(init.signal!.reason as Error),
          );
          void answer.promise.then(resolve);
        }),
    );
    vi.stubGlobal("fetch", request);
    const app = await open("lake");
    await waitFor(() => expect(request).toHaveBeenCalledOnce());
    const choose = (source: "openverse" | "feed") =>
      act(() => app.settings.save(settings.backgroundSource, source));

    await choose("feed");
    await settle();
    await choose("openverse");
    answer.resolve(Response.json({ results: [result("anna")] }));

    await waitFor(() => expect(author()).toBe("anna"));
    expect(request).toHaveBeenCalledOnce();
  });

  test("change with the tags, and start anywhere again", async () => {
    answer("anna", "boris");
    startAt(0, 2);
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
    startAt(0, 2);
    await open("lake");
    await waitFor(() => expect(author()).toBe("anna"));
    expect(asked).toContain(result("preview").url);
  });

  test.each([
    { reason: "there are no tags", tags: "", requests: 0 },
    { reason: "nothing has been found", tags: "qwertyzxcv", requests: 2 },
  ])("leave landscapes when $reason", async ({ tags, requests }) => {
    const request = answer();
    startAt(0, 3);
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
    startAt(0, 3);
    const { storage } = await open("lake");
    await waitFor(() => expect(author()).toBe("afternoon 1"));
    await settle();
    expect(request).not.toHaveBeenCalled();
    expect(await storage.local.list("cache/openverse")).toEqual({});

    act(() => void window.dispatchEvent(new Event("online")));

    await waitFor(() => expect(author()).toBe("anna"));
  });
});
