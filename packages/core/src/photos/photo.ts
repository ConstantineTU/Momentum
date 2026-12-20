import { z } from "../zod.ts";

/** A longer credit has no room next to the photo, and a credit is never cut. */
export const maxCreditLength = 100;

// They draw nothing themselves, but some turn or hide the text around them.
const invisible = /[\p{Cc}\p{Bidi_Control}]/gu;

/**
 * The name that a photo asks to be shown with, in one line of plain text. A
 * second cleaning changes nothing: the feed is checked by cleaning it again.
 */
export const cleanCredit = (text: string): string =>
  text
    .replace(/\s+/g, " ")
    .replace(invisible, "")
    // The spaces on both sides of what has gone.
    .replace(/ {2,}/g, " ")
    .trim();

const address = (hostname: RegExp) => z.url({ protocol: /^https$/, hostname });

/** A name that stands next to the photo. */
const creditText = z
  .string()
  .transform(cleanCredit)
  .pipe(z.string().min(1).max(maxCreditLength));

/**
 * A photo of somebody else with all that has to stand next to it. Its links are
 * data from outside, so each of them can lead only where such a link belongs.
 */
const photoFrom = (hosts: {
  readonly author: RegExp;
  readonly source: RegExp;
  readonly image: RegExp;
}) =>
  z.object({
    /** A photo without one is a photo in the proper sense. */
    kind: z.enum(["painting", "space"]).optional(),
    author: z.object({
      name: creditText,
      url: address(hosts.author).optional(),
    }),
    /** The museum that keeps a painting, when Commons knows it. */
    institution: creditText.optional(),
    license: z.object({
      name: z.string().min(1),
      url: address(/^creativecommons\.org$/),
    }),
    /** The page that tells more about the photo. */
    source: address(hosts.source),
    // The size of the original. Its shape tells which copy fills a screen.
    width: z.int().positive(),
    height: z.int().positive(),
    /** The same picture in several widths, the smallest first. */
    images: z
      .array(z.object({ width: z.int().positive(), url: address(hosts.image) }))
      .min(1),
  });

/** A photo of Wikimedia Commons. */
export const photoSchema = photoFrom({
  author: /^(?:[a-z-]+\.)?(?:wikimedia|wikidata|wikipedia)\.org$/,
  source: /^commons\.wikimedia\.org$/,
  // Wikimedia has moved its thumbnails from one of these hosts to another
  // before.
  image: /^[a-z-]+\.wikimedia\.org$/,
});
export type Photo = z.infer<typeof photoSchema>;

/** A photo that a search has found at one of the many sites it looks at. */
export const foundPhotoSchema = photoFrom({
  author: z.regexes.domain,
  source: z.regexes.domain,
  image: z.regexes.domain,
});

/** Leaves out what cannot be shown: one such photo must not cost the others. */
export const usablePhotos = (
  schema: z.ZodType<Photo>,
  photos: readonly unknown[],
): Photo[] => photos.flatMap((photo) => schema.safeParse(photo).data ?? []);
