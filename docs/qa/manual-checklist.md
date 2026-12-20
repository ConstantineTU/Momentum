# Manual checklist

What automated tests cannot see, or cannot see in every browser. Before a merge, go through the sections whose features the branch changes, in the release builds of `npm run build`:

- **Chrome:** `npx web-ext run --target chromium --source-dir apps/extension/.output/chrome-mv3`
- **Firefox:** `npx web-ext run --source-dir apps/extension/.output/firefox-mv3`
- **Demo:** `npm run preview --workspace @momentum/web` on a desktop. A phone needs the published demo: over plain HTTP a browser does not let the page make IDs for new tasks and bookmarks.

Both browsers open with a fresh profile that goes away with the window. Where a step restarts the browser, install the extension into a profile that stays: `chrome://extensions` → Developer mode → Load unpacked, or `about:debugging#/runtime/this-firefox` → Load Temporary Add-on, which Firefox keeps until it closes.

A dash means that the feature does not exist there.

## Foundation

| Do this                                                        | Expect this                                                                  | Chrome | Firefox | Demo |
| -------------------------------------------------------------- | ---------------------------------------------------------------------------- | ------ | ------- | ---- |
| Install the extension                                          | The only warning is about the new tab page; no errors on the extensions page | [ ]    | [ ]     | —    |
| Open a new tab                                                 | The app appears at once, in the language of the browser                      | [ ]    | [ ]     | [ ]  |
| Walk through the page with Tab                                 | The focus is always visible and nothing is skipped                           | [ ]    | [ ]     | [ ]  |
| Open each panel, press Escape                                  | It closes and the focus returns to its button                                | [ ]    | [ ]     | [ ]  |
| Open a panel, click on another panel's button                  | The second panel opens in one click                                          | [ ]    | [ ]     | [ ]  |
| Turn on reduced motion in the system                           | Panels appear without sliding                                                | [ ]    | [ ]     | [ ]  |
| Narrow the window to 360 px                                    | Nothing is cut off and nothing scrolls sideways                              | —      | —       | [ ]  |
| Open two tabs, change a setting in one                         | The other one follows at once                                                | [ ]    | [ ]     | [ ]  |
| Open a site, change a setting in another tab, press Back       | The page comes back with the new setting                                     | [ ]    | [ ]     | [ ]  |
| Sign in to the browser on two devices, change a setting on one | The other one gets it                                                        | [ ]    | [ ]     | —    |

## Widgets and weather

| Do this                                                         | Expect this                                                     | Chrome | Firefox | Demo |
| --------------------------------------------------------------- | --------------------------------------------------------------- | ------ | ------- | ---- |
| Compare the clock and the date with the system                  | They match; the greeting fits the time of day                   | [ ]    | [ ]     | [ ]  |
| Type a name, close the tab at once, open a new one              | The name is there                                               | [ ]    | [ ]     | [ ]  |
| Press the quote button several times                            | A new quote is typed out each time, in the language of the page | [ ]    | [ ]     | [ ]  |
| Add, finish and delete tasks, then clear them                   | The counters follow; "Done" clears only finished tasks          | [ ]    | [ ]     | [ ]  |
| Add a bookmark to a site with an icon and to one without        | The first shows the icon, the second a letter                   | [ ]    | [ ]     | [ ]  |
| Click a bookmark                                                | The site opens in this tab; in the demo, in a new one           | [ ]    | [ ]     | [ ]  |
| Switch the language, hide every widget and show it again        | Everything follows without a reload                             | [ ]    | [ ]     | [ ]  |
| Type a city in Cyrillic with an English page, pick a suggestion | The weather is for that place and names its source              | [ ]    | [ ]     | [ ]  |
| Add a task in one tab, delete another one in a second tab       | Both tabs end up with the same list                             | [ ]    | [ ]     | [ ]  |

## Backgrounds

| Do this                                                       | Expect this                                                 | Chrome | Firefox | Demo |
| ------------------------------------------------------------- | ----------------------------------------------------------- | ------ | ------- | ---- |
| Open tabs in the morning, by day, in the evening and at night | The landscape fits the time of day                          | [ ]    | [ ]     | [ ]  |
| Read the text on ten different photos                         | All of it is easy to read                                   | [ ]    | [ ]     | [ ]  |
| Look at the caption of a photo                                | It names the author and links to the licence and the source | [ ]    | [ ]     | [ ]  |
| Open a tab, wait a minute, open a second one                  | The second tab has its photo in the first frame             | [ ]    | [ ]     | [ ]  |
| Then go offline and open a new tab                            | A photo appears at once, with its caption                   | [ ]    | [ ]     | [ ]  |
| Close a tab, press back in another one                        | The photo of the closed tab comes back                      | [ ]    | [ ]     | [ ]  |
| Watch a photo for a minute; then turn on reduced motion       | It grows slowly; with less motion it stands still           | [ ]    | [ ]     | [ ]  |
| Turn on auto change every 5 minutes, keep the tab in front    | The photo changes after 5 minutes, not while hidden         | [ ]    | [ ]     | [ ]  |
| Add your own photos, restart the browser                      | They are still there, captioned as yours                    | [ ]    | [ ]     | [ ]  |
| Search for photos by tags                                     | They fit the tags and say that they come from Openverse     | [ ]    | [ ]     | [ ]  |
| Open a permanently private window, add a photo                | It works until the tab closes, and the page says so         | —      | [ ]     | —    |

## Music and demo

| Do this                                             | Expect this                                                             | Chrome | Firefox | Demo |
| --------------------------------------------------- | ----------------------------------------------------------------------- | ------ | ------- | ---- |
| Press play right after the installation             | A starter track plays and names its author and licence                  | [ ]    | [ ]     | [ ]  |
| Drop music files on the player, restart the browser | They are still in the playlist                                          | [ ]    | [ ]     | [ ]  |
| Drop a file next to the player                      | The page stays; music is added, anything else is refused with a message | [ ]    | [ ]     | [ ]  |
| Seek, change the volume, mute, open a new tab       | Track, position and volume are remembered                               | [ ]    | [ ]     | [ ]  |
| Play music in a second tab                          | The first one pauses                                                    | [ ]    | [ ]     | [ ]  |
| Delete your tracks                                  | The space they took is free again                                       | [ ]    | [ ]     | [ ]  |
| Open the demo on an iPhone and an Android phone     | It works, and a note says that data stays in this browser               | —      | —       | [ ]  |
