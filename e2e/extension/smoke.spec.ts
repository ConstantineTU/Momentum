import { expect } from "@playwright/test";
import { expectAccessible } from "../support/axe.ts";
import { credit } from "../support/background.ts";
import { extensionUrl, test } from "../support/extension-test.ts";
import { changeSettingsAndReload } from "../support/settings.ts";
import { changeCityAndReload } from "../support/weather.ts";

test("a new tab is the page of the extension", async ({ page }) => {
  await page.goto("chrome://newtab/");

  await expect(page.getByRole("button", { name: "Settings" })).toBeVisible();
  expect(await page.evaluate(() => location.href)).toBe(extensionUrl);
});

test("the page is accessible", async ({ page }) => {
  await expect(credit(page)).toBeVisible();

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

// The requests have to get past the security policy of the extension.
test("the weather moves to the chosen city", async ({ page }) => {
  await changeCityAndReload(page);
});
