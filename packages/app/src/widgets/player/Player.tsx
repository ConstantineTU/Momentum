import { formatPlayTime } from "@momentum/core";
import { Button, Slider } from "@momentum/ui";
import {
  PauseIcon,
  PlayIcon,
  SkipBackIcon,
  SkipForwardIcon,
  Volume2Icon,
  VolumeXIcon,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { ExternalLink } from "../../components/ExternalLink.tsx";
import { Playlist } from "./Playlist.tsx";
import { starterTracks, type Track } from "./tracks.ts";
import { usePlayer } from "./use-player.ts";

export function Player() {
  const [translate] = useTranslation();
  const { attach, ...player } = usePlayer(starterTracks);
  const { track, playing, time, duration, volume, failure } = player;
  const percent = Math.round(volume * 100);

  return (
    <section
      aria-label={translate("widgets.audio")}
      className="flex scrim flex-col gap-2 rounded-xl p-4 text-sm sm:w-72"
    >
      {/* Loads nothing until somebody presses play. Music has no words to
          caption. */}
      {/* eslint-disable-next-line jsx-a11y-x/media-has-caption */}
      <audio ref={attach} src={track.url} preload="none" {...player.handlers} />
      <TrackName track={track} />
      <Slider
        aria-label={translate("player.position")}
        aria-valuetext={formatPlayTime(time)}
        min={0}
        max={duration ?? 1}
        step={1}
        value={[duration === null ? 0 : Math.min(time, duration)]}
        disabled={duration === null}
        onValueChange={([seconds]) => player.seek(seconds!)}
        onValueCommit={player.keepPlace}
      />
      <div className="flex justify-between text-xs text-muted-foreground tabular-nums">
        <span>{formatPlayTime(time)}</span>
        {/* Nobody knows the length of a track that has not loaded. */}
        <span>{duration === null ? "–:––" : formatPlayTime(duration)}</span>
      </div>
      <div className="flex items-center gap-1">
        <Button
          variant="ghost"
          size="icon"
          aria-label={translate("player.previous")}
          onClick={() => player.go(-1)}
        >
          <SkipBackIcon />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label={translate(playing ? "player.pause" : "player.play")}
          onClick={player.toggle}
        >
          {playing ? <PauseIcon /> : <PlayIcon />}
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label={translate("player.next")}
          onClick={() => player.go(1)}
        >
          <SkipForwardIcon />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label={translate(volume > 0 ? "player.mute" : "player.unmute")}
          onClick={player.toggleMute}
        >
          {volume > 0 ? <Volume2Icon /> : <VolumeXIcon />}
        </Button>
        <Slider
          aria-label={translate("player.volume")}
          aria-valuetext={`${percent} %`}
          className="min-w-12 flex-1"
          min={0}
          max={100}
          step={1}
          value={[percent]}
          onValueChange={([value]) => player.slideVolume(value! / 100)}
          onValueCommit={([value]) => player.keepVolume(value! / 100)}
        />
        <Playlist player={player} />
      </div>
      <p role="status" className="text-xs empty:hidden">
        {failure &&
          translate(failure.skipped ? "player.skipped" : "player.stopped", {
            title: failure.title,
          })}
      </p>
      {track.credit && <License credit={track.credit} />}
    </section>
  );
}

function TrackName({ track }: { readonly track: Track }) {
  return (
    <div className="min-w-0">
      {/* The tracks of the package have English names. */}
      <p className="truncate font-medium" lang={track.credit ? "en" : ""}>
        {track.title}
      </p>
      {track.credit && (
        <p className="truncate text-xs text-muted-foreground">
          {track.credit.composer} · {track.credit.author.name}
        </p>
      )}
    </div>
  );
}

function License({
  credit,
}: {
  readonly credit: NonNullable<Track["credit"]>;
}) {
  const link = "rounded-sm hover:text-foreground";
  return (
    <p className="text-xs text-muted-foreground">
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
