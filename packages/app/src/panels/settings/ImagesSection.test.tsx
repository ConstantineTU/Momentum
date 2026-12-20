import {
  collectionItems,
  createRecordStore,
  history,
  localRecords,
  settings,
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
import english from "../../i18n/en.json" with { type: "json" };
import russian from "../../i18n/ru.json" with { type: "json" };
import { fakePhotos, photoFile } from "../../testing/fake-photos.ts";
import { renderInApp } from "../../testing/render-in-app.tsx";
import { createTestFiles } from "../../testing/test-files.ts";
import { ImagesSection } from "./ImagesSection.tsx";

beforeEach(() => fakePhotos());
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const ownSource = {
  [settings.backgroundSource.key]: { schema: 1, data: "own-photos" },
};
const openOwnPhotos = async (options: Parameters<typeof renderInApp>[1] = {}) =>
  renderInApp(<ImagesSection />, { stored: ownSource, ...options });

const field = () =>
  document.querySelector<HTMLInputElement>("input[type=file]")!;
/** Like a drop, which the field does not check for the type. */
const add = (...files: File[]) =>
  act(async () => {
    fireEvent.change(field(), { target: { files } });
  });
const names = () =>
  screen.queryAllByRole("listitem").map((item) => item.textContent);

test("the choice of the photos goes to the other devices", async () => {
  const { storage } = await renderInApp(<ImagesSection />);
  expect(
    screen.getByRole<HTMLInputElement>("radio", { name: "Landscapes" }).checked,
  ).toBe(true);
  screen.getByText(english.images.aboutFeed);

  await userEvent.click(screen.getByRole("radio", { name: "My photos" }));

  expect(await storage.sync.list("")).toEqual(ownSource);
  expect(screen.queryByText(english.images.aboutFeed)).toBeNull();
  await screen.findByText(english.ownPhotos.none);
});

test("added photos are listed with their size, the newest first", async () => {
  await openOwnPhotos();
  const file = photoFile("lake.jpg");
  Object.defineProperty(file, "size", { value: 3 * 1024 ** 2 });

  await add(photoFile("sea.jpg", "6000x4000"), file);

  await waitFor(() =>
    expect(names()).toEqual(["lake.jpg3 MB", "sea.jpg0.1 MB"]),
  );
  screen.getByText("In all: 3 MB");
  expect(document.querySelector("img")!.src).toBe("data:,160x120");
  expect(screen.queryByText(english.ownPhotos.none)).toBeNull();
  expect(field().value).toBe("");
});

test("the field says that it is busy until everything is stored", async () => {
  const files = createTestFiles();
  const storing = Promise.withResolvers<void>();
  const { add: store } = files;
  vi.spyOn(files, "add").mockImplementation((file, content) =>
    storing.promise.then(() => store(file, content)),
  );
  await openOwnPhotos({ files });

  await add(photoFile("lake.jpg"));
  expect(field().getAttribute("aria-busy")).toBe("true");
  screen.getByText(english.ownPhotos.adding);

  await act(async () => storing.resolve());
  await screen.findByText(english.ownPhotos.add);
  expect(field().getAttribute("aria-busy")).toBe("false");
});

describe("a file that cannot be added", () => {
  const refusals = () =>
    within(screen.getByRole("alert"))
      .queryAllByRole("listitem")
      .map((item) => item.textContent);

  test("is named with the reason, and the others get in", async () => {
    await openOwnPhotos();
    const huge = photoFile("huge.png");
    Object.defineProperty(huge, "size", { value: 51 * 1024 ** 2 });

    await add(
      photoFile("IMG_1.heic", "ftypheic", "image/heic"),
      photoFile("lake.jpg"),
      huge,
      photoFile("logo.svg", "100x100", "image/svg+xml"),
    );

    await waitFor(() =>
      expect(refusals()).toEqual([
        "IMG_1.heic cannot be opened here. JPEG, PNG, WebP and AVIF can.",
        "huge.png is larger than 50 MB.",
        "logo.svg cannot be opened here. JPEG, PNG, WebP and AVIF can.",
      ]),
    );
    screen.getByText("lake.jpg");

    await add(photoFile("sea.jpg"));
    await screen.findByText("sea.jpg");
    expect(refusals()).toEqual([]);
  });

  test("has no room", async () => {
    fakePhotos({ quota: 1 });
    await openOwnPhotos();

    await add(photoFile("lake.jpg"));

    await waitFor(() =>
      expect(refusals()).toEqual(["There is no room for lake.jpg."]),
    );
    screen.getByText(english.ownPhotos.none);
  });
});

test("a photo deleted in one tab is gone in all of them", async () => {
  const files = createTestFiles();
  const storage = createMemoryStorage();
  await openOwnPhotos({ files, storage });
  await add(photoFile("lake.jpg"), photoFile("sea.jpg"));
  await screen.findByText("In all: 0.1 MB");

  // Another tab on the same files.
  const photos = await files.list();
  await act(() => files.remove(photos[0]!.id));
  await waitFor(() => expect(names()).toEqual(["sea.jpg0.1 MB"]));

  await userEvent.click(
    screen.getByRole("button", { name: "Delete: sea.jpg" }),
  );
  await screen.findByText(english.ownPhotos.none);
  expect(await files.list()).toEqual([]);
});

test("a deleted photo leaves the history too, in every tab", async () => {
  const files = createTestFiles();
  await files.add(
    {
      id: "lake",
      kind: "photo",
      name: "lake.jpg",
      size: 1000,
      createdAt: 1,
      preview: "data:,160x120",
    },
    photoFile("lake.jpg"),
  );
  const storage = createMemoryStorage();
  const shown = (photo: object, shownAt: number) => ({
    schema: 1,
    data: { photo, shownAt },
  });
  await storage.local.write({
    "history/own-lake": shown({ from: "own", fileId: "lake" }, 2),
    "history/0123456789abcdef": shown(
      { from: "package", picture: "aurora-alaska" },
      1,
    ),
  });
  await openOwnPhotos({ files, storage });
  // Another tab on the same storage.
  const otherTab = createRecordStore({
    area: storage.local,
    backup: storage.local,
    records: localRecords,
  });
  await otherTab.load();
  const keptThere = () => [
    ...collectionItems(otherTab.getState(), history).keys(),
  ];
  expect(keptThere()).toEqual(["own-lake", "0123456789abcdef"]);

  await userEvent.click(
    await screen.findByRole("button", { name: "Delete: lake.jpg" }),
  );

  await screen.findByText(english.ownPhotos.none);
  await waitFor(() => expect(keptThere()).toEqual(["0123456789abcdef"]));
  expect(Object.keys(await storage.local.list("history/"))).toEqual([
    "history/0123456789abcdef",
  ]);
});

test("a browser that keeps no files says so before any are added", async () => {
  await openOwnPhotos({ files: createTestFiles("temporary") });
  expect(screen.getByText(english.notices.temporaryFiles)).toBeTruthy();

  cleanup();
  await openOwnPhotos();
  expect(screen.queryByText(english.notices.temporaryFiles)).toBeNull();
});

describe("photos by tags", () => {
  const result = {
    creator: "Anna",
    creator_url: null,
    license: "cc0",
    license_version: "1.0",
    license_url: "https://creativecommons.org/publicdomain/zero/1.0/",
    foreign_landing_url: "https://example.com/photos/1",
    url: "https://example.com/1.jpg",
    width: 2048,
    height: 1365,
  };
  const openTags = async () => {
    const app = await renderInApp(<ImagesSection />);
    await userEvent.click(screen.getByRole("radio", { name: "By tags" }));
    return { ...app, tags: screen.getByRole("textbox", { name: "Tags" }) };
  };
  const answer = (accepted: boolean, results: object[] = []) => {
    const request = vi.fn(async (address: string) => {
      void address;
      return {
        ok: accepted,
        status: accepted ? 200 : 503,
        json: async () => (accepted ? { results } : {}),
      };
    });
    vi.stubGlobal("fetch", request);
    return request;
  };
  /** Openverse refuses for a while: the address has made all its searches. */
  const refuse = (seconds: number) => {
    const request = vi.fn(async (address: string) => {
      void address;
      const detail = `Request was throttled. Expected available in ${seconds} seconds.`;
      return { ok: false, status: 429, json: async () => ({ detail }) };
    });
    vi.stubGlobal("fetch", request);
    return request;
  };
  const expectMessage = (message: string) =>
    waitFor(() => expect(screen.getByRole("status").textContent).toBe(message));

  test("are looked for when the tags are complete", async () => {
    const request = answer(true, [result, result]);
    const { tags, storage } = await openTags();
    await expectMessage(english.tags.none);
    screen.getByText(english.tags.about);

    await userEvent.type(tags, "mountains, lake");
    await act(() => new Promise((resolve) => setTimeout(resolve, 600)));
    // The service answers ten searches a day.
    expect(request).not.toHaveBeenCalled();
    await userEvent.keyboard("{Enter}");

    await expectMessage("Photos found: 2");
    expect(request).toHaveBeenCalledOnce();
    expect(request.mock.calls[0]![0]).toContain("q=mountains+lake&");
    expect(await storage.sync.list("settings/openverse-tags")).toEqual({
      [settings.openverseTags.key]: { schema: 1, data: "mountains, lake" },
    });
  });

  test("nothing found is told under the field", async () => {
    answer(true);
    const { tags } = await openTags();

    await userEvent.type(tags, "qwertyzxcv{Enter}");

    await expectMessage(english.tags.nothing);
  });

  test("Openverse gets half a minute to answer", async () => {
    answer(true, [result]);
    const timeout = vi.spyOn(AbortSignal, "timeout");
    const { tags } = await openTags();

    await userEvent.type(tags, "lake{Enter}");

    await expectMessage("Photos found: 1");
    // It counts a search that is cut short all the same.
    expect(timeout).toHaveBeenCalledWith(30_000);
  });

  describe("without photos from Openverse", () => {
    const user = () =>
      userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    /** The message with the time of the next try in it. */
    const told = (message: string, when: string) =>
      message.replace("{{when}}", when);
    const search = async (tags: string) => {
      await renderInApp(<ImagesSection />);
      await user().click(screen.getByRole("radio", { name: "By tags" }));
      const field = screen.getByRole("textbox", { name: "Tags" });
      await user().type(field, `${tags}{Enter}`);
    };

    beforeEach(() => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      vi.setSystemTime(new Date(2026, 11, 18, 12, 0));
    });
    afterEach(() => vi.useRealTimers());

    test("tells when it is asked again after a failure", async () => {
      answer(false);
      await search("lake");
      await expectMessage(told(english.tags.failed, "at about 13:00"));
    });

    test("tells when its limit lets the next search be made, and makes it then", async () => {
      const refused = refuse(90);
      await search("lake");
      // 90 seconds after noon, on the next full minute.
      await expectMessage(told(english.tags.limited, "at about 12:02"));
      expect(refused).toHaveBeenCalledOnce();

      const request = answer(true, [result]);
      await act(() => vi.advanceTimersByTimeAsync(2 * 60_000));

      await expectMessage("Photos found: 1");
      expect(request).toHaveBeenCalledOnce();
    });

    test("says when the limit lasts until tomorrow", async () => {
      vi.setSystemTime(new Date(2026, 11, 18, 23, 30));
      refuse(3570);
      await search("lake");
      await expectMessage(
        told(english.tags.limited, "tomorrow at about 00:30"),
      );
    });
  });

  test("a search takes its time", async () => {
    vi.stubGlobal("fetch", () => new Promise(() => {}));
    const { tags } = await openTags();

    await userEvent.type(tags, "lake{Enter}");

    await expectMessage(english.tags.searching);
  });
});

