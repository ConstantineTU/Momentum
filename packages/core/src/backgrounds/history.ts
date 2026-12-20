import { foundPhotoSchema } from "../photos/photo.ts";
import type { WithId } from "../storage/by-age.ts";
import type { RecordCollection } from "../storage/store.ts";
import { z } from "../zod.ts";

/** As many different photos as the history keeps. */
const historySize = 100;

/**
 * A photo as the history keeps it. One of somebody else is kept whole, so that
 * it outlives the feed and the answers of Openverse. A picture of the package is
 * kept by its name: the address of its file changes with every build, and the
 * app finds the picture and its credit in the package again. A photo of the
 * user is kept by its file.
 */
export const keptPhotoSchema = z.discriminatedUnion("from", [
  z.object({
    /** From the feed or from Openverse. */
    from: z.literal("web"),
    credit: foundPhotoSchema,
    /** Openverse has to be named as well when it has found the photo. */
    isFound: z.boolean(),
  }),
  z.object({
    from: z.literal("package"),
    /** Its name in backgrounds.json. */
    picture: z.string().min(1).max(100),
  }),
  z.object({ from: z.literal("own"), fileId: z.string().min(1).max(100) }),
]);
export type KeptPhoto = z.infer<typeof keptPhotoSchema>;

const historyEntrySchema = z.object({
  photo: keptPhotoSchema,
  /** When a tab last showed the photo, in milliseconds since 1970. */
  shownAt: z.int(),
});
export type HistoryEntry = z.infer<typeof historyEntrySchema>;

/**
 * The photos shown last in any tab, under the key of each photo. It stays on
 * this device. A tab writes it without the user doing anything, which is fine
 * here: no other device argues with it.
 */
export const history: RecordCollection<HistoryEntry> = {
  prefix: "history/",
  data: historyEntrySchema,
  migrations: [],
};

const newestFirst = <Entry extends { readonly shownAt: number }>(
  entries: readonly (readonly [string, Entry])[],
) => entries.toSorted(([, left], [, right]) => right.shownAt - left.shownAt);

/**
 * What showing a photo changes in the history. A photo shown before moves to
 * the top instead of coming twice. The oldest records give way, so that the
 * history keeps the photo and the newest others up to its size; two tabs that
 * remove the same records at once do no harm.
 */
export function recordShown(
  entries: ReadonlyMap<string, HistoryEntry>,
  key: string,
  photo: KeptPhoto,
  now: Date,
): {
  readonly save: { readonly itemId: string; readonly data: HistoryEntry };
  readonly remove: readonly string[];
} {
  const others = [...entries].filter(([itemId]) => itemId !== key);
  return {
    save: { itemId: key, data: { photo, shownAt: now.getTime() } },
    remove: newestFirst(others)
      .slice(historySize - 1)
      .map(([itemId]) => itemId),
  };
}

/**
 * The history with the photo shown last first. A record of a picture that the
 * package no longer has counts as missing.
 */
export const shownPhotos = (
  entries: ReadonlyMap<string, HistoryEntry>,
  isInPackage: (picture: string) => boolean,
): WithId<HistoryEntry>[] =>
  newestFirst([...entries])
    .filter(
      ([, { photo }]) => photo.from !== "package" || isInPackage(photo.picture),
    )
    .map(([itemId, entry]) => ({ ...entry, id: itemId }));
