import { expect } from "@playwright/test";
import { expectAccessible } from "../support/axe.ts";
import { extensionUrl, test } from "../support/extension-test.ts";
import { changeSettingsAndReload } from "../support/settings.ts";

test("a new tab is the page of the extension", async ({ page }) => {
  await page.goto("chrome://newtab/");

  await expect(page.getByRole("button", { name: "Settings" })).toBeVisible();
  expect(await page.evaluate(() => location.href)).toBe(extensionUrl);
});

test("the page is accessible", async ({ page }) => {
  await expect(page.getByRole("button", { name: "Settings" })).toBeVisible();

  await expectAccessible(page);
});

test("Chrome's own style for extension pages does not change the text", async ({
  page,
}) => {
  const style = await page.evaluate(() => {
    const { fontFamily, fontSize } = getComputedStyle(document.body);
    return { fontFamily, fontSize };
  });

  expect(style.fontFamily).toContain("Inter Variable");
  expect(style.fontSize).toBe("16px");
});

test("settings survive a reload", async ({ page }) => {
  await changeSettingsAndReload(page);
});

test("an open tab follows a setting that another one stores", async ({
  context,
  page,
}) => {
  const otherTab = await context.newPage();
  await otherTab.goto(extensionUrl);
  await otherTab.evaluate(
    `chrome.storage.sync.set({ "settings/language": { schema: 1, data: "ru" } })`,
  );

  await expect(page.getByRole("button", { name: "Настройки" })).toBeVisible();
});

test("a name typed right before the tab closes is in the next one", async ({
  context,
  page,
}) => {
  await page.getByRole("textbox", { name: "Your name" }).fill("Anna");
  const nextTab = await context.newPage();
  await page.close();

  await nextTab.goto(extensionUrl);
  await expect(nextTab.getByRole("textbox", { name: "Your name" })).toHaveValue(
    "Anna",
  );
});

test("requests to the outside world are answered by the test", async ({
  context,
  page,
}) => {
  await context.route("https://api.open-meteo.com/**", (route) =>
    route.fulfill({ json: { from: "the test" } }),
  );

  const answer = await page.evaluate(() =>
    fetch("https://api.open-meteo.com/v1/forecast").then((response) =>
      response.json(),
    ),
  );

  expect(answer).toEqual({ from: "the test" });
});
