import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { type ReactElement, useEffect } from "react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import * as kit from "../../index.ts";

afterEach(cleanup);

// React and Radix report misuse to the console instead of throwing.
const reported = vi.fn();
beforeEach(() => {
  reported.mockClear();
  vi.spyOn(console, "error").mockImplementation(reported);
  vi.spyOn(console, "warn").mockImplementation(reported);
});

function ShowToast() {
  useEffect(() => {
    kit.toast("toast");
  }, []);
  return <kit.Toaster containerAriaLabel="Toaster" />;
}

const dialog = (
  <kit.Dialog open>
    <kit.DialogTrigger>DialogTrigger</kit.DialogTrigger>
    <kit.DialogContent closeLabel="Close">
      <kit.DialogTitle>DialogTitle</kit.DialogTitle>
      <kit.DialogDescription>DialogDescription</kit.DialogDescription>
      <p>Dialog</p>
      <p>DialogContent</p>
    </kit.DialogContent>
  </kit.Dialog>
);

const sheet = (
  <kit.Sheet open>
    <kit.SheetTrigger>SheetTrigger</kit.SheetTrigger>
    <kit.SheetContent side="left" closeLabel="Close">
      <kit.SheetTitle>SheetTitle</kit.SheetTitle>
      <kit.SheetDescription>SheetDescription</kit.SheetDescription>
      <p>Sheet</p>
      <p>SheetContent</p>
    </kit.SheetContent>
  </kit.Sheet>
);

const popover = (
  <kit.Popover open>
    <kit.PopoverAnchor>PopoverAnchor</kit.PopoverAnchor>
    <kit.PopoverTrigger>PopoverTrigger</kit.PopoverTrigger>
    <kit.PopoverContent>
      <p>Popover</p>
      <p>PopoverContent</p>
    </kit.PopoverContent>
  </kit.Popover>
);

const tabs = (
  <kit.Tabs defaultValue="one">
    <p>Tabs</p>
    <kit.TabsList aria-label="TabsList">
      <kit.TabsTrigger value="one">TabsTrigger</kit.TabsTrigger>
    </kit.TabsList>
    <kit.TabsContent value="one">TabsContent</kit.TabsContent>
  </kit.Tabs>
);

const tooltip = (
  <kit.Tooltip open>
    <kit.TooltipTrigger>TooltipTrigger</kit.TooltipTrigger>
    <kit.TooltipContent>
      <p>Tooltip</p>
      <p>TooltipContent</p>
    </kit.TooltipContent>
  </kit.Tooltip>
);

const command = (
  <kit.Command label="CommandInput">
    <p>Command</p>
    <kit.CommandInput />
    <kit.CommandList label="CommandList">
      <kit.CommandItem>CommandItem</kit.CommandItem>
    </kit.CommandList>
  </kit.Command>
);

const emptyCommand = (
  <kit.Command label="City">
    <kit.CommandList label="Cities">
      <kit.CommandEmpty>CommandEmpty</kit.CommandEmpty>
    </kit.CommandList>
  </kit.Command>
);

// Every sample shows the name of its export as a text or as a label. The type
// makes a new export without a sample fail the type check.
const samples: Record<keyof typeof kit, ReactElement> = {
  Button: <kit.Button>Button</kit.Button>,
  Command: command,
  CommandEmpty: emptyCommand,
  CommandInput: command,
  CommandItem: command,
  CommandList: command,
  Dialog: dialog,
  DialogContent: dialog,
  DialogDescription: dialog,
  DialogTitle: dialog,
  DialogTrigger: dialog,
  Input: <kit.Input aria-label="Input" />,
  Popover: popover,
  PopoverAnchor: popover,
  PopoverContent: popover,
  PopoverTrigger: popover,
  Sheet: sheet,
  SheetContent: sheet,
  SheetDescription: sheet,
  SheetTitle: sheet,
  SheetTrigger: sheet,
  Slider: <kit.Slider aria-label="Slider" defaultValue={[25]} />,
  Switch: <kit.Switch aria-label="Switch" />,
  Tabs: tabs,
  TabsContent: tabs,
  TabsList: tabs,
  TabsTrigger: tabs,
  toast: <ShowToast />,
  Toaster: <ShowToast />,
  Tooltip: tooltip,
  TooltipContent: tooltip,
  TooltipTrigger: tooltip,
};

