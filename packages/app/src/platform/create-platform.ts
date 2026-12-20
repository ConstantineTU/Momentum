import {
  createRecordStore,
  type FileStore,
  localRecords,
  type PhotoCache,
  type TabChannel,
  settingRecords,
  type StoragePort,
} from "@momentum/core";
import type { Platform } from "./PlatformProvider.tsx";
import type { ShellCapabilities } from "./shell-capabilities.ts";

/** What the app builds on the storage of its shell. The stores are not read yet. */
export const createPlatform = (
  { sync, local }: StoragePort,
  shell: ShellCapabilities,
  files: FileStore,
  channel: TabChannel,
  photos: PhotoCache,
  isPrivate: boolean,
): Platform => ({
  shell,
  settings: createRecordStore({
    area: sync,
    backup: local,
    records: settingRecords,
  }),
  localData: createRecordStore({
    area: local,
    backup: local,
    records: localRecords,
  }),
  cache: local,
  files,
  photos,
  isPrivate,
  channel,
});
