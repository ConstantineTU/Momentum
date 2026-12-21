# Momentum

A new-tab dashboard for Chrome and Firefox: the time, a greeting, a quote, the weather, tasks, bookmarks, a music player and a landscape behind them. It began in 2021 as an RS School project in vanilla JavaScript and Gulp, and it is rewritten here in TypeScript and React.

- **Demo:** https://constantinetu.github.io/Momentum/ is the same app in a web page. It keeps what you add in your browser.
- **The 2021 version** still runs at https://constantinetu.github.io/Momentum/2021/, and its code is under the git tag [`legacy-2021`](https://github.com/ConstantineTU/Momentum/tree/legacy-2021).

## What it does

- A clock, the date and a greeting for the time of day, with your name.
- A quote in English or Russian, typed out letter by letter.
- The weather for a place you pick, from Open-Meteo.
- Tasks, and bookmarks that show the icon of their site.
- A landscape behind it all: a daily feed from Wikimedia Commons, your own photos, or photos that Openverse finds by your tags. A new tab opens with its photo at once, even offline; the photo can change by itself or, once you turn it on, drift slowly, and the arrows go back to photos seen in other tabs.
- A music player with three free piano recordings and the music you add from your computer.
- Settings for the language, for each widget and for the look: the new one, a clear one with the widgets right on the photo, or that of 2021 in Oswald.
- Open tabs keep each other up to date, only one of them plays music, and everything works from the keyboard.

## Build it

You need Node 24 and npm 11: `.nvmrc` and `packageManager` in `package.json` name the versions.

```sh
npm ci
npm run build
```

The extension is built into `apps/extension/.output/chrome-mv3` and `apps/extension/.output/firefox-mv3`, and the demo into `apps/web/dist`.

- **Chrome:** open `chrome://extensions`, turn on **Developer mode**, choose **Load unpacked** and pick `apps/extension/.output/chrome-mv3`.
- **Firefox:** open `about:debugging#/runtime/this-firefox`, choose **Load Temporary Add-on…** and pick `manifest.json` in `apps/extension/.output/firefox-mv3`.

| Command                                                                 | What it does                                                                                                                                  |
| ----------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run dev`                                                           | the extension in Chrome, reloading on every change                                                                                            |
| `npm run dev:firefox`                                                   | the same in Firefox                                                                                                                           |
| `npm run dev:web`                                                       | the demo on a local server                                                                                                                    |
| `npm test`                                                              | the unit tests, with Vitest                                                                                                                   |
| `npm run e2e`                                                           | the browser tests of both builds, with Playwright; install its browsers once with `npx playwright install --no-shell chromium firefox webkit` |
| `npm run typecheck` and `npm run lint`                                  | TypeScript, ESLint and Prettier                                                                                                               |
| `npm run check:ui`, `npm run check:manifest` and `npm run lint:firefox` | the rules of the UI kit, both manifests, and Mozilla's linter on the Firefox build                                                            |

Dependencies never run install scripts: `.npmrc` sets `ignore-scripts=true`.

## How it is built

```mermaid
flowchart LR
  core["packages/core<br/>plain TypeScript: records, schemas,<br/>feed, weather, quotes"]
  ui["packages/ui<br/>design tokens and Radix primitives"]
  app["packages/app<br/>React widgets and layout"]
  pipeline["packages/feed-pipeline<br/>the daily feed from Commons"]
  extension["apps/extension<br/>WXT build for Chrome and Firefox"]
  web["apps/web<br/>Vite build of the demo"]

  app --> core
  app --> ui
  pipeline --> core
  extension --> app
  web --> app
```

The core knows nothing of React, the DOM or the browser, so its tests run in Node. The two shells only differ in what they plug in: the extension stores data in `browser.storage`, while the demo stores it in `localStorage` under the prefix `momentum:v1:`. Both keep photos and music in IndexedDB. GitHub Actions builds the feed every day and publishes it with the demo and the 2021 version on GitHub Pages. The decisions behind this are in [docs/adr](docs/adr).

## After installing

**Chrome asks whether you meant to change the page.** The first time it shows the new tab of an extension, Chrome asks "Change back to Google?" or "Did you mean to change this page?". **Change it back** turns Momentum off. To get it back, turn it on again in `chrome://extensions`, and if Chrome asks again, keep the change. Chrome on Linux does not ask.

**Why `unlimitedStorage`.** Your photos and music are copied into the browser. Without this permission the browser may delete them when the disk runs low. Chrome shows no warning for it, while Firefox may say at installation that the extension can "store unlimited amount of client-side data". Besides it, the extension asks only for `storage`, and it reads no website.

## What leaves your browser

| Where                                                | What                                                                                        | When                                                                         |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `geocoding-api.open-meteo.com`, `api.open-meteo.com` | the name of the city you type, or the coordinates of the place you picked, and the language | while you search for a city, and every 30 minutes while the weather is shown |
| `api.openverse.org`                                  | your tags                                                                                   | when you change them, unless the daily limit is used up; kept for a day      |
| the servers of photos found by Openverse             | a request for the photo                                                                     | when such a photo is shown, or ahead, as one of the next photos              |
| `constantinetu.github.io`                            | a request for the feed                                                                      | at most every 6 hours                                                        |
| `thumb.wikimedia.org`                                | a request for a photo of the feed                                                           | when the photo is shown, or ahead, as one of the next photos                 |
| the sites of your bookmarks                          | a request for `/favicon.ico`, which the browser may send with that site's cookies           | when the bookmarks are shown                                                 |
| the sync server of your browser                      | your settings, your name and the place of the weather                                       | when they change, if you sync the browser                                    |

Firefox adds an ID of the installation to the `Origin` header of every request that an extension page makes to another site, so Open-Meteo, Openverse, Wikimedia and GitHub Pages see an ID that does not change. An extension cannot change this ([bug 1405971](https://bugzilla.mozilla.org/show_bug.cgi?id=1405971)). Tasks, bookmarks, photos and music stay in your browser.

## Thanks

- **Wikimedia Commons** and its photographers, for the landscapes of the feed and the ones in the package. Each photo shows its author and licence.
- **Openverse**, for the search by tags. The search is made using Openverse. Openverse does not endorse or certify Momentum.
- **[Open-Meteo](https://open-meteo.com/)**, for the weather data (CC BY 4.0).
- **[Meteocons](https://github.com/basmilius/meteocons)** by Bas Milius, for the weather icons (MIT).
- **[Inter](https://rsms.me/inter/)** by Rasmus Andersson, for the font (SIL Open Font License).
- **[Oswald](https://github.com/googlefonts/OswaldFont)** by the Oswald Project Authors, for the font of the look of 2021 (SIL Open Font License).
- **Kimiko Ishizaka**, for the Aria of the Goldberg Variations and the Prelude in C major from the Well-Tempered Clavier, and **Teknopazzo**, for the Gymnopédie No. 1: recordings given to the public domain (CC0) and found on Wikimedia Commons.
- The English quotes follow the collection of inspirational quotes by Kevin Kruse. The Russian ones were gathered for the 2021 version.
