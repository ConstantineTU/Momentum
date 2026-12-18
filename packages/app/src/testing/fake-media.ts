import { vi } from "vitest";

interface MediaState {
  readonly src: string;
  paused: boolean;
  time: number;
  /** NaN until the metadata has come. */
  duration: number;
}

/**
 * happy-dom plays nothing. This makes audio and video elements load, play,
 * end and fail as in a browser: a track lasts `durations[src]` seconds, 100
 * by default, and one in `broken` cannot be played. Undone by
 * vi.restoreAllMocks.
 */
export function fakeMedia({
  durations = {},
  broken = new Set<string>(),
}: {
  readonly durations?: Readonly<Record<string, number>>;
  readonly broken?: ReadonlySet<string>;
} = {}) {
  const states = new WeakMap<HTMLMediaElement, MediaState>();
  // A new address starts the element afresh, with no events, as in browsers.
  const stateOf = (element: HTMLMediaElement) => {
    const src = element.getAttribute("src") ?? "";
    const known = states.get(element);
    if (known?.src === src) return known;
    const fresh = { src, paused: true, time: 0, duration: Number.NaN };
    states.set(element, fresh);
    return fresh;
  };
  const fire = (element: HTMLMediaElement, type: string) =>
    element.dispatchEvent(new Event(type));
  const { prototype } = HTMLMediaElement;

  vi.spyOn(prototype, "paused", "get").mockImplementation(function (
    this: HTMLMediaElement,
  ) {
    return stateOf(this).paused;
  });
  vi.spyOn(prototype, "duration", "get").mockImplementation(function (
    this: HTMLMediaElement,
  ) {
    return stateOf(this).duration;
  });
  vi.spyOn(prototype, "readyState", "get").mockImplementation(function (
    this: HTMLMediaElement,
  ) {
    return Number.isNaN(stateOf(this).duration)
      ? HTMLMediaElement.HAVE_NOTHING
      : HTMLMediaElement.HAVE_METADATA;
  });
  vi.spyOn(prototype, "currentTime", "get").mockImplementation(function (
    this: HTMLMediaElement,
  ) {
    return stateOf(this).time;
  });
  vi.spyOn(prototype, "currentTime", "set").mockImplementation(function (
    this: HTMLMediaElement,
    time: number,
  ) {
    stateOf(this).time = time;
  });
  vi.spyOn(prototype, "play").mockImplementation(async function (
    this: HTMLMediaElement,
  ) {
    const state = stateOf(this);
    if (state.paused) {
      state.paused = false;
      fire(this, "play");
    }
    if (broken.has(state.src)) {
      fire(this, "error");
      throw new DOMException("No supported source.", "NotSupportedError");
    }
    if (Number.isNaN(state.duration)) {
      state.duration = durations[state.src] ?? 100;
      fire(this, "loadedmetadata");
    }
    // An ended track starts over.
    if (state.time >= state.duration) state.time = 0;
  });
  vi.spyOn(prototype, "pause").mockImplementation(function (
    this: HTMLMediaElement,
  ) {
    const state = stateOf(this);
    if (state.paused) return;
    state.paused = true;
    fire(this, "pause");
  });

  return {
    /** Plays on for that many seconds. */
    advance(element: HTMLMediaElement, seconds: number) {
      const state = stateOf(element);
      state.time = Math.min(state.duration, state.time + seconds);
      fire(element, "timeupdate");
    },
    /** Reaches the end of the track. */
    finish(element: HTMLMediaElement) {
      const state = stateOf(element);
      state.time = state.duration;
      state.paused = true;
      fire(element, "timeupdate");
      fire(element, "pause");
      fire(element, "ended");
    },
  };
}
