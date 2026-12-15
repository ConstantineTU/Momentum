import { describe, expect, test } from "vitest";
import { z } from "../zod.ts";
import { currentSchema, readRecord, type RecordFormat } from "./record.ts";

// Schema 1 kept the city as text, schema 2 wrapped it, schema 3 added the zone.
const cityFormat: RecordFormat<{ city: string; zone: string }> = {
  data: z.object({ city: z.string().max(10), zone: z.string() }),
  migrations: [
    (data) => ({ city: z.string().parse(data) }),
    (data) => ({ ...z.object({ city: z.string() }).parse(data), zone: "UTC" }),
  ],
};

describe("readRecord", () => {
  test("the schema number grows with the migrations", () => {
    expect(currentSchema(cityFormat)).toBe(3);
  });

  test("nothing stored reads as missing", () => {
    expect(readRecord(cityFormat, undefined)).toEqual({ kind: "missing" });
  });

  test("a record of the current schema reads as its data", () => {
    const data = { city: "Minsk", zone: "UTC+3" };
    expect(readRecord(cityFormat, { schema: 3, data })).toEqual({
      kind: "value",
      data,
    });
  });

  test.each([
    { schema: 1, data: "Minsk" },
    { schema: 2, data: { city: "Minsk" } },
  ])("schema $schema is carried to the current one", (stored) => {
    expect(readRecord(cityFormat, stored)).toEqual({
      kind: "value",
      data: { city: "Minsk", zone: "UTC" },
    });
  });

  test("a record of a later schema reads as newer, whatever it holds", () => {
    expect(readRecord(cityFormat, { schema: 4, data: "?" })).toEqual({
      kind: "newer",
    });
  });

  test.each([
    ["data that fails the schema", { schema: 3, data: { city: 5 } }],
    ["migrated data that fails the schema", { schema: 1, data: "Novopolotsk" }],
    ["a migration that throws", { schema: 1, data: 5 }],
    ["a bare value without a schema number", "Minsk"],
    ["an impossible schema number", { schema: 0, data: "Minsk" }],
    ["a stored null", null],
  ])("%s reads as broken and keeps the original", (_, stored) => {
    expect(readRecord(cityFormat, stored)).toEqual({
      kind: "broken",
      raw: stored,
    });
  });
});
