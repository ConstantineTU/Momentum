const block = /<\/?(?:br|div|li|ol|p|table|tbody|td|th|tr|ul)\b[^>]*>/gi;
const entity = /&(?:#(\d+)|#x([\da-f]+)|(amp|lt|gt|quot|apos|nbsp));/gi;
const characters: Readonly<Record<string, string>> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};

const decode = (text: string): string =>
  text.replace(
    entity,
    (_, decimal?: string, hex?: string, name?: string) =>
      (name && characters[name.toLowerCase()]) ??
      String.fromCodePoint(decimal ? Number(decimal) : parseInt(hex!, 16)),
  );

/** The text of a piece of HTML in one line. */
export const readText = (html: string): string =>
  decode(html.replace(block, " ").replace(/<[^>]*>/g, ""))
    .replace(/\s+/g, " ")
    .trim();

// A page about a person: a user, an item of Wikidata or an article. Commons
// links to its own pages without a scheme.
const authorPage =
  /href="(?:https:)?(\/\/(?:commons\.wikimedia\.org\/wiki\/(?:User|Creator):|www\.wikidata\.org\/wiki\/Q|[a-z-]+\.wikipedia\.org\/wiki\/)[^"]+)"/;

/** Where the HTML with the name of an author links to, if that is a page of Wikimedia. */
export function findAuthorPage(html: string): string | undefined {
  const [, link] = authorPage.exec(html) ?? [];
  return link && `https:${decode(link)}`;
}
