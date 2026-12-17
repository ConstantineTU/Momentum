import type { RecordCollection } from "../storage/store.ts";
import { z } from "../zod.ts";

export const maxBookmarkTitleLength = 50;

const bookmarkSchema = z.object({
  /** Empty when the host is title enough. */
  title: z.string().max(maxBookmarkTitleLength),
  // Checked on every read as well, whatever way the record came in.
  address: z.url({ protocol: /^https?$/ }),
  /** In milliseconds since 1970. */
  createdAt: z.int(),
});
export type Bookmark = z.infer<typeof bookmarkSchema>;

export const bookmarks: RecordCollection<Bookmark> = {
  prefix: "bookmarks/",
  data: bookmarkSchema,
  migrations: [],
};
