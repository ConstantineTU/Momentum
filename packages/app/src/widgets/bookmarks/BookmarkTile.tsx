import {
  type Bookmark,
  bookmarks,
  iconAddress,
  readableHost,
} from "@momentum/core";
import { Button } from "@momentum/ui";
import { XIcon } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ExternalLink } from "../../components/ExternalLink.tsx";
import { focusNextItem } from "../../components/focus-next-item.ts";
import { useLocalData } from "../../platform/PlatformProvider.tsx";

export function BookmarkTile({
  bookmark,
}: {
  readonly bookmark: Bookmark & { readonly id: string };
}) {
  const [translate] = useTranslation();
  const localData = useLocalData();
  const { address, title } = bookmark;
  const host = readableHost(address);
  const name = title || host;

  return (
    <li className="group relative">
      <ExternalLink
        href={address}
        className="flex h-full min-h-28 flex-col items-center justify-center gap-1 rounded-lg bg-muted px-2 py-4 text-center transition-colors hover:bg-accent"
      >
        <SiteIcon address={address} name={name} />
        <span className="line-clamp-2 font-medium wrap-anywhere">{name}</span>
        {title && (
          <span className="line-clamp-1 text-xs wrap-anywhere text-muted-foreground">
            {host}
          </span>
        )}
      </ExternalLink>
      {/* Next to the link, not inside it. Touch screens cannot hover. */}
      <Button
        variant="ghost"
        size="icon"
        className="absolute top-0 right-0 text-muted-foreground opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 hover:text-foreground pointer-coarse:opacity-100"
        aria-label={translate("delete", { name })}
        onClick={({ currentTarget }) => {
          focusNextItem(currentTarget);
          void localData.removeItems(bookmarks, [bookmark.id]);
        }}
      >
        <XIcon />
      </Button>
    </li>
  );
}

/** The icon of the site, or the first letter of the name until it arrives. */
function SiteIcon({
  address,
  name,
}: {
  readonly address: string;
  readonly name: string;
}) {
  const icon = iconAddress(address);
  const [status, setStatus] = useState<"waiting" | "loaded" | "failed">(
    "waiting",
  );

  return (
    <span
      aria-hidden="true"
      className="relative grid size-8 place-items-center text-xl font-semibold"
    >
      {status !== "loaded" && [...name][0]?.toUpperCase()}
      {icon && status !== "failed" && (
        <img
          src={icon}
          alt=""
          loading="lazy"
          // Sites draw their icons for a light tab.
          className={`absolute inset-0 size-full rounded-sm object-contain p-1 ${status === "loaded" ? "bg-foreground" : ""}`}
          onLoad={() => setStatus("loaded")}
          onError={() => setStatus("failed")}
        />
      )}
    </span>
  );
}
