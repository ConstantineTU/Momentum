# 7. Photos prepared ahead, a cache of pictures, and one history for all tabs

- **Status:** accepted
- **Date:** 2026-12-20

## Context

A new tab picked its photo only after the page had started, and then waited for the picture over the network. The first frame was dark, and on a slow network the clock stood on a blank page for seconds. Pictures of the feed come from `thumb.wikimedia.org` without a `Cache-Control` header, so the browser keeps them as it likes and cannot be counted on for the next tab. The arrows knew only the photos of their own tab, so a photo seen in a closed tab could not be found again.

## Decision

- **Three slots of prepared photos.** The keys `cache/prepared/0`, `cache/prepared/1` and `cache/prepared/2` in `local` each hold one photo ready to show. A tab takes one and fills the others, and taking and filling write different keys, so two tabs never overwrite each other, as [ADR 0003](0003-data-storage.md) asks of lists. A slot holds the whole photo, as the feed gives it, or the ID of an own photo, together with the time of day it is for, the settings it was chosen for and the address of the chosen copy. A slot whose settings or time of day have passed, or that fails its schema, counts as empty. Like the cache of the feed, the slots live outside the versions of the data schema.
- **Bytes kept in a cache of pictures.** Pictures from `thumb.wikimedia.org` are downloaded ahead and kept in the named cache `momentum:v1:photos` of Cache Storage: that host answers with `access-control-allow-origin: *`. Own photos need no bytes there, as they are in IndexedDB; the photos of the package are never prepared, as they come with it. Other servers of Openverse rarely allow this, so a tab only loads their picture once, and the next one hopes for the cache of the browser. A download gives up after 2 minutes. Bytes that no slot names are deleted, but only those stored more than 10 minutes ago, because a tab nearby may have stored them and not yet written its slot. Other caches of the origin are never touched: the demo shares it with other GitHub Pages sites of the account.
- **The first frame has its photo.** The app reads the slots while the stores load, and decodes the picture before the first render, waiting at most 300 ms more. A slot whose bytes have gone is dropped, and the next one is taken. Without a usable slot the first frame shows an own photo, when the source is the user's photos, or else a photo of the package for the time of day. The first picture of a tab does not fade in.
- **Private windows** of the extension neither read nor write the slots, because they share `storage.local` with the other windows but not the cache. Their first frame is an own photo or one of the package.
- **The connection for the bytes.** Both shells add `https://thumb.wikimedia.org` to `connect-src` of their policy.
- **One history.** Each photo shown is a record `history/<key>` in `local`, and the 100 newest stay. The key is a hash (FNV-1a, 64 bits) of the normalized address of the photo, with its query, or `own-<id>` for an own photo. A record holds the whole photo, the name of a picture of the package or the ID of an own photo, and the time it was shown, so it outlives a new feed and the expiry of an Openverse answer. A picture of the package is stored by its name, because the address of its file changes with every build. Deleting an own photo deletes its record.
- **The arrows walk the history.** Back goes to the photos shown before the one on the page, in any tab, counted from the time this tab showed it; forward goes back the same way and then brings a new photo, a prepared one at once. A new photo is picked at random among those of the set that are not on the page, not prepared and not shown lately.
- **Motion and auto change** are settings. Motion is off by default and its switch is labelled as a demo: a drift by parts of a pixel a frame jerks in Firefox and ripples in Chrome. Turned on, the photo grows slowly by 10 percent for 40 seconds, unless the system asks for less motion. Auto change goes forward as the arrow does after 5, 15 or 60 minutes of the tab being seen, and is off by default.

## Consequences

- History is written without an action of the user, unlike the rule "Only the user writes" of [ADR 0003](0003-data-storage.md). It stays in `local` and never meets the values of another device, like the place in the track of the player.
- With no locks between tabs, two tabs opened in the same second may show the same photo, or one of them shows a photo of the package.
- Firefox sends the ID of its installation to `thumb.wikimedia.org` as well, as the README says.
- A cache emptied by the browser costs one photo: its slot is dropped, and the next slot or a photo of the package takes its place.
- Cache Storage stands behind a port of the core, like the store of files, so another place for the bytes would change nothing else.
