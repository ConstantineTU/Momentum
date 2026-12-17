import type { BrowserContext, Page } from "@playwright/test";

/** Opens a page of its own for every site a bookmark leads to. */
export async function answerForSites(context: BrowserContext): Promise<void> {
  await context.route(/^https:/, (route) =>
    route.request().isNavigationRequest()
      ? route.fulfill({ contentType: "text/html", body: "Another site" })
      : route.fallback(),
  );
}

export const openLinks = (page: Page): Promise<void> =>
  page.getByRole("button", { name: "Links" }).click();

/** Adds it through the form of the open panel. */
export async function addBookmark(
  page: Page,
  address: string,
  title = "",
): Promise<void> {
  await page.getByRole("button", { name: "New bookmark" }).click();
  await page.getByRole("textbox", { name: "Title (optional)" }).fill(title);
  const addressField = page.getByRole("textbox", { name: "Address" });
  await addressField.fill(address);
  await addressField.press("Enter");
}
