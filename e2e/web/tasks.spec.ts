import { expect, type Locator, type Page } from "@playwright/test";
import { expectAccessible } from "../support/axe.ts";
import { test } from "../support/demo-test.ts";
import { addTasks } from "../support/tasks.ts";

const tasks = (page: Page) => page.getByRole("listitem");

/** Clicks like a person, with a pause in which the page can move. */
async function doubleClick(target: Locator, pause = 100): Promise<void> {
  const { mouse } = target.page();
  await target.hover();
  await mouse.down();
  await mouse.up();
  await target.page().waitForTimeout(pause);
  await mouse.down({ clickCount: 2 });
  await mouse.up({ clickCount: 2 });
}

test("the task list and its menu are accessible", async ({ page }) => {
  await addTasks(page, "Buy milk");
  await expect(page.getByRole("checkbox", { name: "Buy milk" })).toBeVisible();
  await expectAccessible(page);

  await page.getByRole("button", { name: "Clear" }).click();
  await expect(page.getByRole("button", { name: "All tasks" })).toBeVisible();
  await expectAccessible(page);
});

// The task stays in the list until its animation ends, so there has to be one.
test("a finished task leaves the list with much motion and with little", async ({
  page,
}) => {
  await addTasks(page, "Buy milk", "Call home", "Read");

  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.getByRole("checkbox", { name: "Buy milk" }).click();
  await expect(tasks(page)).toHaveText(["Read", "Call home"]);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.getByRole("checkbox", { name: "Call home" }).click();
  await expect(tasks(page)).toHaveText(["Read"]);

  await page.getByRole("tab", { name: "Done" }).click();
  await expect(tasks(page)).toHaveText(["Call home", "Buy milk"]);
});

test("a double click on a task or its button counts once", async ({ page }) => {
  await addTasks(page, "Buy milk", "Call home", "Read", "Walk");

  await doubleClick(page.getByRole("checkbox", { name: "Walk" }));
  await expect(tasks(page)).toHaveText(["Read", "Call home", "Buy milk"]);

  await doubleClick(page.getByRole("button", { name: "Delete: Read" }));
  await expect(tasks(page)).toHaveText(["Call home", "Buy milk"]);
});

for (const { speed, pause } of [
  { speed: "quick", pause: 50 },
  // By the second click the menu is gone, and the list behind it gets it.
  { speed: "slow", pause: 300 },
]) {
  test(`a ${speed} double click on "Done tasks" leaves the active ones alone`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    // So low that the menu opens over the list.
    await page.setViewportSize({ width: 700, height: 420 });
    await addTasks(page, "Buy milk", "Call home", "Read", "Walk", "Sleep");
    await page.getByRole("checkbox", { name: "Sleep" }).click();
    const active = ["Walk", "Read", "Call home", "Buy milk"];
    await expect(tasks(page)).toHaveText(active);

    await page.getByRole("button", { name: "Clear" }).click();
    await doubleClick(page.getByRole("button", { name: "Done tasks" }), pause);

    await expect(page.getByRole("dialog", { name: "Clear" })).toBeHidden();
    await expect(page.getByRole("tab", { name: "Done" })).toHaveText("Done");
    await expect(tasks(page)).toHaveText(active);
  });
}
