import { expect, type Page } from "@playwright/test";
import { credit } from "../support/background.ts";
import { addBookmark, openLinks } from "../support/bookmarks.ts";
import { test } from "../support/demo-test.ts";
import { addTasks } from "../support/tasks.ts";

test.use({ viewport: { width: 360, height: 740 } });

/** Not innerWidth: a phone zooms out from a page that is too wide. */
const overflow = (page: Page) =>
  page.evaluate(() => {
    const { scrollWidth, clientWidth } = document.documentElement;
    return scrollWidth - clientWidth;
  });

test("a screen of 360 by 740 shows every widget and scrolls only down", async ({
  page,
}) => {
  await expect(credit(page)).toBeVisible();

  for (const region of ["Music", "Weather"]) {
    await expect(page.getByRole("region", { name: region })).toBeVisible();
  }
  await expect(page.getByRole("figure")).toBeVisible();
  await expect(
    page.getByText(/^Good (morning|afternoon|evening|night),/),
  ).toBeVisible();
  expect(await overflow(page)).toBeLessThanOrEqual(0);
});

test("every panel opens in full on a screen of 360 by 740", async ({
  page,
}) => {
  await expect(credit(page)).toBeVisible();
  // Each one opens with what it holds, so that long content is measured too.
  const panels = {
    Tasks: () =>
      addTasks(page, "A task with a rather long name, to see it wrap"),
    Links: async () => {
      await openLinks(page);
      await addBookmark(page, "example.com");
      // The form closes once the bookmark is saved; an earlier Escape would
      // only close the form.
      await expect(page.getByRole("textbox", { name: "Address" })).toBeHidden();
    },
    Settings: () => page.getByRole("button", { name: "Settings" }).click(),
  };

  for (const [name, open] of Object.entries(panels)) {
    await open();
    const panel = page.getByRole("dialog", { name });
    await expect(panel).toBeVisible();

    // Even with reduced motion a panel slides in for one frame, so it is
    // measured once it has come to rest, as the menus on a phone are.
    const edges = async () => {
      const box = (await panel.boundingBox())!;
      return { left: box.x, right: box.x + box.width };
    };
    await expect
      .poll(async () => (await edges()).left)
      .toBeGreaterThanOrEqual(0);
    await expect
      .poll(async () => (await edges()).right)
      .toBeLessThanOrEqual(360);
    await expect.poll(() => overflow(page)).toBeLessThanOrEqual(0);
    await page.keyboard.press("Escape");
    await expect(panel).toBeHidden();
  }
});
