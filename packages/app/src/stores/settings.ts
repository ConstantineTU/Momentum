import {
  createRecordStore,
  type RecordStore,
  settingRecords,
  type StoragePort,
} from "@momentum/core";

export const createSettings = (storage: StoragePort): RecordStore =>
  createRecordStore({
    area: storage.sync,
    backup: storage.local,
    records: settingRecords,
  });
