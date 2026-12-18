import {
  playerRecords,
  type StoragePort,
  widgetVisibility,
} from "@momentum/core";
import { createMemoryStorage } from "@momentum/core/testing";
import { act, cleanup, screen, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vitest";
import english from "../../i18n/en.json" with { type: "json" };
import { WidgetArea } from "../../layout/WidgetArea.tsx";
import { fakeMedia } from "../../testing/fake-media.ts";
import { renderInApp } from "../../testing/render-in-app.tsx";
import { createTestTabs } from "../../testing/test-channel.ts";
import { widgets } from "../registry.ts";
import { Player } from "./Player.tsx";
import { starterTracks } from "./tracks.ts";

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
  expect(
    screen
      .getByRole("link", { name: credit.license.name })
      .getAttribute("href"),
  ).toBe(credit.license.url);
  expect(
    screen
      .getByRole("link", { name: "Wikimedia Commons" })
      .getAttribute("href"),
  ).toBe(credit.source);
  // Nobody knows the length before the track loads, and nothing loads yet.
  expect(screen.getByText("–:––")).toBeTruthy();
  expect(audio().getAttribute("preload")).toBe("none");

  await user.click(button(words.playlist));
  const playlist = screen.getByRole("list", { name: words.playlist });
  expect(
    within(playlist)
      .getAllByRole("button")
      .map((item) => item.textContent),
  ).toEqual(
    starterTracks.map(
      ({ title, credit }) =>
        `${title}${credit!.composer} · ${credit!.author.name}`,
    ),
  );
});

test("next on the last track plays the first one, and previous goes back", async () => {
  fakeMedia();
  await renderInApp(<Player />, { storedLocally: keep(third.id) });

  await user.click(button(words.play));
  expect(screen.getByText("1:40")).toBeTruthy();
  await user.click(button(words.next));

  expect(screen.getByText(first.title)).toBeTruthy();
  expect(audio().getAttribute("src")).toBe(first.url);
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

  expect(audio().getAttribute("src")).toBe(second.url);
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
  fakeMedia({ broken: new Set([first.url]) });
  await renderInApp(<Player />);

  await user.click(button(words.play));

  expect(screen.getByRole("status").textContent).toBe(
    words.skipped.replace("{{title}}", first.title),
  );
  expect(screen.getByText(second.title)).toBeTruthy();
  expect(audio().paused).toBe(false);
});

test("once every track has failed, the player stops and says so", async () => {
  fakeMedia({ broken: new Set(starterTracks.map(({ url }) => url)) });
  await renderInApp(<Player />);

  await user.click(button(words.play));

  expect(screen.getByRole("status").textContent).toBe(words.stopped);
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
