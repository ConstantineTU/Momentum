import { expect } from "@playwright/test";
import {
  addBookmark,
  answerForSites,
  openLinks,
} from "../support/bookmarks.ts";
import { test } from "../support/extension-test.ts";

test("a bookmark opens in the same tab", async ({ context, page }) => {
  await answerForSites(context);
  await openLinks(page);
  await addBookmark(page, "example.com");
  await page.getByRole("link", { name: "example.com" }).click();

  await expect(page).toHaveURL("https://example.com/");
  expect(context.pages()).toContain(page);
});
