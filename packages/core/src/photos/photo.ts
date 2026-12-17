import { z } from "../zod.ts";

/** A longer credit has no room next to the photo, and a credit is never cut. */
export const maxCreditLength = 100;

// They draw nothing themselves, but some turn or hide the text around them.
const invisible = /[\p{Cc}\p{Bidi_Control}]/gu;

/** The name that a photo asks to be shown with, in one line of plain text. */
export const cleanCredit = (text: string): string =>
  text.replace(/\s+/g, " ").replace(invisible, "").trim();

const address = (hostname: RegExp) => z.url({ protocol: /^https$/, hostname });

/**
 * A photo of somebody else with all that has to stand next to it. Its links are
 * data from outside, so each of them can lead only where such a link belongs.
 */
export const photoSchema = z.object({
  author: z.object({
    name: z
      .string()
      .transform(cleanCredit)
      .pipe(z.string().min(1).max(maxCreditLength)),
    url: address(
      /^(?:[a-z-]+\.)?(?:wikimedia|wikidata|wikipedia)\.org$/,
    ).optional(),
  }),
  license: z.object({
    name: z.string().min(1),
    url: address(/^creativecommons\.org$/),
  }),
  /** The page that tells more about the photo. */
  source: address(/^commons\.wikimedia\.org$/),
  // The size of the original. Its shape tells which copy fills a screen.
  width: z.int().positive(),
  height: z.int().positive(),
  /** The same picture in several widths, the smallest first. */
  images: z
    .array(
      z.object({
        width: z.int().positive(),
        // Wikimedia has moved its thumbnails from one of these hosts to
        // another before.
        url: address(/^[a-z-]+\.wikimedia\.org$/),
      }),
    )
    .min(1),
});
export type Photo = z.infer<typeof photoSchema>;
