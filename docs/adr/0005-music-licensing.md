# 5. Free starter tracks, and the user's own music in the browser

- **Status:** accepted
- **Date:** 2026-12-12

## Context

The player of 2021 played five songs that are under copyright and cannot be published. Music is still worth having on the page, and the author wanted adding one's own music to be what the player offers first.

## Decision

- **The five songs of 2021 are gone.** They stay in the history of the `gh-pages` branch, but neither the extension nor the site serves them.
- **Three free tracks come with the package:** piano recordings that their performers gave to the public domain (CC0), found on Wikimedia Commons. They are MP3 files at 128 kbps, levelled to the same loudness, 10.7 MB together. `tracks.json` holds the title, the composer, the performer, the licence and the source of each, and a test checks every file against it. Nothing is loaded before play (`preload="none"`), so the demo does not download music it may never play.
- **The user's own music** is added by a button or by dropping files anywhere on the page. A file is kept only if this browser can read its length, up to 50 MB a file and up to 1 GB together with the photos. It is copied into the same IndexedDB database as the photos, with its file name as its title, and comes before the starter tracks in the playlist. A summary tells what came in and why the rest did not.
- **The page never opens a dropped file in its place:** drops outside the fields of the page are always caught, and files go to the player while it is shown.
- **`unlimitedStorage`** keeps the browser from deleting the user's files when the disk runs low.
- Where the browser keeps no files, as in a private window or in Firefox's permanent private mode, the music plays until the tab closes, and the player says so.

## Consequences

- The package grows by 10.7 MB of music, and a test keeps the starter tracks under 15 MB.
- Only one tab plays at a time, and the device keeps the track, the place in it and the volume of the tab that played last.
- A track the browser cannot play gives way to the next one, and the player stops with a message once every track has failed in a row.
