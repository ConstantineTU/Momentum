# 1. WXT for the extension, Vite for the demo, npm workspaces

- **Status:** accepted
- **Date:** 2026-12-12

## Context

The 2021 version was one page built with Gulp. The rewrite has to ship as a Manifest V3 extension for Chrome and Firefox and as a web demo, from one code base, and the build has to come out the same from a clean clone on Windows, where the author works, and on Ubuntu, where CI and the reviewers of Mozilla's add-on store run it. Mozilla rebuilds the submitted sources with npm.

## Decision

- **WXT** builds the extension for both browsers. Firefox is built as Manifest V3 too, which WXT does not do by default.
- **Vite** builds the demo. WXT runs on Vite as well, so both builds share one plugin setup for React and Tailwind.
- **npm workspaces**, not pnpm, because Mozilla rebuilds with npm. Node 24 and npm 11 are pinned in `.nvmrc`, `engines` and `packageManager`, every dependency has an exact version, and the lockfile is committed.
- Install scripts of dependencies never run (`ignore-scripts=true`): the author's machine can push to `main`, and `main` publishes the feed and the demo for every user.
- npm scripts use no shell syntax, because npm runs them through `cmd.exe` on Windows. Anything longer than one command is a Node script in `scripts/`.
- The manifest asks for `storage` and `unlimitedStorage` only, with no host permissions and a strict content security policy. A script checks both built manifests, because WXT only warns about what is missing.

## Consequences

- One `npm ci && npm run build` gives both extensions and the demo, and CI runs exactly that on a clean checkout.
- WXT is still at version 0.x and may break between minor releases, so its version is exact and every update is a change of its own.
- The demo carries its security policy in a `<meta>` tag, because GitHub Pages sends no headers of ours.
- zod is imported through one module that turns on its `jitless` mode: otherwise its first schema calls `new Function`, which the policy of the extension forbids.
