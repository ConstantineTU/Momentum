import type { RecordCollection } from "../storage/store.ts";
import { z } from "../zod.ts";

export const maxTodoLength = 200;

const todoSchema = z.object({
  text: z.string().min(1).max(maxTodoLength),
  done: z.boolean(),
  /** In milliseconds since 1970. */
  createdAt: z.int(),
});
export type Todo = z.infer<typeof todoSchema>;

export const todos: RecordCollection<Todo> = {
  prefix: "todos/",
  data: todoSchema,
  migrations: [],
};

/** Null when there is nothing but spaces. */
export function newTodo(text: string, now: Date): Todo | null {
  const trimmed = text.trim();
  return trimmed
    ? { text: trimmed, done: false, createdAt: now.getTime() }
    : null;
}

export interface TodoItem extends Todo {
  readonly id: string;
}

/** The tasks of both lists, the newest first. */
export const sortTodos = (
  items: ReadonlyMap<string, Todo>,
): readonly TodoItem[] =>
  [...items]
    .map(([todoId, todo]) => ({ ...todo, id: todoId }))
    .sort((left, right) => right.createdAt - left.createdAt);
