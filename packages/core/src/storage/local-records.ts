import { bookmarks } from "../bookmarks/bookmarks.ts";
import { todos } from "../todos/todos.ts";
import type { RecordCollection } from "./store.ts";

/** Everything the store of local data reads and writes. */
export const localRecords: readonly RecordCollection<unknown>[] = [
  todos,
  bookmarks,
];
