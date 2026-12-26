import { expect, type Page } from "@playwright/test";

/**
 * Firefox reports a font download that a reload cuts off as an error. The
 * status is NS_BINDING_ABORTED: a font that is missing or broken has another
 * one or none, and still fails the test.
 */
const cutOffFont = /downloadable font: download failed .* status=2152398850 /;

/** Opens a page for a test and fails the test for every error it reports. */
export async function openWatched(
  page: Page,
  url: string,
  runTest: () => Promise<void>,
): Promise<void> {
  const problems: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error" && !cutOffFont.test(message.text())) {
      problems.push(message.text());
    }
  });
  page.on("pageerror", (error) => problems.push(error.message));

  await page.goto(url);
  await runTest();

  expect(problems).toEqual([]);
}
