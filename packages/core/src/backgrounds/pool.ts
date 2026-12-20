import type { Feed } from "../feed/feed-schema.ts";
import { ownPhotoKey, photoKey } from "../photos/photo-key.ts";
import type { Photo } from "../photos/photo.ts";
import type { settings } from "../storage/settings.ts";
import type { TimeOfDay } from "../time/time-of-day.ts";
import type { KeptPhoto } from "./history.ts";

/**
 * A photo that can come next: one of somebody else, or one of the user. A
 * picture of the package never is one, because the app has those at hand.
 */
export type PoolPhoto = Exclude<KeptPhoto, { readonly from: "package" }>;

/** What the photos to show depend on. */
export interface PoolChoice {
  readonly source: (typeof settings.backgroundSource)["fallback"];
  readonly tags: string;
  /** The IDs of the photos of the user. */
  readonly ownPhotos: readonly string[];
  /** What Openverse has found for the tags. Nobody searches for more here. */
  readonly foundPhotos: readonly Photo[];
  readonly feed: Feed | null;
}

export interface Pool {
  /** The settings that the set comes from: a photo of other ones is out of date. */
  readonly signature: string;
  /**
   * - "chosen": the set that the user has chosen.
   * - "spare": the feed stands in for a chosen set without photos.
   * - "package": there is no feed either, so the pictures of the package stand
   *   in, which the app has.
   */
  readonly set: "chosen" | "spare" | "package";
  /** The time of day that the photos are for, or "any" for every time. */
  readonly time: TimeOfDay | "any";
  readonly photos: readonly PoolPhoto[];
}

/** The key of a photo, as the history and the slots know it. */
export const poolPhotoKey = (photo: PoolPhoto): string =>
  photo.from === "own"
    ? ownPhotoKey(photo.fileId)
    : photoKey(photo.credit.source);

const fromWeb =
  (isFound: boolean) =>
  (credit: Photo): PoolPhoto => ({ from: "web", credit, isFound });

function chosenPhotos({
  source,
  ownPhotos,
  foundPhotos,
}: PoolChoice): readonly PoolPhoto[] {
  switch (source) {
    // The feed is not chosen photo by photo.
    case "feed":
      return [];
    case "own-photos":
      return ownPhotos.map((fileId) => ({ from: "own", fileId }));
    case "openverse":
      return foundPhotos.map(fromWeb(true));
  }
}

/**
 * The photos that a background shows next, for showing a photo and for
 * preparing one alike: those that the user has chosen, which belong to every
 * time of day, or else those of the feed for the time of day.
 */
export function photoPool(choice: PoolChoice, time: TimeOfDay): Pool {
  const signature =
    choice.source === "openverse"
      ? `${choice.source} ${choice.tags}`
      : choice.source;
  const chosen = chosenPhotos(choice);
  if (chosen.length > 0) {
    return { signature, set: "chosen", time: "any", photos: chosen };
  }
  const landscapes = choice.feed?.photos[time].map(fromWeb(false));
  if (!landscapes) return { signature, set: "package", time, photos: [] };
  return {
    signature,
    set: choice.source === "feed" ? "chosen" : "spare",
    time,
    photos: landscapes,
  };
}
