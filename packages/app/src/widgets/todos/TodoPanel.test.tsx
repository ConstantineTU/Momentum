import { type Todo, todos } from "@momentum/core";
import { createMemoryStorage } from "@momentum/core/testing";
import {
  act,
  cleanup,
  fireEvent,
  screen,
  within,
} from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { afterEach, describe, expect, test } from "vitest";
import { createFullStorage } from "../../testing/full-storage.ts";
import { renderInApp } from "../../testing/render-in-app.tsx";
import { TodoPanel } from "./TodoPanel.tsx";

afterEach(cleanup);

/** Stores the tasks under their texts as IDs, the first one as the newest. */
const storedTodos = (...items: readonly { text: string; done?: boolean }[]) =>
  Object.fromEntries(
    items.map(({ text, done = false }, index) => [
      todos.prefix + text,
      { schema: 1, data: { text, done, createdAt: items.length - index } },
    ]),
  );

const tabs = () => screen.getAllByRole("tab").map((tab) => tab.textContent);
const openTab = (name: RegExp) =>
  userEvent.click(screen.getByRole("tab", { name }));
const shownTodos = () =>
  screen.queryAllByRole("listitem").map((item) => item.textContent);
const checkbox = (name: string) => screen.getByRole("checkbox", { name });
const newTodoField = () => screen.getByRole<HTMLInputElement>("textbox");

test("Enter adds a task to the active ones and empties the field", async () => {
  const { storage } = await renderInApp(<TodoPanel />, {
    storedLocally: storedTodos({ text: "Call home" }),
  });

  await userEvent.type(newTodoField(), "  Buy milk {Enter}");

  expect(shownTodos()).toEqual(["Buy milk", "Call home"]);
  expect(tabs()).toEqual(["Active2", "Done"]);
  expect(newTodoField().value).toBe("");
  const stored = Object.values(await storage.local.list(todos.prefix));
  expect(stored.map((record) => (record as { data: Todo }).data)).toEqual([
    expect.objectContaining({ text: "Call home" }),
    { text: "Buy milk", done: false, createdAt: expect.any(Number) },
  ]);
});

test("Enter after nothing but spaces adds nothing", async () => {
  const { storage } = await renderInApp(<TodoPanel />);

  await userEvent.type(newTodoField(), "   {Enter}");

  expect(shownTodos()).toEqual([]);
  expect(await storage.local.list("")).toEqual({});
});

test("a task takes no more than 200 characters", async () => {
  await renderInApp(<TodoPanel />);

  await userEvent.click(newTodoField());
  await userEvent.paste("a".repeat(201));

  expect(newTodoField().value).toHaveLength(200);
});

test("a finished task counts as done at once and leaves when its animation ends", async () => {
  await renderInApp(<TodoPanel />, {
    storedLocally: storedTodos({ text: "Buy milk" }, { text: "Call home" }),
  });

  await userEvent.click(checkbox("Buy milk"));
  expect(tabs()).toEqual(["Active1", "Done1"]);
  expect(shownTodos()).toEqual(["Buy milk", "Call home"]);

  fireEvent.animationEnd(checkbox("Buy milk").closest("li")!);
  expect(shownTodos()).toEqual(["Call home"]);

  await openTab(/Done/);
  expect(shownTodos()).toEqual(["Buy milk"]);
  expect(checkbox("Buy milk")).toHaveProperty("checked", true);

  // And back again.
  await userEvent.click(checkbox("Buy milk"));
  expect(tabs()).toEqual(["Active2", "Done"]);
});

test("a deleted task is gone and not among the done ones", async () => {
  const { storage } = await renderInApp(<TodoPanel />, {
    storedLocally: storedTodos({ text: "Buy milk" }, { text: "Call home" }),
  });

  await userEvent.click(
    screen.getByRole("button", { name: "Delete: Buy milk" }),
  );

  expect(shownTodos()).toEqual(["Call home"]);
  expect(tabs()).toEqual(["Active1", "Done"]);
  expect(Object.keys(await storage.local.list(""))).toEqual([
    "todos/Call home",
  ]);
});

test("the keyboard stays in the list when its task goes away", async () => {
  await renderInApp(<TodoPanel />, {
    storedLocally: storedTodos(
      { text: "Buy milk" },
      { text: "Call home" },
      { text: "Read" },
    ),
  });

  checkbox("Call home").focus();
  await userEvent.keyboard(" ");
  fireEvent.animationEnd(checkbox("Call home").closest("li")!);
  expect(document.activeElement).toBe(checkbox("Read"));

  await userEvent.tab();
  await userEvent.keyboard("{Enter}");
  expect(shownTodos()).toEqual(["Buy milk"]);
  expect(document.activeElement).toBe(checkbox("Buy milk"));
});

