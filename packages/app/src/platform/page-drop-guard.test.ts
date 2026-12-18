import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { guardPageDrops, receivePageDrops } from "./page-drop-guard.ts";

let removeGuard: () => void;

beforeEach(() => {
  removeGuard = guardPageDrops();
});
afterEach(() => {
  removeGuard();
  document.body.replaceChildren();
});

/** happy-dom has no drag events, and browsers name dragged files "Files". */
function drag(type: string, target: EventTarget, transfer: DataTransfer) {
  const event = new Event(type, { bubbles: true, cancelable: true });
  Object.defineProperty(event, "dataTransfer", { value: transfer });
  target.dispatchEvent(event);
  return event;
}
const carrying = (...files: File[]) =>
  ({ types: ["Files"], files, dropEffect: "none" }) as unknown as DataTransfer;
const link = () =>
  ({
    types: ["text/uri-list", "text/plain"],
    files: [],
    dropEffect: "none",
  }) as unknown as DataTransfer;
const song = new File(["music"], "song.mp3", { type: "audio/mpeg" });
const field = (type: string) =>
  document.body.appendChild(
    Object.assign(document.createElement("input"), { type }),
  );

test("a file dropped on the page stays in it and goes to the receiver", () => {
  const received = vi.fn();
  const stopReceiving = receivePageDrops(received);
  const transfer = carrying(song);

  expect(drag("dragover", document.body, transfer).defaultPrevented).toBe(true);
  expect(transfer.dropEffect).toBe("copy");
  expect(drag("drop", document.body, transfer).defaultPrevented).toBe(true);
  expect(received).toHaveBeenCalledWith([song]);
  stopReceiving();
});

test("with nobody to take it, a file is refused and not opened", () => {
  const transfer = carrying(song);

  expect(drag("dragover", document.body, transfer).defaultPrevented).toBe(true);
  expect(transfer.dropEffect).toBe("none");
  expect(drag("drop", document.body, transfer).defaultPrevented).toBe(true);
});

test("a receiver that has gone gets nothing", () => {
  const received = vi.fn();
  receivePageDrops(received)();

  drag("drop", document.body, carrying(song));
  expect(received).not.toHaveBeenCalled();
});

test("a field for files takes them itself, and a text field does not open them", () => {
  const received = vi.fn();
  const stopReceiving = receivePageDrops(received);

  expect(drag("drop", field("file"), carrying(song)).defaultPrevented).toBe(
    false,
  );
  expect(received).not.toHaveBeenCalled();
  expect(drag("drop", field("text"), carrying(song)).defaultPrevented).toBe(
    true,
  );
  expect(received).toHaveBeenCalledWith([song]);
  stopReceiving();
});

test("a link dropped on the page is not opened, and a text field takes it", () => {
  expect(drag("drop", document.body, link()).defaultPrevented).toBe(true);
  const text = document.body.appendChild(document.createElement("textarea"));
  expect(drag("dragover", text, link()).defaultPrevented).toBe(false);
  expect(drag("drop", text, link()).defaultPrevented).toBe(false);
});

test("the guard can be taken away", () => {
  removeGuard();
  expect(drag("drop", document.body, carrying(song)).defaultPrevented).toBe(
    false,
  );
  removeGuard = guardPageDrops();
});
