import { Button, Popover, PopoverContent, PopoverTrigger } from "@momentum/ui";
import { ListMusicIcon, Trash2Icon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { DeleteButton } from "../../components/DeleteButton.tsx";
import { ExternalLink } from "../../components/ExternalLink.tsx";
import { ignoreSecondClick } from "../../components/ignore-second-click.ts";
import { retroIcon, retroIconButton } from "../../components/retro.ts";
import { formatSize } from "../../i18n/format-size.ts";
import { useLocale } from "../../i18n/use-locale.ts";
import { maxFileMegabytes } from "../../platform/own-files.ts";
import type { Track } from "./tracks.ts";
import type { PlayerControls } from "./use-player.ts";

/**
 * Every track with its credit and licence, those of the user first. A click
 * plays a track, and those of the user can be deleted.
 */
export function Playlist({ player }: { readonly player: PlayerControls }) {
  const [translate] = useTranslation();
  const locale = useLocale();
  const ownSize = player.tracks.reduce((sum, { size = 0 }) => sum + size, 0);

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className={retroIconButton}
          aria-label={translate("player.playlist")}
        >
          <ListMusicIcon className={retroIcon} />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72 p-1">
        <ol
          aria-label={translate("player.playlist")}
          onClickCapture={ignoreSecondClick}
        >
          {player.tracks.map((track, position) => (
            <li key={track.id}>
              <div className="flex items-center">
                <button
                  type="button"
                  aria-current={position === player.index || undefined}
                  className="flex min-w-0 flex-1 flex-col rounded-sm px-3 py-2 text-left hover:bg-accent aria-[current]:text-primary"
                  onClick={() => player.choose(position)}
                >
                  <span className="truncate" lang={track.credit ? "en" : ""}>
                    {track.title}
                  </span>
                  {track.credit && (
                    <span className="truncate text-xs text-muted-foreground">
                      {track.credit.composer} · {track.credit.author.name}
                    </span>
                  )}
                </button>
                {track.size !== undefined && (
                  <DeleteButton
                    name={track.title}
                    icon={<Trash2Icon />}
                    onDelete={() => player.remove(track)}
                  />
                )}
              </div>
              {track.credit && <License credit={track.credit} />}
            </li>
          ))}
        </ol>
        <p className="flex flex-col gap-1 px-3 py-2 text-xs text-muted-foreground">
          {ownSize > 0 && (
            <span>
              {translate("player.ownSize", {
                size: formatSize(ownSize, locale),
              })}
            </span>
          )}
          <span>
            {translate("player.dropHint", { limit: maxFileMegabytes })}
          </span>
        </p>
      </PopoverContent>
    </Popover>
  );
}

function License({
  credit,
}: {
  readonly credit: NonNullable<Track["credit"]>;
}) {
  const link = "rounded-sm hover:text-foreground";
  return (
    <p className="px-3 pb-2 text-xs text-muted-foreground">
      <ExternalLink href={credit.license.url} lang="en" className={link}>
        {credit.license.name}
      </ExternalLink>
      {" · "}
      <ExternalLink href={credit.source} lang="en" className={link}>
        Wikimedia Commons
      </ExternalLink>
    </p>
  );
}