test.each([
  { choice: "Done tasks", left: ["todos/Call home"] },
  { choice: "All tasks", left: [] },
])("Clear, then $choice", async ({ choice, left }) => {
  const { storage } = await renderInApp(<TodoPanel />, {
    storedLocally: storedTodos(
      { text: "Buy milk", done: true },
      { text: "Call home" },
      { text: "Read", done: true },
    ),
  });

  await userEvent.click(screen.getByRole("button", { name: "Clear" }));
  expect(Object.keys(await storage.local.list(""))).toHaveLength(3);

  const menu = within(screen.getByRole("dialog", { name: "Clear" }));
  await userEvent.click(menu.getByRole("button", { name: choice }));

  expect(Object.keys(await storage.local.list(""))).toEqual(left);
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("Clear offers to delete done tasks only when there are some", async () => {
  await renderInApp(<TodoPanel />, {
    storedLocally: storedTodos({ text: "Call home" }),
  });

  await userEvent.click(screen.getByRole("button", { name: "Clear" }));

  // It keeps its place, or "All tasks" would move under a second click.
  const choices = within(screen.getByRole("dialog")).getAllByRole("button");
  expect(
    choices.map((choice) => [
      choice.textContent,
      (choice as HTMLButtonElement).disabled,
    ]),
  ).toEqual([
    ["Done tasks", true],
    ["All tasks", false],
  ]);
});

test("Enter pressed twice on Clear deletes nothing", async () => {
  await renderInApp(<TodoPanel />, {
    storedLocally: storedTodos({ text: "Call home" }),
  });

  screen.getByRole("button", { name: "Clear" }).focus();
  await userEvent.keyboard("{Enter}{Enter}");
  expect(shownTodos()).toEqual(["Call home"]);

  await userEvent.tab();
  expect(document.activeElement?.textContent).toBe("All tasks");
});

describe("the second click of a double click", () => {
  // By then the list has moved, or the menu over it has gone.
  const click = (element: HTMLElement, detail: number) =>
    act(async () => fireEvent.click(element, { detail }));
  const deleteButton = (text: string) =>
    screen.getByRole("button", { name: `Delete: ${text}` });

  test("deletes nothing, nor does a third one, and a new click does", async () => {
    await renderInApp(<TodoPanel />, {
      storedLocally: storedTodos(
        { text: "Buy milk" },
        { text: "Call home" },
        { text: "Read" },
      ),
    });

    await click(deleteButton("Buy milk"), 1);
    await click(deleteButton("Call home"), 2);
    await click(deleteButton("Call home"), 3);
    expect(shownTodos()).toEqual(["Call home", "Read"]);

    await click(deleteButton("Call home"), 1);
    expect(shownTodos()).toEqual(["Read"]);
  });

  test.each([
    { target: "the checkbox", find: () => checkbox("Buy milk") },
    { target: "the text", find: () => screen.getByText("Buy milk") },
  ])("on $target of a task finishes nothing", async ({ find }) => {
    await renderInApp(<TodoPanel />, {
      storedLocally: storedTodos({ text: "Buy milk" }),
    });

    await click(find(), 2);

    expect(tabs()).toEqual(["Active1", "Done"]);
    expect(checkbox("Buy milk")).toHaveProperty("checked", false);
  });
});

describe("a task that could not be saved", () => {
  test("is back in its field", async () => {
    await renderInApp(<TodoPanel />, { storage: createFullStorage() });

    await userEvent.type(newTodoField(), "Buy milk{Enter}");

    expect(shownTodos()).toEqual([]);
    expect(newTodoField().value).toBe("Buy milk");
  });

  test("leaves the next one alone that is being typed by then", async () => {
    const { sync, local } = createMemoryStorage();
    const refusal = Promise.withResolvers<void>();
    const write = () => refusal.promise;
    await renderInApp(<TodoPanel />, {
      storage: { sync, local: { ...local, write } },
    });
    await userEvent.type(newTodoField(), "Buy milk{Enter}Call home");

    await act(async () => refusal.reject(new Error("Quota exceeded")));

    expect(shownTodos()).toEqual([]);
    expect(newTodoField().value).toBe("Call home");
  });
});

test("there is no limit on the number of tasks", async () => {
  const texts = Array.from({ length: 120 }, (_, index) => `Task ${index}`);
  await renderInApp(<TodoPanel />, {
    storedLocally: storedTodos(...texts.map((text) => ({ text }))),
  });

  expect(shownTodos()).toEqual(texts);
});

test("a task that cannot be read leaves the others alone", async () => {
  await renderInApp(<TodoPanel />, {
    storedLocally: {
      ...storedTodos({ text: "Call home" }),
      "todos/broken": { schema: 1, data: "Buy milk" },
    },
  });

  expect(shownTodos()).toEqual(["Call home"]);
});
