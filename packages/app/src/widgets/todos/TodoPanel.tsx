import {
  maxTodoLength,
  newTodo,
  sortTodos,
  type TodoItem,
  todos,
} from "@momentum/core";
import {
  Button,
  Input,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@momentum/ui";
import { Trash2Icon } from "lucide-react";
import { type SubmitEvent, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useItems, useLocalData } from "../../platform/PlatformProvider.tsx";

const tabs = [
  { name: "active", done: false },
  { name: "done", done: true },
] as const;

export function TodoPanel() {
  const [translate] = useTranslation();
  const items = useItems(todos);
  const all = useMemo(() => sortTodos(items), [items]);
  const ofTab = (done: boolean) => all.filter((todo) => todo.done === done);

  return (
    <>
      <Tabs defaultValue="active" className="min-h-0 flex-1">
        <TabsList>
          {tabs.map(({ name, done }) => (
            <TabsTrigger key={name} value={name}>
              {translate(`todolist.${name}`)}
              {ofTab(done).length > 0 && <span>{ofTab(done).length}</span>}
            </TabsTrigger>
          ))}
        </TabsList>
        {tabs.map(({ name, done }) => (
          <TabsContent
            key={name}
            value={name}
            className="flex min-h-0 flex-col gap-4"
          >
            {!done && <NewTodo />}
            <TodoList all={all} done={done} />
          </TabsContent>
        ))}
      </Tabs>
      {all.length > 0 && <ClearMenu all={all} done={ofTab(true)} />}
    </>
  );
}

function NewTodo() {
  const [translate] = useTranslation();
  const localData = useLocalData();

  const add = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const text = new FormData(form).get("text") as string;
    const todo = newTodo(text, new Date());
    if (todo) void localData.saveItem(todos, crypto.randomUUID(), todo);
    form.reset();
  };

  return (
    <form onSubmit={add}>
      <Input
        name="text"
        aria-label={translate("todolist.new")}
        placeholder={translate("todolist.new")}
        maxLength={maxTodoLength}
        autoComplete="off"
      />
    </form>
  );
}

/** Keeps the keyboard in the list when the task with the focus goes away. */
function focusNextTodo(control: HTMLElement): void {
  const todo = control.closest("li");
  const next = todo?.nextElementSibling ?? todo?.previousElementSibling;
  next?.querySelector("input")?.focus();
}

function TodoList({
  all,
  done,
}: {
  readonly all: readonly TodoItem[];
  readonly done: boolean;
}) {
  const [translate] = useTranslation();
  const localData = useLocalData();
  // Tasks that have changed lists already and are still on their way out.
  const [leaving, setLeaving] = useState<readonly string[]>([]);
  const shown = all.filter(
    (todo) => todo.done === done || leaving.includes(todo.id),
  );

  if (shown.length === 0) {
    return (
      <p className="text-center text-muted-foreground">
        {translate("todolist.empty")}
      </p>
    );
  }
  return (
    // The margin and the padding leave room for the focus ring.
    <ul className="-m-2 min-h-0 flex-1 overflow-x-hidden overflow-y-auto p-2">
      {shown.map(({ id: todoId, ...todo }) => (
        <li
          key={todoId}
          inert={leaving.includes(todoId)}
          className="flex items-center gap-2 rounded-sm duration-500 fill-mode-forwards hover:bg-accent inert:animate-out inert:fade-out-0 inert:slide-out-to-right-10"
          onAnimationEnd={() =>
            setLeaving((current) => current.filter((item) => item !== todoId))
          }
        >
          <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-3 py-3 pl-2 sm:py-2">
            <input
              type="checkbox"
              className="size-5 shrink-0 accent-primary"
              checked={todo.done}
              onChange={({ currentTarget }) => {
                focusNextTodo(currentTarget);
                setLeaving((current) => [...current, todoId]);
                void localData.saveItem(todos, todoId, {
                  ...todo,
                  done: !todo.done,
                });
              }}
            />
            <span
              className={`min-w-0 wrap-anywhere ${done ? "text-muted-foreground line-through" : ""}`}
            >
              {todo.text}
            </span>
          </label>
          <Button
            variant="ghost"
            size="icon"
            className="text-muted-foreground hover:text-foreground"
            aria-label={translate("todolist.delete", { text: todo.text })}
            onClick={({ currentTarget }) => {
              focusNextTodo(currentTarget);
              void localData.removeItems(todos, [todoId]);
            }}
          >
            <Trash2Icon />
          </Button>
        </li>
      ))}
    </ul>
  );
}

/** Asks what to delete, so that one click never empties the list. */
function ClearMenu({
  all,
  done,
}: {
  readonly all: readonly TodoItem[];
  readonly done: readonly TodoItem[];
}) {
  const [translate] = useTranslation();
  const localData = useLocalData();
  const [open, setOpen] = useState(false);

  const choice = (name: "clearAll" | "clearDone", items: readonly TodoItem[]) =>
    items.length > 0 && (
      <Button
        variant="ghost"
        onClick={() => {
          setOpen(false);
          void localData.removeItems(
            todos,
            items.map((todo) => todo.id),
          );
        }}
      >
        {translate(`todolist.${name}`)}
      </Button>
    );

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" className="self-start">
          {translate("todolist.clear")}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="flex w-auto gap-1"
        aria-label={translate("todolist.clear")}
      >
        {choice("clearDone", done)}
        {choice("clearAll", all)}
      </PopoverContent>
    </Popover>
  );
}
