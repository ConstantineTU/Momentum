import {
  createRecordStore,
  localRecords,
  type RecordStore,
  type StoragePort,
} from "@momentum/core";

/** What the user keeps on this device: the browser does not sync it. */
export const createLocalData = (storage: StoragePort): RecordStore =>
  createRecordStore({
    area: storage.local,
    backup: storage.local,
    records: localRecords,
  });