test.each(Object.keys(kit) as (keyof typeof kit)[])(
  "%s renders without errors",
  async (name) => {
    render(samples[name]);

    await waitFor(() => {
      const found = [
        ...screen.queryAllByText(name),
        ...screen.queryAllByLabelText(new RegExp(`^${name}\\b`)),
      ];
      expect(found).not.toEqual([]);
    });
    expect(reported).not.toHaveBeenCalled();
  },
);

describe.each([
  {
    panel: "dialog",
    scene: (
      <kit.Dialog>
        <kit.DialogTrigger>Open</kit.DialogTrigger>
        <kit.DialogContent closeLabel="Close settings">
          <kit.DialogTitle>Settings</kit.DialogTitle>
        </kit.DialogContent>
      </kit.Dialog>
    ),
  },
  {
    panel: "sheet",
    scene: (
      <kit.Sheet>
        <kit.SheetTrigger>Open</kit.SheetTrigger>
        <kit.SheetContent side="right" closeLabel="Close settings">
          <kit.SheetTitle>Settings</kit.SheetTitle>
        </kit.SheetContent>
      </kit.Sheet>
    ),
  },
])("an open $panel", ({ scene }) => {
  const openPanel = () => {
    render(scene);
    const trigger = screen.getByRole("button", { name: "Open" });
    trigger.focus();
    fireEvent.click(trigger);
    return { trigger, panel: screen.getByRole("dialog", { name: "Settings" }) };
  };

  test("closes on Escape and returns focus to its button", async () => {
    const { trigger, panel } = openPanel();
    expect(panel.contains(document.activeElement)).toBe(true);

    fireEvent.keyDown(document.activeElement!, { key: "Escape" });

    await waitFor(() => expect(document.activeElement).toBe(trigger));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  test("closes by a button with the given name", async () => {
    const { trigger } = openPanel();

    fireEvent.click(screen.getByRole("button", { name: "Close settings" }));

    await waitFor(() => expect(document.activeElement).toBe(trigger));
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

test("a button does not submit its form unless asked to", () => {
  const onSubmit = vi.fn((event: React.FormEvent) => event.preventDefault());
  render(
    <form onSubmit={onSubmit}>
      <kit.Button>Delete</kit.Button>
      <kit.Button type="submit">Save</kit.Button>
    </form>,
  );

  fireEvent.click(screen.getByRole("button", { name: "Delete" }));
  expect(onSubmit).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  expect(onSubmit).toHaveBeenCalledOnce();
});

test("a slider announces its name and value text", () => {
  render(
    <kit.Slider
      aria-label="Position"
      aria-valuetext="1:23"
      defaultValue={[83]}
      max={225}
    />,
  );

  const thumb = screen.getByRole("slider", { name: "Position" });
  expect(thumb.getAttribute("aria-valuetext")).toBe("1:23");
});

test("a list of suggestions names its parts and reports its state", () => {
  const combobox = (open: boolean) => (
    <kit.Command label="City">
      <kit.CommandInput aria-expanded={open} />
      {open && (
        <kit.CommandList label="Matching cities">
          <kit.CommandItem>Minsk</kit.CommandItem>
        </kit.CommandList>
      )}
    </kit.Command>
  );
  const { rerender } = render(combobox(false));
  screen.getByRole("combobox", { name: "City", expanded: false });

  rerender(combobox(true));

  screen.getByRole("combobox", { name: "City", expanded: true });
  screen.getByRole("listbox", { name: "Matching cities" });
});
