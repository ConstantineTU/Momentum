import { expect, type Locator, type Page } from "@playwright/test";
import { expectAccessible } from "../support/axe.ts";
import { credit } from "../support/background.ts";
import { test } from "../support/demo-test.ts";

const look = (page: Page) => page.locator("html").getAttribute("data-look");
const style = (page: Page, name: string, property: string) =>
  page
    .getByRole("region", { name })
    .evaluate(
      (element, key) => getComputedStyle(element).getPropertyValue(key),
      property,
    );

test("the look of 2021 is chosen in the settings and stays", async ({
  page,
}) => {
  // The page is drawn once its first photo is ready.
  await expect.poll(() => look(page)).toBe("new");
  await page.getByRole("button", { name: "Settings" }).click();

  await page.getByRole("radio", { name: "2021" }).check();
  await page.keyboard.press("Escape");

  await expect.poll(() => look(page)).toBe("2021");
  expect(await style(page, "Music", "font-family")).toContain("Oswald");
  expect(await style(page, "Music", "background-color")).toBe(
    "rgba(0, 0, 0, 0)",
  );
  // The font comes with the page, not from a font service.
  const loaded = await page.evaluate(async () => {
    await document.fonts.ready;
    return document.fonts.check('300 16px "Oswald Variable"');
  });
  expect(loaded).toBe(true);

  await page.reload();
  await expect.poll(() => look(page)).toBe("2021");
});

test("the look of 2021 is accessible and fits the screen", async ({ page }) => {
  // Firefox reports a font download that a reload cuts off as an error, so
  // the page reloads once its text is drawn and its fonts are in.
  await expect(credit(page)).toBeVisible();
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  await page.evaluate(() =>
    localStorage.setItem(
      "momentum:v1:sync:settings/look",
      JSON.stringify({ schema: 1, data: "2021" }),
    ),
  );
  await page.reload();
  await expect(credit(page)).toBeVisible();
  expect(await look(page)).toBe("2021");

  await expectAccessible(page);
  const overflow = await page.evaluate(() => {
    const { scrollWidth, clientWidth } = document.documentElement;
    return scrollWidth - clientWidth;
  });
  expect(overflow).toBeLessThanOrEqual(0);
});

test("the clear look keeps the new font, takes the backing away and fits", async ({
  page,
}) => {
  await page.getByRole("button", { name: "Settings" }).click();

  await page.getByRole("radio", { name: "Clear" }).check();
  await page.keyboard.press("Escape");

  await expect.poll(() => look(page)).toBe("clear");
  expect(await style(page, "Music", "font-family")).toContain("Inter");
  expect(await style(page, "Music", "background-color")).toBe(
    "rgba(0, 0, 0, 0)",
  );
  const shadow = (field: Locator) =>
    field.evaluate((element) => getComputedStyle(element).textShadow);
  // Browsers take the shadow off fields; the name gets it back.
  expect(
    await shadow(page.getByRole("textbox", { name: "Your name" })),
  ).not.toBe("none");
  // A file field hides its own text, and a shadow would show it.
  expect(await shadow(page.locator("input[type=file]").first())).toBe("none");

  await expectAccessible(page);
  const overflow = await page.evaluate(() => {
    const { scrollWidth, clientWidth } = document.documentElement;
    return scrollWidth - clientWidth;
  });
  expect(overflow).toBeLessThanOrEqual(0);
});
