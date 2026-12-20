import { expect } from "@playwright/test";
import { expectAccessible } from "../support/axe.ts";
import {
  addBookmark,
  answerForSites,
  openLinks,
} from "../support/bookmarks.ts";
import { test } from "../support/demo-test.ts";

// Playwright drops every request for a favicon.ico and does not report it, so
// this test listens to the browser itself.
test("only the site of a bookmark is asked for its icon", async ({
  browserName,
  context,
  page,
}) => {
  test.skip(
    browserName !== "chromium",
    "Other browsers have no way to listen.",
  );
  // By now the weather has asked for what it needs.
  await expect(page.getByText("3°C")).toBeVisible();
  const network = await context.newCDPSession(page);
  const asked: string[] = [];
  network.on("Network.requestWillBeSent", ({ request }) => {
    // The page downloads the next photos of the feed ahead; they are no icons.
    if (new URL(request.url).hostname !== "thumb.wikimedia.org") {
      asked.push(request.url);
    }
  });
  await network.send("Network.enable");

  await openLinks(page);
  await addBookmark(page, "localhost:3000");
  await addBookmark(page, "nas.local");
  await addBookmark(page, "example.com");

  await expect(page.getByRole("link")).toHaveCount(3);
  await expect.poll(() => asked).toEqual(["https://example.com/favicon.ico"]);
});

test("a bookmark opens next to the demo", async ({ context, page }) => {
  await answerForSites(context);
  await openLinks(page);
  await addBookmark(page, "example.com");

  const opened = context.waitForEvent("page");
  await page.getByRole("link", { name: "example.com" }).click();

  await expect(await opened).toHaveURL("https://example.com/");
  await expect(page.getByRole("dialog", { name: "Links" })).toBeVisible();
});

test("Enter pressed twice adds one bookmark", async ({ page }) => {
  // The form takes keys for as long as it fades out.
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await openLinks(page);
  await page.getByRole("button", { name: "New bookmark" }).click();
  await page.getByRole("textbox", { name: "Address" }).fill("example.com");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");

  await expect(page.getByRole("link", { name: "example.com" })).toBeVisible();
  await expect(page.getByRole("dialog", { name: "Links" })).toBeVisible();
  await expect(page.getByRole("link")).toHaveCount(1);
});

test("a name that cannot be decoded is shown as it is", async ({
  browserName,
  page,
}) => {
  test.skip(browserName === "firefox", "Firefox refuses such a name.");
  await openLinks(page);
  await addBookmark(page, "xn--0.com");

  await expect(page.getByRole("link", { name: "xn--0.com" })).toBeVisible();
});

test("the bookmarks and their form are accessible", async ({ page }) => {
  await openLinks(page);
  await addBookmark(page, "example.com", "Example");
  await expectAccessible(page);

  await addBookmark(page, "javascript:alert(1)");
  await expect(page.getByRole("alert")).toBeVisible();
  await expectAccessible(page);
});
