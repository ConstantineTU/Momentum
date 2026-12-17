import {
  byAge,
  maxTodoLength,
  newTodo,
  type Todo,
  todos,
  type WithId,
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
import { type SubmitEvent, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { DeleteButton } from "../../components/DeleteButton.tsx";
import { focusNextItem } from "../../components/focus-next-item.ts";
import { ignoreSecondClick } from "../../components/ignore-second-click.ts";
import { useItems, useLocalData } from "../../platform/PlatformProvider.tsx";

type TodoItem = WithId<Todo>;

const tabs = [
  { name: "active", done: false },
  { name: "done", done: true },
] as const;

export function TodoPanel() {
  const [translate] = useTranslation();
  const items = useItems(todos);
  // The newest task is right under the field that added it.
  const all = useMemo(() => byAge(items).reverse(), [items]);
  const ofTab = (done: boolean) => all.filter((todo) => todo.done === done);

  return (
    <>
      <Tabs defaultValue="active" className="min-h-0 flex-1">
        <TabsList>
          {tabs.map(({ name, done }) => {
            const count = ofTab(done).length;
            return (
              <TabsTrigger key={name} value={name}>
                {translate(`todolist.${name}`)}
                {count > 0 && <span>{count}</span>}
              </TabsTrigger>
            );
          })}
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
  const field = useRef<HTMLInputElement>(null);

  const add = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const input = field.current!;
    const todo = newTodo(input.value, new Date());
    input.value = "";
    if (!todo) return;

    const saved = await localData.saveItem(todos, crypto.randomUUID(), todo);
    // The next task may be half typed by then.
    if (!saved && input.value === "") input.value = todo.text;
  };

  return (
    <form onSubmit={(event) => void add(event)}>
      <Input
        ref={field}
        aria-label={translate("todolist.new")}
        placeholder={translate("todolist.new")}
        maxLength={maxTodoLength}
        autoComplete="off"
      />
    </form>
  );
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
    <ul
      // The margin and the padding leave room for the focus ring.
      className="-m-2 min-h-0 flex-1 overflow-x-hidden overflow-y-auto p-2"
      onClickCapture={ignoreSecondClick}
    >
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
                focusNextItem(currentTarget);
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
          <DeleteButton
            name={todo.text}
            icon={<Trash2Icon />}
            onDelete={() => void localData.removeItems(todos, [todoId])}
          />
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

  const choice = (
    name: "clearAll" | "clearDone",
    items: readonly TodoItem[],
  ) => (
    <Button
      variant="ghost"
      // Not left out when it has nothing to delete: the other choice would move
      // here, right under the second click of a double click.
      disabled={items.length === 0}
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
        // The menu gets the focus and not its first choice, or a second press
        // of Enter would delete the tasks.
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          (event.currentTarget as HTMLElement).focus();
        }}
      >
        {choice("clearDone", done)}
        {choice("clearAll", all)}
      </PopoverContent>
    </Popover>
  );
}
