import {
  type FileArea,
  findPrepared,
  type KeptPhoto,
  type Photo,
  type PhotoCache,
  photoKey,
  pickNewPhoto,
  type Pool,
  type PoolPhoto,
  poolPhotoKey,
  type PreparedPhoto,
  removePrepared,
  type Step,
  type Stop,
  type StorageArea,
  type TimeOfDay,
  type Trail,
} from "@momentum/core";
import credits from "../../assets/backgrounds/backgrounds.json";
import { chooseImage, loadImage } from "./image-loader.ts";

/** How long a picture may take before another one gets its chance. */
const timeLimit = 4000;
/** The only site that lets the page read its pictures. */
export const readableHost = "thumb.wikimedia.org";

export interface ShownPhoto extends Stop {
  /** The address of the picture that has been loaded. */
  readonly url: string;
  /** Nobody has to be named for a photo of the user. */
  readonly credit: Photo | "own";
  /** Openverse has to be named as well when it has found the photo. */
  readonly isFound: boolean;
}

/** A photo that has come, before the tab shows it. */
export type LoadedPhoto = Omit<ShownPhoto, "shownAt">;

/** Where pictures come from. */
interface Sources {
  readonly photos: Pick<PhotoCache, "get">;
  readonly files: Pick<FileArea, "read">;
  /** Hears that a picture has to come over the network, which takes a while. */
  readonly onDemand: () => void;
}

type PackagePicture = (typeof credits)[TimeOfDay][number];

const packagePictures: readonly PackagePicture[] =
  Object.values(credits).flat();

/** A picture of the package as a photo, with its credit and its file. */
const packageCredit = ({ picture, ...credit }: PackagePicture): Photo => ({
  ...credit,
  images: [
    {
      width: credit.width,
      url: new URL(`../../assets/backgrounds/${picture}.webp`, import.meta.url)
        .href,
    },
  ],
});

/** Whether the package still has a picture that the history names. */
export const isInPackage = (picture: string): boolean =>
  packagePictures.some((item) => item.picture === picture);

const packagePicture = (picture: string): PackagePicture =>
  packagePictures.find((item) => item.picture === picture)!;

type PackagePhoto = Extract<KeptPhoto, { readonly from: "package" }>;

export const packageUrl = ({ picture }: PackagePhoto): string =>
  packageCredit(packagePicture(picture)).images[0]!.url;

/** A photo to pick, and how the history keeps it once it is shown. */
interface Choice<Kept extends KeptPhoto = KeptPhoto> {
  readonly pick: PoolPhoto;
  readonly photo: Kept;
}

/**
 * The pictures of the package for a time of day. The picker takes them for
 * photos of Commons, whose key they share, and the history keeps them by name.
 */
const packageChoices = (time: TimeOfDay): Choice<PackagePhoto>[] =>
  credits[time].map((item) => ({
    pick: { from: "web", credit: packageCredit(item), isFound: false },
    photo: { from: "package", picture: item.picture },
  }));

/** The photos that a new one is picked from. */
const choicesOf = (pool: Pool, time: TimeOfDay): Choice[] =>
  pool.set === "package"
    ? packageChoices(time)
    : pool.photos.map((photo) => ({ pick: photo, photo }));

/** Whether the set has a photo to offer other than the one on the screen. */
export const offersOther = (pool: Pool, time: TimeOfDay, shown: string) =>
  choicesOf(pool, time).some(({ pick }) => poolPhotoKey(pick) !== shown);

const keyOf = (photo: KeptPhoto): string =>
  photo.from === "package"
    ? photoKey(packagePicture(photo.picture).source)
    : poolPhotoKey(photo);

function creditOf(photo: KeptPhoto): Pick<ShownPhoto, "credit" | "isFound"> {
  switch (photo.from) {
    case "web":
      return { credit: photo.credit, isFound: photo.isFound };
    case "package":
      return {
        credit: packageCredit(packagePicture(photo.picture)),
        isFound: false,
      };
    case "own":
      return { credit: "own", isFound: false };
  }
}

export const loaded = (photo: KeptPhoto, url: string): LoadedPhoto => ({
  key: keyOf(photo),
  photo,
  ...creditOf(photo),
  url,
});

/**
 * The copy of a photo for this window, and the least width that it may have:
 * some sites that Openverse finds promise the original and send a preview.
 */
export function copyForWindow({
  credit,
  isFound,
}: {
  readonly credit: Photo;
  readonly isFound: boolean;
}): { readonly url: string; readonly minWidth: number } {
  const { url, width } = chooseImage(credit, {
    width: window.innerWidth,
    height: window.innerHeight,
    density: window.devicePixelRatio,
  });
  return { url, minWidth: isFound ? Math.min(width, 1920) : 0 };
}

/** The bytes of a picture, unless the site refuses or the time is up. */
export async function fetchPicture(url: string, limit: number): Promise<Blob> {
  const answer = await fetch(url, { signal: AbortSignal.timeout(limit) });
  if (!answer.ok) throw new Error(`${url} answers ${answer.status}.`);
  return answer.blob();
}

/** Resolves to the address once the picture can be drawn at once. */
async function ready(url: string, minWidth = 0): Promise<string> {
  try {
    await loadImage(url, timeLimit, minWidth);
  } catch (error) {
    // Lets go of the bytes. Other addresses do not mind.
    URL.revokeObjectURL(url);
    throw error;
  }
  return url;
}

/**
 * Brings a picture over the network: one of Wikimedia as bytes, the way the
 * prepared ones come, and one of another site, which lets the page draw its
 * pictures but not read them, by its address.
 */
