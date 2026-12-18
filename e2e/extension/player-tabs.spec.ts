import { expect, type Page } from "@playwright/test";
import { extensionUrl, test } from "../support/extension-test.ts";

const player = (page: Page) => page.getByRole("region", { name: "Music" });
const button = (page: Page, name: string) =>
  player(page).getByRole("button", { name, exact: true });
const audio = (page: Page) => player(page).locator("audio");

/** The place in the track that the device keeps, if any. */
const keptPosition = (page: Page) =>
  page.evaluate<number | undefined>(
    `chrome.storage.local.get("player/position").then((entries) => entries["player/position"]?.data)`,
  );

test("music in one tab pauses the other, and the playing tab keeps the place", async ({
  context,
  page,
}) => {
  // Two pages at once are slow to draw without a graphics card.
  test.slow();
  await button(page, "Play").click();
  await expect
    .poll(() =>
      audio(page).evaluate((element: HTMLAudioElement) => element.currentTime),
    )
    .toBeGreaterThan(0);

  const secondTab = await context.newPage();
  await secondTab.goto(extensionUrl);
  await button(secondTab, "Play").click();

  await expect(button(page, "Play")).toBeVisible();
  await expect(button(secondTab, "Pause")).toBeVisible();
  expect(
    await audio(page).evaluate((element: HTMLAudioElement) => element.paused),
  ).toBe(true);
  // The playing tab keeps the place every five seconds. That the paused one
  // writes nothing, the unit tests show: here a busy machine starts playing
  // late, so a first write can come at any moment.
  await expect
    .poll(() => keptPosition(secondTab), { timeout: 15_000 })
    .toBeGreaterThan(0);
  expect(
    await audio(page).evaluate((element: HTMLAudioElement) => element.paused),
  ).toBe(true);
});
