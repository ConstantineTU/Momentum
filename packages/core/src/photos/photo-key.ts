// FNV-1a in 64 bits. Keys stay in this browser, so no secret is needed: only a
// short key that is the same on every run.
const fnvOffset = 0xcbf29ce484222325n;
const fnvPrime = 0x100000001b3n;

const hash = (text: string): string =>
  Array.from(text)
    .reduce(
      (value, character) =>
        BigInt.asUintN(
          64,
          (value ^ BigInt(character.codePointAt(0)!)) * fnvPrime,
        ),
      fnvOffset,
    )
    .toString(16)
    .padStart(16, "0");

/** Some sites encode in another character set, which cannot be decoded. */
function decoded(text: string): string {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

/**
 * The page written one way, however a link writes it: over https, with the host
 * in small letters, without percent-encoding and without an anchor. The query
 * stays, because some pages, such as index.php?curid=1, differ only in it.
 */
const normalized = (page: string): string =>
  decoded(
    // The parser writes the host in small letters, and the first # starts the
    // anchor.
    new URL(page).href.replace(/#.*$/s, "").replace(/^http:/, "https:"),
  );

/**
 * The key of a photo of somebody else, from the page that it is from. Pages of
 * Commons are long and may hold any character, and a key is short and of one
 * length.
 */
export const photoKey = (page: string): string => hash(normalized(page));

/** The key of a photo of the user, from its file. */
export const ownPhotoKey = (fileId: string): string => `own-${fileId}`;
