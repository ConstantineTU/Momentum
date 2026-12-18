import { expect } from "@playwright/test";
import { credit } from "../support/background.ts";
import { addBookmark, openLinks } from "../support/bookmarks.ts";
import { test } from "../support/demo-test.ts";

test("the note about the demo can be closed for good", async ({ page }) => {
  const note = page.getByText(/^This is a demo\./);
  await expect(note).toBeVisible();

  await page.getByRole("button", { name: "Close the note" }).click();
  await expect(note).toBeHidden();
  await page.reload();

  await expect(credit(page)).toBeVisible();
  await expect(note).toBeHidden();
});

test("the demo keeps its data in this browser, under a prefix of its own", async ({
  page,
}) => {
  await page.getByRole("button", { name: "Close the note" }).click();
  await openLinks(page);
  await addBookmark(page, "example.com");
  const bookmark = page.getByRole("link", { name: "example.com" });

  // The icon of the site, or its first letter where the site has none.
  await expect(
    bookmark
      .locator("img")
      .or(bookmark.getByText("E", { exact: true }))
      .first(),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByRole("switch", { name: "Quote" }).click();

  const keys = await page.evaluate(() => Object.keys(localStorage));
  expect(keys.filter((key) => !key.startsWith("momentum:v1:"))).toEqual([]);
  expect(keys).toEqual(
    expect.arrayContaining([
      expect.stringMatching(/^momentum:v1:local:bookmarks\//),
      expect.stringMatching(/^momentum:v1:sync:settings\//),
      "momentum:v1:local:demo/note-closed",
    ]),
  );
});
