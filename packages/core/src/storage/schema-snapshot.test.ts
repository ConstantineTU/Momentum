import { expect, test } from "vitest";
import { z } from "../zod.ts";
import { currentSchema } from "./record.ts";
import { settingRecords } from "./settings.ts";

// A mismatch means that stored data changed its shape under the same schema
// number. Do not update the snapshot: add a migration, which raises the number
// and starts a new snapshot.
test.each(settingRecords)("$key keeps its stored format", (record) => {
  expect(z.toJSONSchema(record.data)).toMatchSnapshot(
    `schema ${currentSchema(record)}`,
  );
});
