type Receiver = (files: readonly File[]) => void;

let receiver: Receiver | null = null;

const isFileField = (target: EventTarget | null) =>
  target instanceof HTMLInputElement && target.type === "file";

const isEditable = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || target.closest("input, textarea") !== null);

/**
 * Keeps the tab where it is when something is dropped on the page: the
 * browser would open a file or a link in its place. Files go to the receiver
 * of the moment, if there is one. Fields still take what they take.
 */
export function guardPageDrops(page: Window = window): () => void {
  const leftAlone = ({ dataTransfer, target }: DragEvent) =>
    dataTransfer?.types.includes("Files")
      ? isFileField(target)
      : isEditable(target);

  const onDragOver = (event: DragEvent) => {
    if (leftAlone(event)) return;
    event.preventDefault();
    const takesFiles = receiver && event.dataTransfer?.types.includes("Files");
    if (event.dataTransfer)
      event.dataTransfer.dropEffect = takesFiles ? "copy" : "none";
  };
  const onDrop = (event: DragEvent) => {
    if (leftAlone(event)) return;
    event.preventDefault();
    const files = [...(event.dataTransfer?.files ?? [])];
    if (files.length > 0) receiver?.(files);
  };

  page.addEventListener("dragover", onDragOver);
  page.addEventListener("drop", onDrop);
  return () => {
    page.removeEventListener("dragover", onDragOver);
    page.removeEventListener("drop", onDrop);
  };
}

/** Takes the files dropped on the page until the returned function is called. */
export function receivePageDrops(next: Receiver): () => void {
  receiver = next;
  return () => {
    if (receiver === next) receiver = null;
  };
}
