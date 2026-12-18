import {
  playerRecords,
  type StoragePort,
  widgetVisibility,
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
import { afterEach, expect, test, vi } from "vitest";
import english from "../../i18n/en.json" with { type: "json" };
import { WidgetArea } from "../../layout/WidgetArea.tsx";
import { guardPageDrops } from "../../platform/page-drop-guard.ts";
import { fakeMedia } from "../../testing/fake-media.ts";
import { fakeSpace } from "../../testing/fake-photos.ts";
import { renderInApp } from "../../testing/render-in-app.tsx";
import { createTestTabs } from "../../testing/test-channel.ts";
import { createTestFiles } from "../../testing/test-files.ts";
import { widgets } from "../registry.ts";
import { Player } from "./Player.tsx";
import { starterTracks } from "./tracks.ts";

// happy-dom plays nothing. Here a file plays if it has music in it.
vi.mock("./import/plays-here.ts", () => ({
  playsHere: async (file: Blob) => (await file.text()) === "music",
}));

const user = userEvent.setup();
const words = english.player;
const [first, second, third] = starterTracks as [
  (typeof starterTracks)[number],
  (typeof starterTracks)[number],
  (typeof starterTracks)[number],
];

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

const keep = (track: string, position = 0) => ({
  [playerRecords.track.key]: { schema: 1, data: track },
  [playerRecords.position.key]: { schema: 1, data: position },
});

async function kept(storage: StoragePort, record: { readonly key: string }) {
  // Lets the stores finish what they write.
  await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
  const entries = await storage.local.read([record.key]);
  return (entries[record.key] as { readonly data: unknown } | undefined)?.data;
}

const audioOf = (player: HTMLElement) => player.querySelector("audio")!;
const audio = () => document.querySelector("audio")!;
const button = (name: string) => screen.getByRole("button", { name });
const volume = () => screen.getByRole("slider", { name: words.volume });

test("a first run offers free tracks with their authors and licences", async () => {
  await renderInApp(<Player />);
  const credit = first.credit!;

  expect(screen.getByText(first.title)).toBeTruthy();
  expect(
    screen.getByText(`${credit.composer} · ${credit.author.name}`),
  ).toBeTruthy();
  // Nobody knows the length before the track loads, and nothing loads yet.
  expect(screen.getByText("–:––")).toBeTruthy();
  expect(audio().getAttribute("preload")).toBe("none");

  await user.click(button(words.playlist));
  const entries = within(
    screen.getByRole("list", { name: words.playlist }),
  ).getAllByRole("listitem");
  expect(
    entries.map((entry) => [
      within(entry).getByRole("button").textContent,
      ...within(entry)
        .getAllByRole("link")
        .map((link) => `${link.textContent} ${link.getAttribute("href")}`),
    ]),
  ).toEqual(
    starterTracks.map(({ title, credit }) => [
      `${title}${credit!.composer} · ${credit!.author.name}`,
      `${credit!.license.name} ${credit!.license.url}`,
      `Wikimedia Commons ${credit!.source}`,
    ]),
  );
});

test("next on the last track plays the first one, and previous goes back", async () => {
  fakeMedia();
  await renderInApp(<Player />, { storedLocally: keep(third.id) });

  await user.click(button(words.play));
  expect(screen.getByText("1:40")).toBeTruthy();
  await user.click(button(words.next));

  expect(screen.getByText(first.title)).toBeTruthy();
  expect(audio().getAttribute("src")).toBe(first.url!);
  expect(audio().paused).toBe(false);
  await user.click(button(words.previous));
  expect(screen.getByText(third.title)).toBeTruthy();
  expect(audio().paused).toBe(false);
});

test("a track chosen in the playlist plays", async () => {
  fakeMedia();
  await renderInApp(<Player />);

  await user.click(button(words.playlist));
  await user.click(
    screen.getByRole("button", { name: new RegExp(second.title) }),
  );

  expect(audio().getAttribute("src")).toBe(second.url!);
  expect(audio().paused).toBe(false);
});

test("a track that ends gives way to the next one, which plays", async () => {
  const media = fakeMedia();
  const storage = createMemoryStorage();
  await renderInApp(<Player />, { storage });

  await user.click(button(words.play));
  act(() => media.finish(audio()));

  expect(screen.getByText(second.title)).toBeTruthy();
  expect(audio().paused).toBe(false);
  expect(await kept(storage, playerRecords.track)).toBe(second.id);
  expect(await kept(storage, playerRecords.position)).toBe(0);
});

test("the volume starts at a quarter and is kept", async () => {
  fakeMedia();
  const storage = createMemoryStorage();
  await renderInApp(<Player />, { storage });

  expect(volume().getAttribute("aria-valuenow")).toBe("25");
  expect(audio().volume).toBe(0.25);
  act(() => volume().focus());
  await user.keyboard("{ArrowRight}{ArrowRight}");

  expect(audio().volume).toBe(0.27);
  expect(await kept(storage, playerRecords.volume)).toBe(0.27);
});

test("mute silences the player, which comes back from nothing at 30%", async () => {
  fakeMedia();
  const storage = createMemoryStorage();
  await renderInApp(<Player />, {
    storage,
    storedLocally: { [playerRecords.volume.key]: { schema: 1, data: 0 } },
  });

  await user.click(button(words.unmute));
  expect(volume().getAttribute("aria-valuenow")).toBe("30");
  expect(await kept(storage, playerRecords.volume)).toBe(0.3);

  await user.click(button(words.mute));
  expect(audio().muted).toBe(true);
  expect(volume().getAttribute("aria-valuenow")).toBe("0");
  await user.click(button(words.unmute));
  expect(audio().muted).toBe(false);
  expect(volume().getAttribute("aria-valuenow")).toBe("30");
});

test("the place is kept at most every five seconds and when the page goes", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  const media = fakeMedia();
  const storage = createMemoryStorage();
  await renderInApp(<Player />, { storage });
  const playOn = (seconds: number) => {
    vi.advanceTimersByTime(seconds * 1000);
    act(() => media.advance(audio(), seconds));
  };

  await user.click(button(words.play));
  playOn(3);
  expect(await kept(storage, playerRecords.position)).toBeUndefined();
  playOn(2);
  expect(await kept(storage, playerRecords.position)).toBe(5);
  playOn(4);
  expect(await kept(storage, playerRecords.position)).toBe(5);
  act(() => window.dispatchEvent(new Event("pagehide")));
  expect(await kept(storage, playerRecords.position)).toBe(9);
});

