import {
  type Feed,
  type Photo,
  type TimeOfDay,
  timeOfDay,
} from "@momentum/core";
import credits from "../../assets/backgrounds/backgrounds.json";
import { chooseImage, loadImage } from "./image-loader.ts";

/** How long a picture may take before another one gets its chance. */
const timeLimit = 4000;

export interface ShownPhoto {
  readonly photo: Photo;
  /** The address of the picture that has been loaded. */
  readonly url: string;
  /** Where the arrows go on from. */
  readonly time: TimeOfDay;
  readonly index: number;
}

/** The photos in the package, the last resort of every time of day. */
const bundledPhotos = (time: TimeOfDay): readonly Photo[] =>
  credits[time].map(({ picture, ...credit }) => ({
    ...credit,
    images: [
      {
        width: credit.width,
        url: new URL(
          `../../assets/backgrounds/${picture}.webp`,
          import.meta.url,
        ).href,
      },
    ],
  }));

const random = (amount: number) => Math.floor(Math.random() * amount);

/**
 * Finds the photo to show now and loads it. The arrows go round within a time
 * of day; a new one starts anywhere. A picture that does not come gives way to
 * the one after it, and that one to a photo of the package.
 */
export async function findPhoto(
  feed: Feed | null,
  last: ShownPhoto | undefined,
  step: 1 | -1,
): Promise<ShownPhoto> {
  const time = timeOfDay(new Date());
  const photos = feed?.photos[time] ?? bundledPhotos(time);
  const screen = {
    width: window.innerWidth,
    height: window.innerHeight,
    density: window.devicePixelRatio,
  };
  const start = last?.time === time ? last.index + step : random(photos.length);
  const [first, second] = [start, start + step].map(
    (index) => ((index % photos.length) + photos.length) % photos.length,
  ) as [number, number];

  const load = async (photo: Photo) => {
    const url = chooseImage(photo, screen);
    const loaded = await loadImage(url, timeLimit).then(
      () => true,
      () => false,
    );
    return { url, loaded };
  };

  for (const index of [first, second]) {
    const photo = photos[index]!;
    const { url, loaded } = await load(photo);
    if (loaded) return { photo, url, time, index };
  }
  const spare = bundledPhotos(time).filter(
    ({ source }) => source !== last?.photo.source,
  );
  const photo = spare[random(spare.length)]!;
  const { url } = await load(photo);
  return { photo, url, time, index: second };
}
