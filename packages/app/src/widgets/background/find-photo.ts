import {
  type Feed,
  type FileStore,
  type Photo,
  type StoredFile,
  type TimeOfDay,
  timeOfDay,
} from "@momentum/core";
import credits from "../../assets/backgrounds/backgrounds.json";
import { chooseImage, loadImage } from "./image-loader.ts";

/** How long a picture may take before another one gets its chance. */
const timeLimit = 4000;

export interface ShownPhoto {
  /** The address of the picture that has been loaded. */
  readonly url: string;
  /** Nobody has to be named for a photo of the user. */
  readonly credit: Photo | "own";
  /** Openverse has to be named as well when it has found the photo. */
  readonly isFound: boolean;
  /** The ID of an own photo, and the page that any other one is from. */
  readonly origin: string;
  /** What the arrows go round in, and where they go on from. */
  readonly set: string;
  readonly index: number;
}

interface Candidate extends Pick<ShownPhoto, "credit" | "isFound" | "origin"> {
  readonly open: () => Promise<{
    readonly url: string;
    /** In pixels. A narrower picture counts as none. */
    readonly minWidth?: number;
  }>;
}

export interface PhotoSet {
  /** The arrows start anywhere when they come to a set with another name. */
  readonly name: string;
  readonly photos: readonly Candidate[];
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

export const chooseForWindow = (photo: Photo) =>
  chooseImage(photo, {
    width: window.innerWidth,
    height: window.innerHeight,
    density: window.devicePixelRatio,
  });

const publishedPhoto = (photo: Photo): Candidate => ({
  credit: photo,
  isFound: false,
  origin: photo.source,
  open: async () => ({ url: chooseForWindow(photo).url }),
});

export const foundPhoto = (photo: Photo): Candidate => ({
  ...publishedPhoto(photo),
  isFound: true,
  async open() {
    const { url, width } = chooseForWindow(photo);
    // Some sites promise the original and send a preview.
    return { url, minWidth: Math.min(width, 1920) };
  },
});

export const ownPhoto =
  (files: FileStore) =>
  ({ id: fileId }: StoredFile): Candidate => ({
    credit: "own",
    isFound: false,
    origin: fileId,
    // Fails for a photo that another tab has just deleted.
    open: async () => ({
      url: URL.createObjectURL((await files.read(fileId))!),
    }),
  });

/** Photos of the feed for a time of day, or those of the package. */
const landscapes = (feed: Feed | null, time: TimeOfDay): PhotoSet => ({
  name: time,
  photos: (feed?.photos[time] ?? bundledPhotos(time)).map(publishedPhoto),
});

async function load({ open, ...photo }: Candidate) {
  const { url, minWidth } = await open();
  try {
    await loadImage(url, timeLimit, minWidth);
  } catch (error) {
    // Lets go of an own photo. Other addresses do not mind.
    URL.revokeObjectURL(url);
    throw error;
  }
  return { ...photo, url };
}

const random = (amount: number) => Math.floor(Math.random() * amount);

/**
 * Finds the photo to show now and loads it: one of those that the user has
 * chosen, or a landscape for the time of day when there are none. The arrows go
 * round within such a set. A picture that does not come gives way to the one
 * after it, and that one to a photo of the package.
 */
export async function findPhoto(
  chosen: PhotoSet,
  feed: Feed | null,
  last: ShownPhoto | undefined,
  step: 1 | -1,
): Promise<ShownPhoto> {
  const time = timeOfDay(new Date());
  const { name: set, photos } =
    chosen.photos.length > 0 ? chosen : landscapes(feed, time);
  const start = last?.set === set ? last.index + step : random(photos.length);
  const [first, second] = [start, start + step].map(
    (index) => ((index % photos.length) + photos.length) % photos.length,
  ) as [number, number];

  for (const index of [first, second]) {
    const photo = await load(photos[index]!).catch(() => null);
    if (photo) return { ...photo, set, index };
  }

  const spares = bundledPhotos(time)
    .map(publishedPhoto)
    .filter(({ origin }) => origin !== last?.origin);
  const { open, ...spare } = spares[random(spares.length)]!;
  const { url } = await open();
  await loadImage(url, timeLimit).catch(() => {});
  return { ...spare, url, set, index: second };
}
