import type { Photo } from "@momentum/core";

/** Stretching by a fifth is not seen, and the next copy is four times as big. */
const stretch = 1.2;

/**
 * The address of the smallest copy that looks sharp when the photo covers a
 * screen of that size.
 */
export function chooseImage(
  { width, height, images }: Pick<Photo, "width" | "height" | "images">,
  screen: {
    readonly width: number;
    readonly height: number;
    readonly density: number;
  },
): string {
  const shownWidth = Math.max(screen.width, (screen.height * width) / height);
  const needed = (shownWidth * screen.density) / stretch;
  const image = images.find((copy) => copy.width >= needed) ?? images.at(-1)!;
  return image.url;
}

/**
 * Resolves when the picture can be drawn at once. Rejects when it is broken or
 * has not been downloaded within the time limit in milliseconds.
 */
export async function loadImage(url: string, timeLimit: number): Promise<void> {
  const image = new Image();
  const download = Promise.withResolvers<void>();
  const timer = setTimeout(() => {
    download.reject(new Error(`${url} takes too long.`));
    // Nobody waits for the rest of it.
    image.src = "";
  }, timeLimit);

  image.onload = () => download.resolve();
  image.onerror = () => download.reject(new Error(`${url} does not load.`));
  image.src = url;
  await download.promise.finally(() => clearTimeout(timer));
  // Without a limit: in a tab that nobody sees, Chrome puts this off until
  // somebody does.
  await image.decode();
}
