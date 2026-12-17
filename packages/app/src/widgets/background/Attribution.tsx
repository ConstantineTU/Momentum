import type { Photo } from "@momentum/core";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { ExternalLink } from "../../components/ExternalLink.tsx";

/** Says who made the photo. It needs no more than that if the user did. */
export function Attribution({ credit }: { readonly credit: Photo | "own" }) {
  const [translate] = useTranslation();

  return (
    // Keeps the place of one line. A longer credit is cut there, and grows over
    // what is above it as long as somebody points at it or has the focus in it.
    <div className="relative h-8 max-w-md min-w-0 flex-1">
      <p className="absolute bottom-0 left-0 max-w-full truncate scrim rounded-xl px-3 py-2 text-xs text-muted-foreground focus-within:z-10 focus-within:overflow-visible focus-within:whitespace-normal hover:z-10 hover:whitespace-normal wrap-anywhere">
        {credit === "own" ? (
          translate("background.own")
        ) : (
          <PublishedCredit photo={credit} />
        )}
      </p>
    </div>
  );
}

/** Who made the photo, what one may do with it, and where it is from. */
function PublishedCredit({
  photo: { author, license, source },
}: {
  readonly photo: Photo;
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
        Wikimedia Commons
      </Credit>
    </>
  );
}

const Credit = (props: {
  readonly href: string;
  readonly lang: string;
  readonly children: ReactNode;
}) => <ExternalLink className="rounded-sm hover:text-foreground" {...props} />;
