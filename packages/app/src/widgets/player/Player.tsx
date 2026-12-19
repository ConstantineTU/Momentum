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
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { retroIcon, retroIconButton } from "../../components/retro.ts";
import { useOwnFiles } from "../../platform/use-own-files.ts";
import { AddMusic } from "./import/AddMusic.tsx";
import { Playlist } from "./Playlist.tsx";
import { ownTrack, starterTracks, type Track } from "./tracks.ts";
import { usePlayer } from "./use-player.ts";

/** 2021: previous, play and next are drawn in circles. */
const circled =
  "retro:size-8 retro:border-2 retro:border-current retro:opacity-80 retro:hover:bg-transparent retro:hover:opacity-100";

export function Player() {
  const [translate] = useTranslation();
  const own = useOwnFiles("track").data;
  const tracks = useMemo(
    () => [...(own ?? []).map(ownTrack), ...starterTracks],
    [own],
  );
  const { attach, ...player } = usePlayer(tracks);
  const { track, playing, time, duration, volume, failure } = player;
  const percent = Math.round(volume * 100);

  return (
    <section
      aria-label={translate("widgets.audio")}
      className="flex scrim flex-col gap-2 rounded-xl p-4 text-sm sm:w-72 retro:p-0 retro:text-base"
    >
      {/* Loads nothing until somebody presses play. Music has no words to
          caption. */}
      {/* eslint-disable-next-line jsx-a11y-x/media-has-caption */}
      <audio
        ref={attach}
        src={player.address ?? undefined}
        preload="none"
        {...player.handlers}
      />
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
      {/* 2021: "0:00 / 3:05", the time played in gold. */}
      <div className="flex justify-between text-xs text-muted-foreground tabular-nums retro:justify-start retro:gap-1 retro:text-base retro:text-foreground">
        <span className="retro:text-primary">{formatPlayTime(time)}</span>
        <span className="hidden retro:inline" aria-hidden="true">
          /
        </span>
        {/* Nobody knows the length of a track that has not loaded. */}
        <span>{duration === null ? "–:––" : formatPlayTime(duration)}</span>
      </div>
      {/* 2021: the buttons above the track. */}
      <div className="flex items-center gap-1 retro:order-first retro:gap-2">
        <Button
          variant="ghost"
          size="icon"
          className={circled}
          aria-label={translate("player.previous")}
          onClick={() => player.go(-1)}
        >
          <SkipBackIcon className="size-5 retro:size-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className={`${circled} retro:size-10`}
          aria-label={translate(playing ? "player.pause" : "player.play")}
          onClick={player.toggle}
        >
          {playing ? (
            <PauseIcon className="size-5" />
          ) : (
            <PlayIcon className="size-5" />
          )}
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className={circled}
          aria-label={translate("player.next")}
          onClick={() => player.go(1)}
        >
          <SkipForwardIcon className="size-5 retro:size-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className={retroIconButton}
          aria-label={translate(volume > 0 ? "player.mute" : "player.unmute")}
          onClick={player.toggleMute}
        >
          {volume > 0 ? (
            <Volume2Icon className={retroIcon} />
          ) : (
            <VolumeXIcon className={retroIcon} />
          )}
        </Button>
        <Slider
          aria-label={translate("player.volume")}
          aria-valuetext={`${percent} %`}
          className="min-w-12 flex-1 retro:max-w-24"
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
      <AddMusic />
    </section>
  );
}

function TrackName({ track }: { readonly track: Track }) {
  return (
    <div className="min-w-0">
      {/* The tracks of the package have English names. */}
      <p
        className="truncate font-medium retro:text-xl retro:font-normal retro:opacity-80"
        lang={track.credit ? "en" : ""}
      >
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
