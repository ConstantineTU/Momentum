import { settings } from "@momentum/core";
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

test("a browser that keeps no files says so before any are added", async () => {
  await openOwnPhotos({ files: createTestFiles("temporary") });
  expect(screen.getByText(english.notices.temporaryFiles)).toBeTruthy();

  cleanup();
  await openOwnPhotos();
  expect(screen.queryByText(english.notices.temporaryFiles)).toBeNull();
});
