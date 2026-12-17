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
  /** The ID of an own photo, and the page that any other one is from. */
  readonly origin: string;
  /** What the arrows go round in, and where they go on from. */
  readonly set: TimeOfDay | "own";
  readonly index: number;
}

/** Everything that the background can choose from. */
export interface PhotoSources {
  /** Come first. Empty as well when the user has chosen other photos. */
  readonly ownPhotos: readonly StoredFile[];
  readonly files: FileStore;
  readonly feed: Feed | null;
}

interface Candidate extends Pick<ShownPhoto, "credit" | "origin"> {
  readonly open: () => Promise<string>;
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

const published = (photo: Photo): Candidate => ({
  credit: photo,
  origin: photo.source,
  open: async () =>
    chooseImage(photo, {
      width: window.innerWidth,
      height: window.innerHeight,
      density: window.devicePixelRatio,
    }),
});

const ownPhoto =
  (files: FileStore) =>
  ({ id: fileId }: StoredFile): Candidate => ({
    credit: "own",
    origin: fileId,
    // Fails for a photo that another tab has just deleted.
    open: async () => URL.createObjectURL((await files.read(fileId))!),
  });

async function load({ open, ...candidate }: Candidate) {
  const url = await open();
  await loadImage(url, timeLimit);
  return { ...candidate, url };
}

const random = (amount: number) => Math.floor(Math.random() * amount);

/**
 * Finds the photo to show now and loads it. The arrows go round within the own
 * photos or within a time of day; another set starts anywhere. A picture that
 * does not come gives way to the one after it, and that one to a photo of the
 * package.
 */
export async function findPhoto(
  { ownPhotos, files, feed }: PhotoSources,
  last: ShownPhoto | undefined,
  step: 1 | -1,
): Promise<ShownPhoto> {
  const time = timeOfDay(new Date());
  const set = ownPhotos.length > 0 ? "own" : time;
  const candidates =
    set === "own"
      ? ownPhotos.map(ownPhoto(files))
      : (feed?.photos[time] ?? bundledPhotos(time)).map(published);
  const start =
    last?.set === set ? last.index + step : random(candidates.length);
  const [first, second] = [start, start + step].map(
    (index) =>
      ((index % candidates.length) + candidates.length) % candidates.length,
  ) as [number, number];

  for (const index of [first, second]) {
    const photo = await load(candidates[index]!).catch(() => null);
    if (photo) return { ...photo, set, index };
  }

  const spares = bundledPhotos(time)
    .map(published)
    .filter(({ origin }) => origin !== last?.origin);
  const { open, ...spare } = spares[random(spares.length)]!;
  const url = await open();
  await loadImage(url, timeLimit).catch(() => {});
  return { ...spare, url, set, index: second };
}
