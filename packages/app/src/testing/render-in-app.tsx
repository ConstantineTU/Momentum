import type {
  FileStore,
  PhotoCache,
  StorageEntries,
  StoragePort,
  TabChannel,
} from "@momentum/core";
import { createMemoryStorage } from "@momentum/core/testing";
import { render } from "@testing-library/react";
import type { ReactNode } from "react";
import { AppProviders } from "../AppProviders.tsx";
import { createPlatform } from "../platform/create-platform.ts";
import { createMemoryPhotoCache } from "../platform/memory-photo-cache.ts";
import type { ShellCapabilities } from "../platform/shell-capabilities.ts";
import { createTestTabs } from "./test-channel.ts";
import { createTestFiles } from "./test-files.ts";

/** Renders a part of the app with everything it expects around it. */
export async function renderInApp(
  children: ReactNode,
  options: {
    readonly storage?: StoragePort;
    /** What is in the storage already: settings, and data of this device. */
    readonly stored?: StorageEntries;
    readonly storedLocally?: StorageEntries;
    readonly shell?: Partial<ShellCapabilities>;
    readonly files?: FileStore;
    readonly photos?: PhotoCache;
    readonly isPrivate?: boolean;
    /** A tab of createTestTabs, to talk to other tabs of the test. */
    readonly channel?: TabChannel;
  } = {},
) {
  const storage = options.storage ?? createMemoryStorage();
  if (options.stored) await storage.sync.write(options.stored);
  if (options.storedLocally) await storage.local.write(options.storedLocally);
  const files = options.files ?? createTestFiles();
  const platform = createPlatform(
    storage,
    { linkTarget: "_self", ...options.shell },
    files,
    options.channel ?? createTestTabs()(),
    options.photos ?? createMemoryPhotoCache(),
    options.isPrivate ?? false,
  );
  await platform.settings.load();
  await platform.localData.load();

  render(<AppProviders platform={platform}>{children}</AppProviders>);
  return { storage, files, settings: platform.settings };
}
