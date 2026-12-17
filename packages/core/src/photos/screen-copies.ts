interface Size {
  readonly width: number;
  readonly height: number;
}

/** Whether a photo is wide enough for a screen, and no square or panorama. */
export function fillsScreen({ width, height }: Size): boolean {
  const ratio = width / height;
  return width > 1920 && ratio >= 1.3 && ratio <= 2.4;
}

/** The copies that Wikimedia keeps ready. It refuses all other widths. */
export const wikimediaCopies = (
  originalWidth: number,
  addressOf: (width: number) => string,
): { width: number; url: string }[] =>
  [1280, 1920, 3840]
    .filter((width) => width < originalWidth)
    .map((width) => ({ width, url: addressOf(width) }));
