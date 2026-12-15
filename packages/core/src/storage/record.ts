import { z } from "../zod.ts";

export interface RecordFormat<Data> {
  readonly data: z.ZodType<Data>;
  /**
   * The first step turns data of schema 1 into data of schema 2, and so on, so
   * the current schema number is the number of steps plus one. Steps are pure:
   * no clock, no randomness.
   */
  readonly migrations: readonly ((data: unknown) => unknown)[];
}

export type RecordReading<Data> =
  | { readonly kind: "missing" }
  | { readonly kind: "value"; readonly data: Data }
  /** Written by a newer version of the app. */
  | { readonly kind: "newer" }
  | { readonly kind: "broken"; readonly raw: unknown };

const envelopeSchema = z.object({ schema: z.int().min(1), data: z.unknown() });

export function currentSchema(format: RecordFormat<unknown>): number {
  return format.migrations.length + 1;
}

export function readRecord<Data>(
  format: RecordFormat<Data>,
  stored: unknown,
): RecordReading<Data> {
  if (stored === undefined) return { kind: "missing" };

  const envelope = envelopeSchema.safeParse(stored);
  if (!envelope.success) return { kind: "broken", raw: stored };
  if (envelope.data.schema > currentSchema(format)) return { kind: "newer" };

  try {
    const migrated = format.migrations
      .slice(envelope.data.schema - 1)
      .reduce((data, migrate) => migrate(data), envelope.data.data);
    return { kind: "value", data: format.data.parse(migrated) };
  } catch {
    return { kind: "broken", raw: stored };
  }
}