describe("display settings", () => {
  const motionKey = settings.photoMotion.key;
  const autoChangeKey = settings.autoChange.key;

  test.each(["feed", "own-photos", "openverse"] as const)(
    "the first launch has the motion on and the auto-change off, with %s",
    async (source) => {
      const { storage } = await renderInApp(<ImagesSection />, {
        stored: {
          [settings.backgroundSource.key]: { schema: 1, data: source },
        },
      });

      expect(
        screen
          .getByRole("switch", { name: english.images.motion })
          .getAttribute("aria-checked"),
      ).toBe("true");
      expect(
        screen.getByRole<HTMLInputElement>("radio", {
          name: english.images.autoOff,
        }).checked,
      ).toBe(true);
      screen.getByText(english.images.motionHint);
      expect(await storage.sync.list("")).toEqual({
        [settings.backgroundSource.key]: { schema: 1, data: source },
      });
    },
  );

  test("the motion switched off is stored once and shown by another tab", async () => {
    const { storage } = await renderInApp(<ImagesSection />);

    await userEvent.click(
      screen.getByRole("switch", { name: english.images.motion }),
    );

    expect(await storage.sync.list("")).toEqual({
      [motionKey]: { schema: 1, data: false },
    });
    cleanup();
    await renderInApp(<ImagesSection />, { storage });
    expect(
      screen
        .getByRole("switch", { name: english.images.motion })
        .getAttribute("aria-checked"),
    ).toBe("false");
  });

  test("15 minutes is stored once and shown by another tab", async () => {
    const { storage } = await renderInApp(<ImagesSection />);

    await userEvent.click(screen.getByRole("radio", { name: "15 min" }));

    expect(await storage.sync.list("")).toEqual({
      [autoChangeKey]: { schema: 1, data: "15" },
    });
    cleanup();
    await renderInApp(<ImagesSection />, { storage });
    expect(
      screen.getByRole<HTMLInputElement>("radio", { name: "15 min" }).checked,
    ).toBe(true);
  });

  test("the keyboard reaches both controls and uses them", async () => {
    const { storage } = await renderInApp(<ImagesSection />);
    const motion = screen.getByRole("switch", { name: english.images.motion });

    await userEvent.click(screen.getByRole("radio", { name: "Landscapes" }));
    await userEvent.tab();
    expect(document.activeElement).toBe(motion);
    await userEvent.keyboard(" ");
    expect(motion.getAttribute("aria-checked")).toBe("false");

    await userEvent.tab();
    expect(document.activeElement).toBe(
      screen.getByRole("radio", { name: english.images.autoOff }),
    );
    await userEvent.keyboard("{ArrowRight}");
    expect(await storage.sync.list("")).toMatchObject({
      [autoChangeKey]: { schema: 1, data: "5" },
    });
  });

  test("both controls are labelled in Russian", async () => {
    await renderInApp(<ImagesSection />, {
      stored: { [settings.language.key]: { schema: 1, data: "ru" } },
    });

    screen.getByRole("switch", { name: russian.images.motion });
    screen.getByRole("group", { name: russian.images.autoChange });
    screen.getByRole("radio", { name: russian.images.autoOff });
    screen.getByRole("radio", { name: "15 мин" });
  });
});
