import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  type BrowserContextOptions,
  chromium,
  test as base,
} from "@playwright/test";
import { answerExternalRequests } from "./external-routes.ts";
import { openWatched } from "./open-watched.ts";

const extensionPath = join(
  import.meta.dirname,
  "../../apps/extension/.output/chrome-mv3-e2e",
);

/** Chrome derives the ID from the key: sixteen bytes of its hash as letters. */
function readExtensionId(): string {
  const manifest = readFileSync(join(extensionPath, "manifest.json"), "utf8");
  const { key } = JSON.parse(manifest) as { key: string };
  return createHash("sha256")
    .update(Buffer.from(key, "base64"))
    .digest("hex")
    .slice(0, 32)
    .replace(/./g, (digit) => String.fromCharCode(97 + parseInt(digit, 16)));
}

export const extensionUrl = `chrome-extension://${readExtensionId()}/newtab.html`;

/** A browser with the extension. A profile folder outlives the browser. */
export async function launchWithExtension(
  profile: string,
  options: BrowserContextOptions,
) {
  const context = await chromium.launchPersistentContext(profile, {
    ...options,
    channel: "chromium",
    args: [
      `--disable-extensions-except=${extensionPath}`,
      `--load-extension=${extensionPath}`,
    ],
  });
  await answerExternalRequests(context);
  return context;
}

/** Each test gets a fresh browser with the extension and its page open. */
export const test = base.extend<{ openedApp: undefined }>({
  context: async ({ contextOptions, locale }, provide) => {
    const context = await launchWithExtension("", {
      ...contextOptions,
      locale,
    });
    await provide(context);
    await context.close();
  },
  openedApp: [
    async ({ page }, provide) =>
      openWatched(page, extensionUrl, () => provide(undefined)),
    { auto: true },
  ],
});
