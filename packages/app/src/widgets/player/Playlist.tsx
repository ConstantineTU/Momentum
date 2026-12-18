import { Button, Popover, PopoverContent, PopoverTrigger } from "@momentum/ui";
import { ListMusicIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { PlayerControls } from "./use-player.ts";

/** Every track with its credit. A click plays it. */
export function Playlist({ player }: { readonly player: PlayerControls }) {
  const [translate] = useTranslation();

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label={translate("player.playlist")}
        >
          <ListMusicIcon />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72 p-1">
        <ol aria-label={translate("player.playlist")}>
          {player.tracks.map((track, position) => (
            <li key={track.id}>
              <button
                type="button"
                aria-current={position === player.index || undefined}
                className="flex w-full flex-col rounded-sm px-3 py-2 text-left hover:bg-accent aria-[current]:text-primary"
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
            </li>
          ))}
        </ol>
      </PopoverContent>
    </Popover>
  );
}
