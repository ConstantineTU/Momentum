import type { SingleRecord } from "../storage/store.ts";
import { z } from "../zod.ts";

/**
 * Whether the note of the web demo has been closed. Only the web demo shows
 * the note. The key and the stored value are permanent.
 */
export const demoNoteClosed: SingleRecord<boolean> = {
  key: "demo/note-closed",
  data: z.boolean(),
  fallback: false,
  migrations: [],
};
