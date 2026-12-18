import { vi } from "vitest";

/**
 * happy-dom cannot decode or draw, and knows of no storage space. A file with
 * the text "6000x4000" passes for a photo of that size, and a drawn one has its
 * new size for content.
 */
export function fakePhotos(space: StorageEstimate = {}): void {
  fakeSpace(space);
  vi.stubGlobal("createImageBitmap", async (source: Blob) => {
    const size = /^(\d+)x(\d+)$/.exec(await source.text());
    if (!size) throw new DOMException("Not a photo", "InvalidStateError");
    return { width: Number(size[1]), height: Number(size[2]), close: vi.fn() };
  });
  const { prototype } = HTMLCanvasElement;
  vi.spyOn(prototype, "getContext").mockReturnValue({
    drawImage: vi.fn(),
  } as never);
  vi.spyOn(prototype, "toBlob").mockImplementation(function (
    this: HTMLCanvasElement,
    callback,
    type,
  ) {
    callback(new Blob([`${this.width}x${this.height}`], { type: type! }));
  });
  vi.spyOn(prototype, "toDataURL").mockImplementation(function (
    this: HTMLCanvasElement,
  ) {
    return `data:,${this.width}x${this.height}`;
  });
}

/** happy-dom knows of no storage space. */
export function fakeSpace(space: StorageEstimate = {}): void {
  Object.defineProperty(navigator, "storage", {
    configurable: true,
    value: { estimate: async () => space },
  });
}

export const photoFile = (
  name: string,
  size = "1600x1200",
  type = "image/jpeg",
) => new File([size], name, { type });
