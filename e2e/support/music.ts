import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, type Page } from "@playwright/test";

const folder = join(import.meta.dirname, "../fixtures/audio");

export const player = (page: Page) =>
  page.getByRole("region", { name: "Music" });

export const playerButton = (page: Page, name: string) =>
  player(page).getByRole("button", { name, exact: true });

/** Adds files of the fixtures by the button of the player. */
export const addMusic = (page: Page, ...names: string[]) =>
  player(page)
    .getByLabel(/Add your music/)
    .setInputFiles(names.map((name) => join(folder, name)));

/** Drops a file of the fixtures on the background, as from the desktop. */
export async function dropOnPage(page: Page, name: string, type: string) {
  // The page draws itself once it has read the storage.
  await expect(player(page).getByLabel(/Add your music/)).toBeVisible();
  const bytes = [...readFileSync(join(folder, name))];
  await page.evaluate(
    ({ bytes, name, type }) => {
      const transfer = new DataTransfer();
      transfer.items.add(new File([new Uint8Array(bytes)], name, { type }));
      for (const event of ["dragenter", "dragover", "drop"]) {
        document.body.dispatchEvent(
          new DragEvent(event, {
            dataTransfer: transfer,
            bubbles: true,
            cancelable: true,
          }),
        );
      }
    },
    { bytes, name, type },
  );
}

/** The titles in the playlist, from the top. */
export async function playlistTitles(page: Page): Promise<string[]> {
  await playerButton(page, "Playlist").click();
  const titles = await page
    .getByRole("list", { name: "Playlist" })
    .getByRole("listitem")
    .locator("button > span:first-child")
    .allTextContents();
  await page.keyboard.press("Escape");
  return titles;
}

/** Plays the track on top and waits until the browser really plays it. */
export async function expectToPlay(page: Page) {
  await playerButton(page, "Play").click();
  await expect
    .poll(() =>
      player(page)
        .locator("audio")
        .evaluate((audio: HTMLAudioElement) => audio.currentTime),
    )
    .toBeGreaterThan(0);
}