test("a new tab opens the kept track at its place, without playing", async () => {
  fakeMedia();
  await renderInApp(<Player />, { storedLocally: keep(second.id, 42) });

  expect(screen.getByText(second.title)).toBeTruthy();
  expect(screen.getByText("0:42")).toBeTruthy();
  expect(HTMLMediaElement.prototype.play).not.toHaveBeenCalled();
  await user.click(button(words.play));
  expect(audio().currentTime).toBe(42);
});

test("a kept track that has gone gives way to the first one, from its start", async () => {
  fakeMedia();
  await renderInApp(<Player />, { storedLocally: keep("gone", 42) });

  expect(screen.getByText(first.title)).toBeTruthy();
  expect(screen.getByText("0:00")).toBeTruthy();
  await user.click(button(words.play));
  expect(audio().currentTime).toBe(0);
});

test("music in one tab stops it in another, which leaves the place to it", async () => {
  const media = fakeMedia();
  const storage = createMemoryStorage();
  const openTab = createTestTabs();
  await renderInApp(<Player />, { storage, channel: openTab() });
  await renderInApp(<Player />, { storage, channel: openTab() });
  const [tabA, tabB] = screen.getAllByRole("region", { name: "Music" }) as [
    HTMLElement,
    HTMLElement,
  ];

  await user.click(within(tabA).getByRole("button", { name: words.play }));
  act(() => media.advance(audioOf(tabA), 30));
  await user.click(within(tabB).getByRole("button", { name: words.play }));

  expect(audioOf(tabA).paused).toBe(true);
  expect(within(tabA).getByRole("button", { name: words.play })).toBeTruthy();
  expect(audioOf(tabB).paused).toBe(false);
  expect(await kept(storage, playerRecords.position)).toBeUndefined();
});

test("a track that cannot be played gives way to the next one", async () => {
  fakeMedia({ broken: new Set([first.url!]) });
  await renderInApp(<Player />);

  await user.click(button(words.play));

  expect(
    screen.getByText(words.skipped.replace("{{title}}", first.title)),
  ).toBeTruthy();
  expect(screen.getByText(second.title)).toBeTruthy();
  expect(audio().paused).toBe(false);
});

test("once every track has failed, the player stops and says so", async () => {
  fakeMedia({ broken: new Set(starterTracks.map(({ url }) => url!)) });
  await renderInApp(<Player />);

  await user.click(button(words.play));

  expect(screen.getByText(words.stopped)).toBeTruthy();
  expect(button(words.play)).toBeTruthy();
  expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(3);
});

