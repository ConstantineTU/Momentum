import { extensionUrl, test } from "../support/extension-test.ts";
import { editTasksInTwoTabs } from "../support/two-tabs.ts";

test("two tabs keep each other's tasks", async ({ context, page }) => {
  // Two pages at once are slow to draw without a graphics card.
  test.slow();
  const secondTab = await context.newPage();
  await secondTab.goto(extensionUrl);

  await editTasksInTwoTabs(page, secondTab);
});
