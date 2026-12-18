import { expect } from "@playwright/test";
import {
  extensionUrl,
  launchWithExtension,
  test,
} from "../support/extension-test.ts";
import {
  addMusic,
  dropOnPage,
  expectToPlay,
  player,
  playlistTitles,
} from "../support/music.ts";

test("music added by the button comes first and plays", async ({ page }) => {
  await addMusic(
    page,
    "tone-a.mp3",
    "broken.mp3",
    "tone-b.mp3",
    "notes.pdf",
    "tone-c.mp3",
  );

  await expect(
    player(page).getByText("Added 3 of 5: 2 files cannot be played here."),
  ).toBeVisible();
  expect((await playlistTitles(page)).slice(0, 4)).toEqual([
    "tone-a",
    "tone-b",
    "tone-c",
    "Aria from the Goldberg Variations",
  ]);
  await expectToPlay(page);
});

test("a PDF dropped on the page leaves it in place, and a song goes to the player", async ({
  page,
}) => {
  await dropOnPage(page, "notes.pdf", "application/pdf");

  await expect(
    player(page).getByText("Added 0 of 1: 1 file cannot be played here."),
  ).toBeVisible();
  expect(page.url()).toBe(extensionUrl);
  await dropOnPage(page, "tone-a.mp3", "audio/mpeg");
  await expect(player(page).getByText("Added 1 of 1.")).toBeVisible();
  expect((await playlistTitles(page))[0]).toBe("tone-a");
});

test("the music of the user is still there after the browser restarts", async ({
  contextOptions,
  locale,
}) => {
  const profile = test.info().outputPath("profile");
  const before = await launchWithExtension(profile, {
    ...contextOptions,
    locale,
  });
  const page = await before.newPage();
  await page.goto(extensionUrl);
  await addMusic(page, "tone-a.mp3");
  await expect(player(page).getByText("Added 1 of 1.")).toBeVisible();
  await before.close();

  const after = await launchWithExtension(profile, {
    ...contextOptions,
    locale,
  });
  const again = await after.newPage();
  await again.goto(extensionUrl);
  expect((await playlistTitles(again))[0]).toBe("tone-a");
  await expectToPlay(again);
  await after.close();
});
