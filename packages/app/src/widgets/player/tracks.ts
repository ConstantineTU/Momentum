import starter from "../../assets/tracks/tracks.json";

/** A track that the player can play, with what has to be said about it. */
export interface Track {
  /** Stays the same between versions: the player keeps it. */
  readonly id: string;
  readonly title: string;
  readonly url: string;
  /** Missing for a track of the user. */
  readonly credit?: {
    readonly composer: string;
    readonly author: { readonly name: string; readonly url?: string };
    readonly license: { readonly name: string; readonly url: string };
    readonly source: string;
  };
}

/** The free tracks of the package, for a player that nobody has filled yet. */
export const starterTracks: readonly Track[] = starter.map(
  ({ file, title, ...credit }) => ({
    id: file,
    title,
    url: new URL(`../../assets/tracks/${file}.mp3`, import.meta.url).href,
    credit,
  }),
);
