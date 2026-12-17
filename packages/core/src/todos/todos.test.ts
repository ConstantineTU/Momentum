import { expect, test } from "vitest";
import { collectionItems, createRecordStore } from "../storage/store.ts";
import { createMemoryStorage } from "../testing/memory-storage.ts";
import { newTodo, sortTodos, todos } from "./todos.ts";

const now = new Date(2026, 11, 17, 9, 30);

test("a new task is active, without the spaces around its text", () => {
  expect(newTodo("  Buy milk ", now)).toEqual({
    text: "Buy milk",
    done: false,
    createdAt: now.getTime(),
  });
});

test("spaces alone are not a task", () => {
  expect(newTodo("   ", now)).toBeNull();
});

test("the newest task comes first", () => {
  const items = new Map([
    ["old", { text: "Old", done: false, createdAt: 1 }],
    ["new", { text: "New", done: false, createdAt: 3 }],
    ["finished", { text: "Finished", done: true, createdAt: 2 }],
  ]);

  expect(sortTodos(items).map(({ id: todoId }) => todoId)).toEqual([
    "new",
    "finished",
    "old",
  ]);
});

test.each([
  { length: 200, saved: true },
  { length: 201, saved: false },
])("a task of $length characters: saved is $saved", async (sample) => {
  const { local } = createMemoryStorage();
  const store = createRecordStore({
    area: local,
    backup: local,
    records: [todos],
  });
  await store.load();

  const todo = newTodo("a".repeat(sample.length), now)!;
  expect(await store.saveItem(todos, "one", todo)).toBe(sample.saved);
  expect(collectionItems(store.getState(), todos).size).toBe(
    sample.saved ? 1 : 0,
  );
});
