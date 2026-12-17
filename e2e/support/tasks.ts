import type { Page } from "@playwright/test";

/** Opens the panel and adds the tasks, the last one on top. */
export async function addTasks(
  page: Page,
  ...texts: readonly string[]
): Promise<void> {
  await page.getByRole("button", { name: "Tasks" }).click();
  const newTask = page.getByRole("textbox", { name: "New task" });
  for (const text of texts) {
    await newTask.fill(text);
    await newTask.press("Enter");
  }
}
