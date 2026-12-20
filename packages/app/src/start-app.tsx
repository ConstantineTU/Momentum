import type { StoragePort } from "@momentum/core";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.tsx";
import { createTabChannel } from "./platform/broadcast-channel.ts";
import { createPlatform } from "./platform/create-platform.ts";
import { createFileStore } from "./platform/file-store.ts";
import { createPhotoCache } from "./platform/photo-cache.ts";
import type { ShellCapabilities } from "./platform/shell-capabilities.ts";
import {
  keepFirstPhoto,
  openFirstPhoto,
} from "./widgets/background/first-photo.ts";
import { widgets } from "./widgets/registry.ts";
import { guardPageDrops } from "./platform/page-drop-guard.ts";

/**
 * Back can bring out a page that the browser has kept. Firefox drops the
 * changes of other tabs that such a page missed and never answers its writes
 * that were under way, so the page has to start anew.
 */
function restartWhenRestored({ persisted }: PageTransitionEvent): void {
  if (persisted) location.reload();
}

/** Where both shells begin: each brings its storage and its differences. */
export async function startApp(
  container: Element,
  {
    storage,
    shell,
    isPrivate = false,
  }: {
    readonly storage: StoragePort;
    readonly shell: ShellCapabilities;
    /** Whether the window forgets everything when it closes. */
    readonly isPrivate?: boolean;
  },
): Promise<void> {
  window.addEventListener("pageshow", restartWhenRestored);

  const channel = createTabChannel();
  const platform = createPlatform(
    storage,
    shell,
    createFileStore({ channel, isPrivate }),
    channel,
    createPhotoCache(),
    isPrivate,
  );
  // A storage that cannot be read leaves the defaults, not an empty page.
  const storesLoaded = Promise.all(
    [platform.settings, platform.localData].map((store) =>
      store.load().catch(reportError),
    ),
  );
  // Read along with the stores, so that the first paint has its photo.
  const first = await openFirstPhoto(platform, storesLoaded);
  const feedChecked = Promise.withResolvers<void>();

  guardPageDrops();
  createRoot(container).render(
    <StrictMode>
      <App
        platform={platform}
        widgets={widgets}
        firstPhoto={{ shown: first.shown, feedChecked }}
      />
    </StrictMode>,
  );
  // Once, and not in an effect, which StrictMode would run twice.
  void keepFirstPhoto(platform, first, feedChecked.promise).catch(() => {});
}
