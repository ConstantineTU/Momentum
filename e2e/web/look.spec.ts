import { expect, type Page } from "@playwright/test";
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
  expect(await look(page)).toBe("new");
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
