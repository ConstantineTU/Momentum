import { type Photo, photoSchema } from "../photos/photo.ts";
import { z } from "../zod.ts";

// One unusable photo must not cost the others.
const usablePhotos = z
  .array(z.unknown())
  .transform((photos) =>
    photos.flatMap((photo): Photo[] => {
      const { data } = photoSchema.safeParse(photo);
      return data ? [data] : [];
    }),
  )
  .refine((photos) => photos.length > 0);

const feedSchema = z.object({
  /** A feed of another version has an address of its own. */
  version: z.literal(1),
  /** The day that the photos were chosen for, such as "2026-12-17". */
  date: z.iso.date(),
  photos: z.object({
    night: usablePhotos,
    morning: usablePhotos,
    afternoon: usablePhotos,
    evening: usablePhotos,
  }),
});
export type Feed = z.infer<typeof feedSchema>;

/**
 * What can be shown of a feed. Null when it is of another version or has no
 * usable photo for some time of day.
 */
export const readFeed = (stored: unknown): Feed | null =>
  feedSchema.safeParse(stored).data ?? null;
