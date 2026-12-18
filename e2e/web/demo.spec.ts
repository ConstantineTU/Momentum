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
  // The form closes once the bookmark is saved; an earlier Escape would only
  // close the form.
  await expect(page.getByRole("textbox", { name: "Address" })).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Links" })).toBeHidden();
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

test("the demo has an icon and a preview for links", async ({
  page,
  request,
}) => {
  const icons = await page
    .locator('link[rel="icon"], link[rel="apple-touch-icon"]')
    .evaluateAll((links) =>
      links.map((link) => (link as HTMLLinkElement).href),
    );
  expect(icons).toHaveLength(3);
  for (const icon of icons) expect((await request.get(icon)).ok()).toBe(true);

  const preview = await page
    .locator('meta[property="og:image"]')
    .getAttribute("content");
  expect(preview).toBe("https://constantinetu.github.io/Momentum/preview.jpg");
  // The same picture, served by this build.
  const served = await request.get(
    new URL(new URL(preview!).pathname, page.url()).href,
  );
  expect(served.headers()["content-type"]).toBe("image/jpeg");
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    "content",
    /new-tab dashboard/,
  );
});
