import { test as base } from "@playwright/test";
import { answerExternalRequests } from "./external-routes.ts";
import { openWatched } from "./open-watched.ts";

/** Each test starts with the web demo open. */
export const test = base.extend<{ openedApp: undefined }>({
  openedApp: [
    async ({ context, page }, provide) => {
      await answerExternalRequests(context);
      await openWatched(page, "./", () => provide(undefined));
    },
    { auto: true },
  ],
});