async function download(url: string, minWidth: number): Promise<string> {
  if (new URL(url).hostname !== readableHost) return ready(url, minWidth);
  const picture = await fetchPicture(url, timeLimit);
  return ready(URL.createObjectURL(picture), minWidth);
}

/**
 * Brings the picture of a photo: from the cache of pictures or the network,
 * from the package, or from the files of the user.
 */
async function open(
  photo: KeptPhoto,
  { photos, files, onDemand }: Sources,
): Promise<string> {
  switch (photo.from) {
    case "web": {
      const { url, minWidth } = copyForWindow(photo);
      const kept = await photos.get(url);
      if (kept) return ready(URL.createObjectURL(kept), minWidth);
      onDemand();
      return download(url, minWidth);
    }
    case "package":
      return ready(packageUrl(photo));
    case "own": {
      // Another tab may have deleted it.
      const file = await files.read(photo.fileId);
      if (!file) throw new Error(`${photo.fileId} has gone.`);
      return ready(URL.createObjectURL(file));
    }
  }
}

/**
 * Takes the first of the steps whose photo comes. One that does not come, such
 * as an own photo that has been deleted, gives way to the next.
 */
export async function takeStep(
  steps: readonly Step[],
  sources: Sources,
): Promise<{ readonly shown: ShownPhoto; readonly trail: Trail } | null> {
  for (const { stop, trail } of steps) {
    const url = await open(stop.photo, sources).catch(() => null);
    if (url) return { shown: { ...loaded(stop.photo, url), ...stop }, trail };
  }
  return null;
}

/** Brings the picture of a prepared photo: its bytes, or else its address. */
function openPrepared(
  entry: PreparedPhoto,
  picture: Blob | null,
  { onDemand }: Sources,
): Promise<string> {
  // Only a picture of another site comes without bytes, from the cache of the
  // browser if it is still there.
  if ("copy" in entry && !picture) {
    onDemand();
    return download(entry.copy, 0);
  }
  return ready(URL.createObjectURL(picture!));
}

/**
 * The first prepared photo for the set and the time of day, other than the one
 * on the screen, out of its slot.
 */
async function takePrepared(
  cache: StorageArea,
  sources: Sources,
  pool: Pool,
  time: TimeOfDay,
  shown: string | undefined,
): Promise<LoadedPhoto | null> {
  const found = await findPrepared(
    { cache, photos: sources.photos, files: sources.files },
    pool,
    time,
    shown,
  ).catch(() => null);
  if (!found) return null;
  const { entry, picture } = found;
  await removePrepared(cache, poolPhotoKey(entry.photo)).catch(() => {});
  const url = await openPrepared(entry, picture, sources).catch(() => null);
  return url ? loaded(entry.photo, url) : null;
}

/**
 * A photo picked from the set that comes. If its picture does not, another one
 * gets its chance, as long as there are tries left.
 */
async function pickAndOpen(
  choices: readonly Choice[],
  exclusions: Omit<Parameters<typeof pickNewPhoto>[1], "prepared">,
  sources: Sources,
  tries: number,
): Promise<LoadedPhoto | null> {
  if (tries === 0) return null;
  const picked = pickNewPhoto(
    choices.map(({ pick }) => pick),
    { ...exclusions, prepared: [] },
  );
  const choice = choices.find(({ pick }) => pick === picked);
  if (!choice) return null;
  const url = await open(choice.photo, sources).catch(() => null);
  if (url) return loaded(choice.photo, url);
  const others = choices.filter((other) => other !== choice);
  return pickAndOpen(others, exclusions, sources, tries - 1);
}

/** A picture of the package for the time of day, other than those to avoid. */
export function pickPackagePhoto(
  time: TimeOfDay,
  exclusions: Omit<Parameters<typeof pickNewPhoto>[1], "prepared">,
): PackagePhoto {
  const choices = packageChoices(time);
  const picked = pickNewPhoto(
    choices.map(({ pick }) => pick),
    { ...exclusions, prepared: [] },
  );
  return choices.find(({ pick }) => pick === picked)!.photo;
}

/** A picture of the package other than the one on the screen, which always comes. */
async function packagePhoto(
  time: TimeOfDay,
  shown: string | undefined,
): Promise<LoadedPhoto> {
  const photo = pickPackagePhoto(time, { shown, history: [] });
  const url = packageUrl(photo);
  await loadImage(url, timeLimit).catch(() => {});
  return loaded(photo, url);
}

/**
 * Finds a new photo and loads it: the first prepared one for the set and the
 * time of day, or else one picked from the set. A picture that does not come
 * gives way to another one of the set, and that one to a picture of the
 * package. A private window of the extension leaves the prepared photos alone:
 * their bytes are in a cache that it does not have.
 */
export async function findNewPhoto(
  {
    cache,
    isPrivate,
    ...sources
  }: Sources & { readonly cache: StorageArea; readonly isPrivate: boolean },
  pool: Pool,
  time: TimeOfDay,
  exclusions: {
    /** The key of the photo on the screen, if there is one. */
    readonly shown: string | undefined;
    /** The keys of the history, the newest first. */
    readonly history: readonly string[];
  },
): Promise<LoadedPhoto> {
  const prepared = isPrivate
    ? null
    : await takePrepared(cache, sources, pool, time, exclusions.shown);
  return (
    prepared ??
    (await pickAndOpen(choicesOf(pool, time), exclusions, sources, 2)) ??
    packagePhoto(time, exclusions.shown)
  );
}
