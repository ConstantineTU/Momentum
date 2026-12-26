import { expect, test } from "@playwright/test";
import { answerExternalRequests } from "../support/external-routes.ts";
import { openWatched } from "../support/open-watched.ts";

const textFont = /\/inter-latin-.*\.woff2$/;

test.skip(
  ({ browserName }) => browserName !== "firefox",
  "Only Firefox reports a font download that was cut off.",
);

test.beforeEach(({ context }) => answerExternalRequests(context));

test("a font download that a reload cuts off is no problem", async ({
  context,
  page,
}) => {
  // The first download never gets an answer, so the reload always cuts it off.
  const fontAsked = Promise.withResolvers<undefined>();
  await context.route(textFont, () => fontAsked.resolve(undefined), {
    times: 1,
  });

  await openWatched(page, "./", async () => {
    await fontAsked.promise;
    await page.reload();
  });
});

test("a missing font is a problem", async ({ context, page }) => {
  await context.route(textFont, (route) => route.fulfill({ status: 404 }));

  const report = page.waitForEvent("console", (message) =>
    message.text().includes("downloadable font"),
  );

  const visit = openWatched(page, "./", async () => {
    await report;
  });

  await expect(visit).rejects.toThrow("downloadable font: download failed");
});
