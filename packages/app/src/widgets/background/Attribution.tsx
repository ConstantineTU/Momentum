import type { Photo } from "@momentum/core";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { ExternalLink } from "../../components/ExternalLink.tsx";
import type { ShownPhoto } from "./find-photo.ts";

/** Says who made the photo, and all that has to be said with it. */
export function Attribution({
  credit,
  isFound,
}: Pick<ShownPhoto, "credit" | "isFound">) {
  const [translate] = useTranslation();

  return (
    // Keeps the place of one line. A longer credit is cut there, and grows over
    // what is above it as long as somebody points at it or has the focus in it.
    <div className="relative h-8 max-w-md min-w-0 flex-1">
      <p className="absolute bottom-0 left-0 max-w-full truncate scrim rounded-xl px-3 py-2 text-xs text-muted-foreground focus-within:z-10 focus-within:overflow-visible focus-within:whitespace-normal hover:z-10 hover:whitespace-normal wrap-anywhere">
        {credit === "own" ? (
          translate("background.own")
        ) : (
          <PublishedCredit photo={credit} isFound={isFound} />
        )}
      </p>
    </div>
  );
}

/** "Wikimedia Commons", or "flickr.com" for any other site. */
function siteName(address: string): string {
  const { hostname } = new URL(address);
  return hostname === "commons.wikimedia.org"
    ? "Wikimedia Commons"
    : hostname.replace(/^www\./, "");
}

/** Who made the photo, what one may do with it, and where it is from. */
function PublishedCredit({
  photo: { author, license, source },
  isFound,
}: {
  readonly photo: Photo;
  readonly isFound: boolean;
}) {
  const [translate] = useTranslation();

  return (
    <>
      {translate("background.photo")}{" "}
      <span>
        {author.url ? (
          // Nobody knows the language of a name.
          <Credit href={author.url} lang="">
            {author.name}
          </Credit>
        ) : (
          author.name
        )}
      </span>
      {" · "}
      <Credit href={license.url} lang="en">
        {license.name}
      </Credit>
      {" · "}
      <Credit href={source} lang="en">
        {siteName(source)}
      </Credit>
      {isFound && (
        <>
          {" · "}
          {translate("background.found")}{" "}
          <Credit href="https://openverse.org/" lang="en">
            Openverse
          </Credit>
        </>
      )}
    </>
  );
}

const Credit = (props: {
  readonly href: string;
  readonly lang: string;
  readonly children: ReactNode;
}) => <ExternalLink className="rounded-sm hover:text-foreground" {...props} />;