test("hiding the player silences it", async () => {
  fakeMedia();
  const { settings } = await renderInApp(
    <WidgetArea widgets={widgets} place="header-start" />,
  );

  await user.click(button(words.play));
  const element = audio();
  await act(() => settings.save(widgetVisibility.audio, false));

  expect(screen.queryByRole("region", { name: "Music" })).toBeNull();
  expect(element.paused).toBe(true);
});

const song = (name: string, content = "music") =>
  new File([content], name, { type: "audio/mpeg" });

async function filesWithTracks(...names: string[]) {
  const files = createTestFiles();
  for (const [index, name] of names.entries()) {
    await files.add(
      {
        id: `own-${index}`,
        kind: "track",
        name,
        size: 3 * 1024 ** 2,
        createdAt: index,
      },
      new Blob(["music"], { type: "audio/mpeg" }),
    );
  }
  return files;
}

async function playlistTitles() {
  await user.click(button(words.playlist));
  const playlist = screen.getByRole("list", { name: words.playlist });
  const titles = within(playlist)
    .getAllByRole("button", { name: /^(?!Delete)/ })
    .map((item) => item.querySelector("span")!.textContent);
  await user.keyboard("{Escape}");
  return titles;
}

test("tracks of the user come first and play from the browser", async () => {
  fakeMedia();
  const files = await filesWithTracks("Morning walk.mp3", "Evening.mp3");
  await files.add(
    { id: "photo", kind: "photo", name: "lake.jpg", size: 1, createdAt: 9 },
    new Blob(["1600x1200"], { type: "image/jpeg" }),
  );
  await renderInApp(<Player />, { files });

  expect(await screen.findByText("Morning walk")).toBeTruthy();
  expect(await playlistTitles()).toEqual([
    "Morning walk",
    "Evening",
    ...starterTracks.map(({ title }) => title),
  ]);
  await user.click(button(words.play));
  expect(audio().getAttribute("src")).toMatch(/^blob:/);
  expect(audio().paused).toBe(false);
});

test("deleting the track that plays stops it and chooses the next one", async () => {
  fakeMedia();
  const files = await filesWithTracks("Morning.mp3", "Noon.mp3", "Evening.mp3");
  await renderInApp(<Player />, { files });
  await screen.findByText("Morning");
  await user.click(button(words.playlist));
  await user.click(screen.getByRole("button", { name: /^Noon/ }));
  expect(audio().paused).toBe(false);

  // The playlist stays open after a choice.
  expect(screen.getByText("Your music takes 9 MB")).toBeTruthy();
  await user.click(button("Delete: Noon"));

  expect(screen.getByText("Your music takes 6 MB")).toBeTruthy();
  expect(screen.getAllByText("Evening")).toHaveLength(2);
  expect(audio().paused).toBe(true);
  expect((await files.list()).map(({ name }) => name)).toEqual([
    "Morning.mp3",
    "Evening.mp3",
  ]);
});

test("music added by the button comes first, and the summary says what stayed out", async () => {
  fakeMedia();
  fakeSpace();
  const files = createTestFiles();
  await renderInApp(<Player />, { files });

  await user.upload(screen.getByLabelText(new RegExp(words.add)), [
    song("One.mp3"),
    song("Broken.mp3", "noise"),
    song("Two.mp3"),
  ]);

  expect(
    await screen.findByText("Added 2 of 3: 1 file cannot be played here."),
  ).toBeTruthy();
  expect((await playlistTitles()).slice(0, 3)).toEqual([
    "One",
    "Two",
    first.title,
  ]);
});

test("music added while a track plays leaves that track playing", async () => {
  fakeMedia();
  fakeSpace();
  await renderInApp(<Player />);
  await user.click(button(words.play));

  await user.upload(screen.getByLabelText(new RegExp(words.add)), [
    song("One.mp3"),
  ]);

  expect(await screen.findByText("Added 1 of 1.")).toBeTruthy();
  expect(audio().getAttribute("src")).toBe(first.url!);
  expect(audio().paused).toBe(false);
  expect((await playlistTitles()).slice(0, 2)).toEqual(["One", first.title]);
});

