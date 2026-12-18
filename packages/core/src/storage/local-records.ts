import { bookmarks } from "../bookmarks/bookmarks.ts";
import { playerRecords } from "../player/player.ts";
import { todos } from "../todos/todos.ts";
import type { RecordCollection, SingleRecord } from "./store.ts";

/** Everything the store of local data reads and writes. */
export const localRecords: readonly (
  RecordCollection<unknown> | SingleRecord<unknown>
)[] = [todos, bookmarks, ...Object.values(playerRecords)];
