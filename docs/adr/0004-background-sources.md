# 4. Backgrounds from open sources, through a daily feed

- **Status:** accepted
- **Date:** 2026-12-12

## Context

The 2021 version took photos from Unsplash and Flickr with keys written into its code. The terms of Unsplash and Pexels forbid wallpaper apps, Pixabay wants its images served from the developer's own server, and a gateway of our own would be a server to run. Wikimedia Commons has many free landscapes with full credits, but asking its API from every new tab would be slow and against its usage guidelines.

## Decision

- **A daily feed.** GitHub Actions runs `packages/feed-pipeline` once a day. It asks the MediaWiki API for horizontal photos of curated landscape categories that are also Quality, Featured or Valued images, at least 1 920 px wide, under CC0, Public domain, CC BY or CC BY-SA, with an author, and not changed in the last 14 days. It picks 20 photos for each time of day and publishes the result at `/feed/v1/feed.json` on the GitHub Pages of this repository.
- **A careful client.** The app checks the feed at most every 6 hours and keeps the last valid one. It checks every record against the schema of the core, from the network and from the cache alike, and shows photos through the standard thumbnail widths of `thumb.wikimedia.org`.
- **A way back for every picture.** A picture that has not arrived within 4 seconds gives way to the next photo of the same time of day, and then to one of the four photos of that time that come with the package. A photo prepared by an earlier tab needs no wait at all ([ADR 0007](0007-prepared-photos-and-history.md)).
- **The user's own photos** are copied into IndexedDB, made smaller than 2 560 px on the long side when they are larger, and do not depend on the time of day.
- **Photos by tags** come from Openverse, which has no key. Since 17 December 2026 it answers one address 10 searches in any 24 hours, and then refuses with the number of seconds until it searches again. Tags are searched only when the field is left and only by a visible tab, and photographs are searched first because their tags are exact. The answers for the last 10 sets of tags are kept for a day. After a refusal no tab searches before the time it names; after any other failure the next try for those tags is an hour later. Either way the settings show when, and an open tab tries again by itself then. The settings and this README say that Openverse does not endorse or certify Momentum, as its terms ask.
- **Publishing.** The site is built with a read-only token and deployed by a job that runs none of our code, only from `main`. The `gh-pages` branch is only read: the 2021 version is copied from it into `/2021/`, without its five copyrighted songs and its Monotype font.

## Consequences

- The feed changes every day, and the same date always gives the same feed.
- A day when Commons cannot be reached publishes the site without a new feed, marks the run as failed, and installed copies keep the feed they have.
- GitHub turns off scheduled runs after 60 days without activity in the repository, so a quiet repository stops refreshing its feed until someone runs it again.
- Credits are part of the data: a photo without a full credit never reaches the screen.