test("a file dropped on the page goes to the player, which says what it took", async () => {
  fakeMedia();
  fakeSpace();
  const removeGuard = guardPageDrops();
  await renderInApp(<Player />);
  const drop = (file: File) =>
    act(() => {
      const event = new Event("drop", { bubbles: true, cancelable: true });
      Object.defineProperty(event, "dataTransfer", {
        value: { types: ["Files"], files: [file] },
      });
      document.body.dispatchEvent(event);
    });

  await drop(new File(["%PDF-1.7"], "notes.pdf", { type: "application/pdf" }));
  expect(
    await screen.findByText("Added 0 of 1: 1 file cannot be played here."),
  ).toBeTruthy();
  await drop(song("Rain.mp3"));
  expect(await screen.findByText("Added 1 of 1.")).toBeTruthy();
  expect((await playlistTitles())[0]).toBe("Rain");
  removeGuard();
});

test("where the browser keeps no files, the player says so", async () => {
  await renderInApp(<Player />, { files: createTestFiles("temporary") });

  expect(screen.getByText(english.notices.temporaryFiles)).toBeTruthy();
});

test("a track of the user plays again after a bundled one", async () => {
  // A revoked address cannot be played any more.
  const revoked = new Set<string>();
  vi.spyOn(URL, "revokeObjectURL").mockImplementation(
    (address) => void revoked.add(address),
  );
  fakeMedia({ broken: revoked });
  const files = await filesWithTracks("Morning.mp3");
  await renderInApp(<Player />, { files });
  await screen.findByText("Morning");

  await user.click(button(words.play));
  await user.click(button(words.next));
  expect(audio().getAttribute("src")).toBe(first.url!);
  await user.click(button(words.previous));

  await waitFor(() => expect(audio().getAttribute("src")).toMatch(/^blob:/));
  expect(revoked.has(audio().getAttribute("src")!)).toBe(false);
  expect(audio().paused).toBe(false);
  expect(
    screen.queryByText(words.skipped.replace("{{title}}", "Morning")),
  ).toBeNull();
});

test("a track of the user that cannot be read gives way to the next one", async () => {
  fakeMedia();
  const files = await filesWithTracks("Morning.mp3");
  vi.spyOn(files, "read").mockResolvedValue(null);
  await renderInApp(<Player />, { files });
  await screen.findByText("Morning");

  await user.click(button(words.play));

  expect(
    await screen.findByText(words.skipped.replace("{{title}}", "Morning")),
  ).toBeTruthy();
  expect(audio().getAttribute("src")).toBe(first.url!);
  expect(audio().paused).toBe(false);
});

test("a triple click on a delete button deletes one track", async () => {
  fakeMedia();
  const files = await filesWithTracks("Morning.mp3", "Noon.mp3", "Evening.mp3");
  await renderInApp(<Player />, { files });
  await screen.findByText("Morning");
  await user.click(button(words.playlist));
  // Each click lands on whatever delete button is first by then.
  const clickFirstDelete = (detail: number) =>
    act(async () => {
      fireEvent.click(screen.getAllByRole("button", { name: /^Delete/ })[0]!, {
        detail,
      });
    });

  await clickFirstDelete(1);
  await screen.findByRole("button", { name: "Delete: Noon" });
  await clickFirstDelete(2);
  await clickFirstDelete(3);

  expect((await files.list()).map(({ name }) => name)).toEqual([
    "Noon.mp3",
    "Evening.mp3",
  ]);
});

test("while one tab plays, the device keeps its track and place over a choice in another", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  const media = fakeMedia();
  const storage = createMemoryStorage();
  const openTab = createTestTabs();
  await renderInApp(<Player />, { storage, channel: openTab() });
  await renderInApp(<Player />, { storage, channel: openTab() });
  const [tabA, tabB] = screen.getAllByRole("region", { name: "Music" }) as [
    HTMLElement,
    HTMLElement,
  ];

  await user.click(within(tabA).getByRole("button", { name: words.play }));
  await user.click(within(tabB).getByRole("button", { name: words.next }));
  vi.advanceTimersByTime(5000);
  act(() => media.advance(audioOf(tabA), 5));

  expect(await kept(storage, playerRecords.track)).toBe(first.id);
  expect(await kept(storage, playerRecords.position)).toBe(5);
  expect(within(tabB).getByText(second.title)).toBeTruthy();
  expect(within(tabB).getByText("0:00")).toBeTruthy();
  await user.click(within(tabB).getByRole("button", { name: words.play }));
  expect(audioOf(tabB).currentTime).toBe(0);
  expect(audioOf(tabA).paused).toBe(true);
  expect(await kept(storage, playerRecords.track)).toBe(second.id);
});
