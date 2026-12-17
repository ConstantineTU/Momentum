import {
  createRecordStore,
  type FileStore,
  localRecords,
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
});
