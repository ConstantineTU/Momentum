import { expect, type Page } from "@playwright/test";

/** Opens a page for a test and fails the test for every error it reports. */
export async function openWatched(
  page: Page,
  url: string,
  runTest: () => Promise<void>,
): Promise<void> {
  const problems: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(message.text());
  });
  page.on("pageerror", (error) => problems.push(error.message));

  await page.goto(url);
  await runTest();

  expect(problems).toEqual([]);
}
