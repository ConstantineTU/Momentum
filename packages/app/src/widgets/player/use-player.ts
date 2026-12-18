import { playerRecords } from "@momentum/core";
import {
  type SyntheticEvent,
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";
import {
  useFiles,
  useLocalData,
  useLocalValue,
  useTabChannel,
} from "../../platform/PlatformProvider.tsx";
import type { Track } from "./tracks.ts";

/** The playing tab keeps its place in the track at most this often. */
const keepEvery = 5000;
const volumeAfterSilence = 0.3;

type AudioEvent = SyntheticEvent<HTMLAudioElement>;

/** What the audio element knows about the track it has loaded. */
interface Progress {
  readonly trackId: string;
  readonly time: number;
  readonly duration: number | null;
}

/** Why the player has skipped a track, or stopped. */
interface Failure {
  readonly title: string;
  /** False once every track has failed in a row. */
  readonly skipped: boolean;
}

/**
 * Plays the tracks through one audio element, in one tab at a time. Each tab
 * plays its own track; the device keeps the track, the place and the volume
 * of the tab that played last, and a new tab opens them without playing.
 */
export function usePlayer(tracks: readonly Track[]) {
  const localData = useLocalData();
  const channel = useTabChannel();
  const store = useFiles();
  const audio = useRef<HTMLAudioElement | null>(null);
  const attach = useCallback((element: HTMLAudioElement | null) => {
    audio.current = element;
  }, []);
  const savedId = useLocalValue(playerRecords.track);
  const savedPosition = useLocalValue(playerRecords.position);
  const volume = useLocalValue(playerRecords.volume);

  const [currentId, setCurrentId] = useState(savedId);
  const found = tracks.findIndex((track) => track.id === currentId);
  // A kept track that has gone gives way to the first one, from its start.
  const index = Math.max(0, found);
  const track = tracks[index]!;
  const keptPosition = found >= 0 && currentId === savedId ? savedPosition : 0;
  /** Grows with each wish for sound, so that a track that failed is read again. */
  const [asked, setAsked] = useState(0);
  const [own, setOwn] = useState<{ id: string; url: string } | null>(null);
  const address = track.url ?? (own?.id === track.id ? own.url : null);

  const [progress, setProgress] = useState<Progress | null>(null);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [liveVolume, setLiveVolume] = useState<number | null>(null);
  const [failure, setFailure] = useState<Failure | null>(null);
  // What the element knows holds for its own track only.
  const loaded = progress?.trackId === track.id ? progress : null;
  const playing = playingId === track.id;
  const lastKept = useRef(0);
  const failures = useRef(0);
  /** Where to start once the track has loaded. */
  const startAt = useRef(0);
  /** Set by a change of track that goes on playing. */
  const goOn = useRef(false);
  /** Set by music in another tab, which keeps the place from then on. */
  const stoppedElsewhere = useRef(false);

  /** While music plays, the device keeps what plays, also over a choice made in another tab. */
  const keepPosition = (element: HTMLAudioElement) => {
    lastKept.current = Date.now();
    if (savedId !== track.id) {
      void localData.save(playerRecords.track, track.id);
    }
    void localData.save(playerRecords.position, element.currentTime);
  };

  const measure = (element: HTMLAudioElement) => {
    const next: Progress = {
      trackId: track.id,
      time: element.currentTime,
      duration: Number.isFinite(element.duration) ? element.duration : null,
    };
    // The card shows whole seconds, so a smaller step changes nothing.
    setProgress((previous) =>
      previous?.trackId === next.trackId &&
      previous.duration === next.duration &&
      Math.floor(previous.time) === Math.floor(next.time)
        ? previous
        : next,
    );
  };

  const play = () => {
    // It plays as soon as the browser has read it.
    if (!address) {
      goOn.current = true;
      setAsked((count) => count + 1);
      return;
    }
    const element = audio.current!;
    // Nothing is loaded yet: begin where this or another tab stopped.
    if (element.readyState === HTMLMediaElement.HAVE_NOTHING) {
      startAt.current = keptPosition;
    }
    // A failure comes as an error event as well.
    void element.play().catch(() => {});
  };

  const choose = (next: number, keepPlaying: boolean) => {
    const chosen = tracks[(next + tracks.length) % tracks.length]!;
    // The same track goes on, or starts over once it has ended.
    if (chosen.id === track.id) {
      if (keepPlaying) play();
      return;
    }
    goOn.current = keepPlaying;
    if (keepPlaying) setAsked((count) => count + 1);
    setCurrentId(chosen.id);
    void localData.save(playerRecords.track, chosen.id);
    void localData.save(playerRecords.position, 0);
  };

  /** The track cannot be played: the next one plays, until every one failed. */
  const fail = () => {
    setPlayingId(null);
    failures.current += 1;
    const skipped = failures.current < tracks.length;
    setFailure({ title: track.title, skipped });
    if (skipped) choose(index + 1, true);
  };

  /** Whatever the user does next deserves a fresh round of tries. */
  const forgetFailures = () => {
    failures.current = 0;
    setFailure(null);
  };

  // A track of the user is read once sound is wanted: it may take tens of
  // megabytes. One that cannot be read fails like one that cannot be played.
  const giveUp = useEffectEvent(fail);
  useEffect(() => {
    if (track.url || asked === 0) return;
    let url: string | null = null;
    let current = true;
    void store
      .read(track.id)
      .catch(() => null)
      .then((content) => {
        if (!current) return;
        if (!content) return giveUp();
        url = URL.createObjectURL(content);
        setOwn({ id: track.id, url });
      });
    return () => {
      current = false;
      if (!url) return;
      URL.revokeObjectURL(url);
      // A revoked address must not come back with its track.
      const revoked = url;
      setOwn((known) => (known?.url === revoked ? null : known));
    };
  }, [store, track.id, track.url, asked]);

  // A new track has its address now.
  const startChosenTrack = useEffectEvent(() => {
    if (!goOn.current || !address) return;
    goOn.current = false;
    play();
  });
  useEffect(() => startChosenTrack(), [track.id, address]);

  useEffect(() => {
    const element = audio.current!;
    element.volume = liveVolume ?? volume;
    element.muted = muted;
  }, [liveVolume, volume, muted]);

  useEffect(
    () =>
      channel.subscribe((message) => {
        const element = audio.current;
        if (!("started" in message) || !element || element.paused) return;
        stoppedElsewhere.current = true;
        element.pause();
      }),
    [channel],
  );

  const keepOnLeaving = useEffectEvent((element: HTMLAudioElement) => {
    if (!element.paused) keepPosition(element);
  });
  useEffect(() => {
    const element = audio.current!;
    const leave = () => keepOnLeaving(element);
    window.addEventListener("pagehide", leave);
    return () => {
      window.removeEventListener("pagehide", leave);
      // A hidden player falls silent.
      leave();
      element.pause();
    };
  }, []);

  const handlers = {
    onPlay: () => {
      setPlayingId(track.id);
      // Music added later comes first, and must not take its place.
      setCurrentId(track.id);
      lastKept.current = Date.now();
      channel.send({ started: "music" });
      // The place that this tab keeps belongs to its own track.
      if (savedId !== track.id) {
        void localData.save(playerRecords.track, track.id);
      }
    },
    onPause: ({ currentTarget }: AudioEvent) => {
      setPlayingId(null);
      if (!stoppedElsewhere.current) keepPosition(currentTarget);
      stoppedElsewhere.current = false;
    },
    onLoadedMetadata: ({ currentTarget }: AudioEvent) => {
      failures.current = 0;
      const start = startAt.current;
      startAt.current = 0;
      if (start > 0 && start < currentTarget.duration) {
        currentTarget.currentTime = start;
      }
      measure(currentTarget);
    },
    onTimeUpdate: ({ currentTarget }: AudioEvent) => {
      measure(currentTarget);
      if (!currentTarget.paused && Date.now() - lastKept.current >= keepEvery) {
        keepPosition(currentTarget);
      }
    },
    onEnded: () => choose(index + 1, true),
    onError: fail,
  };

  const shownVolume = muted ? 0 : (liveVolume ?? volume);
  return {
    attach,
    handlers,
    tracks,
    track,
    address,
    index,
    playing,
    time: loaded ? loaded.time : keptPosition,
    /** Unknown until the track has loaded. */
    duration: loaded?.duration ?? null,
    volume: shownVolume,
    failure,
    toggle: () => {
      forgetFailures();
      if (playing) audio.current!.pause();
      else play();
    },
    go: (step: 1 | -1) => {
      forgetFailures();
      choose(index + step, playing);
    },
    choose: (position: number) => {
      forgetFailures();
      choose(position, true);
    },
    seek: (seconds: number) => {
      const element = audio.current!;
      element.currentTime = seconds;
      measure(element);
    },
    /** A track of the user. The one that plays gives way to the next one. */
    remove: (removed: Track) => {
      if (removed.id === track.id) choose(index + 1, false);
      void store.remove(removed.id);
    },
    /** Once the place has been chosen, also for a tab opened later. */
    keepPlace: () => keepPosition(audio.current!),
    /** While the slider moves. Only its last value is kept. */
    slideVolume: (value: number) => {
      setMuted(false);
      setLiveVolume(value);
    },
    keepVolume: (value: number) => {
      setLiveVolume(null);
      void localData.save(playerRecords.volume, value);
    },
    toggleMute: () => {
      if (shownVolume > 0) return setMuted(true);
      setMuted(false);
      if (volume === 0) {
        void localData.save(playerRecords.volume, volumeAfterSilence);
      }
    },
  };
}

export type PlayerControls = Omit<ReturnType<typeof usePlayer>, "attach">;
