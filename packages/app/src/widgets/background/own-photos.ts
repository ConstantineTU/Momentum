import type { FileStore } from "@momentum/core";

const megabyte = 1024 ** 2;
export const maxFileMegabytes = 50;
const maxStoredSize = 1024 * megabyte;

/** In pixels. No screen shows more of a photo. */
const longestSide = 2560;
const previewSide = 160;

export type PhotoProblem = "tooBig" | "notAPhoto" | "noRoom" | "notSaved";

function draw(photo: ImageBitmap, side: number): HTMLCanvasElement {
  const scale = Math.min(1, side / Math.max(photo.width, photo.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(photo.width * scale);
  canvas.height = Math.round(photo.height * scale);
  const context = canvas.getContext("2d")!;
  context.imageSmoothingQuality = "high";
  context.drawImage(photo, 0, 0, canvas.width, canvas.height);
  return canvas;
}

const toJpeg = (canvas: HTMLCanvasElement) =>
  new Promise<Blob>((resolve) =>
    canvas.toBlob((blob) => resolve(blob!), "image/jpeg", 0.9),
  );

async function hasRoom(store: FileStore, size: number): Promise<boolean> {
  const files = await store.list();
  const stored = files.reduce((sum, file) => sum + file.size, 0);
  const { quota = Infinity, usage = 0 } = await navigator.storage.estimate();
  return stored + size <= maxStoredSize && usage + size <= quota;
}

/**
 * Stores a photo from the user's computer, smaller if no screen needs all of
 * it. Returns what is wrong with a file that cannot be stored.
 */
export async function addOwnPhoto(
  store: FileStore,
  source: File,
): Promise<PhotoProblem | null> {
  if (source.size > maxFileMegabytes * megabyte) return "tooBig";
  // Some browsers would draw it, but a drawing with scripts is no photo.
  if (source.type === "image/svg+xml") return "notAPhoto";
  const photo = await createImageBitmap(source).catch(() => null);
  if (!photo) return "notAPhoto";

  const content =
    Math.max(photo.width, photo.height) > longestSide
      ? await toJpeg(draw(photo, longestSide))
      : source;
  const preview = draw(photo, previewSide).toDataURL("image/jpeg", 0.8);
  photo.close();

  try {
    if (!(await hasRoom(store, content.size))) return "noRoom";
    await store.add(
      {
        id: crypto.randomUUID(),
        name: source.name,
        size: content.size,
        createdAt: Date.now(),
        preview,
      },
      content,
    );
    return null;
  } catch (error) {
    return error instanceof DOMException && error.name === "QuotaExceededError"
      ? "noRoom"
      : "notSaved";
  }
}
