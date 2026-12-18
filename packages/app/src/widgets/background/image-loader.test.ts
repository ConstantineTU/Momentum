import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { chooseImage, loadImage } from "./image-loader.ts";

describe("the copy of a photo for a screen", () => {
  const photo = {
    width: 6000,
    height: 4000,
    images: [1280, 1920, 3840].map((width) => ({ width, url: `${width} px` })),
  };

  test.each([
    { screen: [1280, 720, 1], copy: 1280 },
    { screen: [1920, 1080, 1], copy: 1920 },
    { screen: [1440, 900, 2], copy: 3840 },
    { screen: [2560, 1440, 1], copy: 3840 },
    { screen: [5120, 2880, 1], copy: 3840 },
    // Held upright, a phone shows a narrow strip of a photo as high as itself.
    { screen: [360, 740, 1], copy: 1280 },
    { screen: [360, 740, 3], copy: 3840 },
    // A little stretching is not seen, and the next copy is four times as big.
    { screen: [2300, 1200, 1], copy: 1920 },
    { screen: [2310, 1200, 1], copy: 3840 },
  ])("$screen takes the one of $copy px", ({ screen, copy }) => {
    const [width, height, density] = screen as [number, number, number];
    expect(chooseImage(photo, { width, height, density }).width).toBe(copy);
  });

  test("a photo with one copy has no choice", () => {
    const small = { ...photo, images: [{ width: 1920, url: "only" }] };
    const screen = { width: 3840, height: 2160, density: 2 };
    expect(chooseImage(small, screen).url).toBe("only");
  });
});

describe("loading", () => {
  const images: FakeImage[] = [];
  class FakeImage {
    src = "";
    naturalWidth = 1920;
    onload = () => {};
    onerror = () => {};
    readonly decoding = Promise.withResolvers<void>();
    readonly decode = () => this.decoding.promise;
    constructor() {
      images.push(this);
    }
  }

  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("Image", FakeImage);
    images.length = 0;
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
  const load = (minWidth?: number) => {
    const ended = vi.fn();
    loadImage("https://example.com/a.jpg", 4000, minWidth).then(
      () => ended("ready"),
      () => ended("failed"),
    );
    return { ended, image: images[0]! };
  };
  const pass = (time: number) => vi.advanceTimersByTimeAsync(time);

  test("ends when the picture can be drawn", async () => {
    const { ended, image } = load();
    expect(image.src).toBe("https://example.com/a.jpg");
    image.onload();
    await pass(0);
    expect(ended).not.toHaveBeenCalled();

    image.decoding.resolve();
    await pass(0);

    expect(ended).toHaveBeenCalledWith("ready");
  });

  test("waits as long as it takes for somebody to look at the tab", async () => {
    const { ended, image } = load();
    image.onload();
    await pass(3_600_000);
    expect(ended).not.toHaveBeenCalled();

    image.decoding.resolve();
    await pass(0);

    expect(ended).toHaveBeenCalledWith("ready");
  });

  test("fails at once when there is no picture or it is broken", async () => {
    const missing = load();
    missing.image.onerror();
    await pass(0);
    expect(missing.ended).toHaveBeenCalledWith("failed");
    images.length = 0;

    const broken = load();
    broken.image.onload();
    broken.image.decoding.reject(new Error("broken"));
    await pass(0);
    expect(broken.ended).toHaveBeenCalledWith("failed");
    expect(vi.getTimerCount()).toBe(0);
  });

  test.each([
    { minWidth: 1920, outcome: "ready" },
    { minWidth: 1921, outcome: "failed" },
  ])(
    "a picture of 1920 px is $outcome where $minWidth are needed",
    async ({ minWidth, outcome }) => {
      const { ended, image } = load(minWidth);
      image.onload();
      image.decoding.resolve();
      await pass(0);
      expect(ended).toHaveBeenCalledWith(outcome);
    },
  );

  test("fails after its time, but lets the download go on", async () => {
    const { ended, image } = load();
    await pass(3999);
    expect(ended).not.toHaveBeenCalled();

    await pass(1);

    expect(ended).toHaveBeenCalledWith("failed");
    expect(image.src).toBe("https://example.com/a.jpg");
  });
});
