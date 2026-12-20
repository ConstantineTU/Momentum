# 3. Versioned records, two storage areas, and tabs that act as one

- **Status:** accepted
- **Date:** 2026-12-12

## Context

Every Ctrl+T opens another copy of the app, and in Chrome and Firefox settings can come from another device through sync. The 2021 version kept whole lists under one key, so an old tab could overwrite tasks that another tab had just added, and data saved by a newer version could break an older one.

## Decision

- **Two areas.** Settings that should follow the user — language, the source of the backgrounds, the tags, the widgets shown, the name and the place of the weather — go to `sync`, one key per field, far below its quotas. Tasks, bookmarks, the state of the player, the history of the photos shown and the caches go to `local`. Photos and music go to IndexedDB. Defaults live in memory, so a new device never writes its own defaults over the user's choice.
- **Only the user writes.** A value is stored when the user changes it. A delayed save is never dropped: it runs at once on blur, on unmount and on `pagehide`. The history of the photos shown is the one exception: each tab writes it by itself, and it never leaves `local` ([ADR 0007](0007-prepared-photos-and-history.md)).
- **Every record is `{schema, data}`.** A record of an older schema goes through pure migrations when it is read. A record of a newer schema puts its area into read-only mode with a notice. A record that fails its schema is copied once to `backup/<key>`, and the default takes its place in memory. The core never deletes or rewrites what it cannot read, and a snapshot test fails when a schema changes without a new version.
- **Tabs act as one.** Each tab follows the changes of the storage. Tasks and bookmarks are stored one record per item, so a tab never writes back a stale list. Changes to the user's files, and the start of music, go to other tabs over a `BroadcastChannel`: music in one tab pauses the others, and only the playing tab keeps its place in the track.
- The demo keeps both areas in `localStorage` as JSON under the prefix `momentum:v1:`, so it never reads the keys of the 2021 version at the same address.

## Consequences

- An older copy of the extension cannot damage data saved by a newer one, and broken data is set aside instead of lost.
- A value that arrives while the user is typing in that field waits until the field loses focus.
- A failed save is shown as "not saved" and is not retried.
- The demo shares its origin with other GitHub Pages sites of the same account. The prefix keeps the keys apart, but not access, so the demo should not hold anything secret.
