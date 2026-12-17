import type { Photo } from "@momentum/core";

/** Stretching by a fifth is not seen, and the next copy is four times as big. */
const stretch = 1.2;

/** The smallest copy that looks sharp when the photo covers the screen. */
export function chooseImage(
  { width, height, images }: Pick<Photo, "width" | "height" | "images">,
  screen: {
    readonly width: number;
    readonly height: number;
    readonly density: number;
  },
): Photo["images"][number] {
  const shownWidth = Math.max(screen.width, (screen.height * width) / height);
  const needed = (shownWidth * screen.density) / stretch;
  return images.find((copy) => copy.width >= needed) ?? images.at(-1)!;
}

/**
 * Resolves when the picture can be drawn at once. Rejects when it is broken,
 * narrower than it should be, or has not been downloaded within the time limit
 * in milliseconds.
 */
export async function loadImage(
  url: string,
  timeLimit: number,
  minWidth = 0,
): Promise<void> {
  const image = new Image();
  const download = Promise.withResolvers<void>();
  // The download goes on, so that a later tab has the picture at once.
  const timer = setTimeout(
    () => download.reject(new Error(`${url} takes too long.`)),
    timeLimit,
  );

  image.onload = () => download.resolve();
  image.onerror = () => download.reject(new Error(`${url} does not load.`));
  image.src = url;
  await download.promise.finally(() => clearTimeout(timer));
  if (image.naturalWidth < minWidth) throw new Error(`${url} is too small.`);
  // Without a limit: in a tab that nobody sees, Chrome puts this off until
  // somebody does.
  await image.decode();
}
