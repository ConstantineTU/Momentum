# 2. A plain core, shared widgets and two thin shells

- **Status:** accepted
- **Date:** 2026-12-12

## Context

The same dashboard runs as an extension and as a web page. The two differ in where data is kept, where links open and what the page says about itself, and in little else. The 2021 code mixed the DOM, storage and fetching in every widget, so nothing could be tested without a browser.

## Decision

The repository has six packages:

| Package                  | Holds                                                              | May import          |
| ------------------------ | ------------------------------------------------------------------ | ------------------- |
| `packages/core`          | records and their schemas, the feed, the weather, quotes, time     | zod only            |
| `packages/ui`            | design tokens and Radix primitives                                 | nothing of the app  |
| `packages/app`           | the React widgets, panels and layout                               | `core`, `ui`        |
| `packages/feed-pipeline` | the script that builds the daily feed                              | `core`              |
| `apps/extension`         | the WXT entry point and the `browser.storage` adapter              | `app`, `core`       |
| `apps/web`               | the Vite entry point, the `localStorage` adapter and the demo note | `app`, `core`, `ui` |

- The core is plain TypeScript. Its `tsconfig` has no DOM library, and lint rules forbid `window`, `document`, `localStorage`, `browser` and `chrome` in it, so its tests run in Node.
- The core describes **ports**: a storage area with one contract for every adapter, a store of the user's files, and a channel between tabs. It takes `fetch` as a parameter instead of reaching for the network.
- A shell passes **capabilities** to the app: where links open, and a slot for a notice above the widgets. A widget never asks which shell it runs in, and `packages/app` never imports a shell.
- Packages export their TypeScript sources directly, without a build of their own.

## Consequences

- The boundaries are visible in a few minutes, and lint rules keep them: each rule was proven once on a planted violation.
- Shared contract tests in `@momentum/core/testing` run against the memory, extension and web adapters alike.
- A feature that needs the browser goes into `packages/app` or a shell, never into the core. Something used by one shell only, such as the note of the demo, lives in that shell.
