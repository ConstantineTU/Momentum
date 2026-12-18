import { expect } from "@playwright/test";
import { test } from "../support/demo-test.ts";
import {
  addMusic,
  expectToPlay,
  player,
  playlistTitles,
} from "../support/music.ts";

test("music added by the button comes first and plays", async ({
  page,
  browserName,
}) => {
  test.skip(
    browserName === "webkit" && process.platform === "win32",
    "The WebKit of Playwright for Windows opens no audio file.",
  );
  // WAV, as some builds of the browsers play no MP3.
  await addMusic(page, "tone-a.wav");

  await expect(player(page).getByText("Added 1 of 1.")).toBeVisible();
  expect((await playlistTitles(page))[0]).toBe("tone-a");
  // On the Linux runner the time of a track never moves in Firefox.
  if (browserName === "firefox" && process.platform === "linux") return;
  await expectToPlay(page);
});
