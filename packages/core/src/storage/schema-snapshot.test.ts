import { expect, test } from "vitest";
import { z } from "../zod.ts";
import { localRecords } from "./local-records.ts";
import { currentSchema } from "./record.ts";
import { settingRecords } from "./settings.ts";

const records = [
  ...settingRecords.map((record) => ({ ...record, name: record.key })),
  ...localRecords.map((record) => ({
    ...record,
    name: "key" in record ? record.key : record.prefix,
  })),
];

// A mismatch means that stored data changed its shape under the same schema
// number. Do not update the snapshot: add a migration, which raises the number
// and starts a new snapshot.
test.each(records)("$name keeps its stored format", (record) => {
  expect(z.toJSONSchema(record.data)).toMatchSnapshot(
    `schema ${currentSchema(record)}`,
  );
});
