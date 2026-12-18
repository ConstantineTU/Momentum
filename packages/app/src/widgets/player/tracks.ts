import type { StoredFile } from "@momentum/core";
import starter from "../../assets/tracks/tracks.json";

/** A track that the player can play, with what has to be said about it. */
export interface Track {
  /** Stays the same between versions: the player keeps it. */
  readonly id: string;
  readonly title: string;
  /** Missing for a track of the user: it is read when its turn comes. */
  readonly url?: string;
  /** In bytes. A track of the user takes room in the browser. */
  readonly size?: number;
  /** Missing for a track of the user. */
  readonly credit?: {
    readonly composer: string;
    readonly author: { readonly name: string; readonly url?: string };
    readonly license: { readonly name: string; readonly url: string };
    readonly source: string;
  };
}

/** A track of the user is called as its file, without the extension. */
export const ownTrack = ({ id: fileId, name, size }: StoredFile): Track => ({
  id: fileId,
  title: name.replace(/(?<=.)\.[^.]*$/, ""),
  size,
});

/** The free tracks of the package. They come after those of the user. */
export const starterTracks: readonly Track[] = starter.map(
  ({ file, title, ...credit }) => ({
    id: file,
    title,
    url: new URL(`../../assets/tracks/${file}.mp3`, import.meta.url).href,
    credit,
  }),
);
