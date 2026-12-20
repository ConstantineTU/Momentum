import { join } from "node:path";
import type { BrowserContext } from "@playwright/test";
import feed from "../fixtures/feed/feed.json" with { type: "json" };
import forecast from "../fixtures/open-meteo/forecast.json" with { type: "json" };
import brestInRussian from "../fixtures/open-meteo/place-brest-ru.json" with { type: "json" };
import minskInEnglish from "../fixtures/open-meteo/place-minsk-en.json" with { type: "json" };
import searchBrest from "../fixtures/open-meteo/search-brest-en.json" with { type: "json" };
import searchMinskInRussian from "../fixtures/open-meteo/search-minsk-ru.json" with { type: "json" };
import searchNothing from "../fixtures/open-meteo/search-nothing.json" with { type: "json" };
import mountainLakes from "../fixtures/openverse/search-mountains-lake.json" with { type: "json" };

/** For any city but Minsk, so that a test can tell which one it sees. */
const warmerForecast = {
  ...forecast,
  current: { ...forecast.current, temperature_2m: 12 },
};

/** Picks one of the answers that Open-Meteo once gave. */
function openMeteoAnswer({ pathname, searchParams }: URL): unknown {
  switch (pathname) {
    case "/v1/forecast":
      return searchParams.get("latitude") === String(minskInEnglish.latitude)
        ? forecast
        : warmerForecast;
    case "/v1/get":
      return searchParams.get("language") === "ru"
        ? brestInRussian
        : minskInEnglish;
    case "/v1/search":
      if (searchParams.get("language") === "ru") return searchMinskInRussian;
      return searchParams.get("name") === "Brest" ? searchBrest : searchNothing;
  }
}

/** Stands in for every photo of somebody else. */
const picture = join(
  import.meta.dirname,
  "../../packages/app/src/assets/backgrounds/mount-fuji.webp",
);

/**
 * The only place that answers for the outside world: tests must not depend on
 * the network. Whatever has no answer here fails, and the page reports it.
 */
export async function answerExternalRequests(
  context: BrowserContext,
): Promise<void> {
  await context.route(/^https:/, (route) => route.abort());
  await context.route(
    /^https:\/\/(?:geocoding-)?api\.open-meteo\.com\//,
    (route) =>
      route.fulfill({ json: openMeteoAnswer(new URL(route.request().url())) }),
  );
  await context.route(
    "https://constantinetu.github.io/Momentum/feed/v1/feed.json",
    (route) => route.fulfill({ json: feed }),
  );
  await context.route(
    /^https:\/\/api\.openverse\.org\/v1\/images\/\?q=mountains\+lake&/,
    (route) => route.fulfill({ json: mountainLakes }),
  );
  // Wikimedia lets any page read its pictures, which the app downloads ahead.
  await context.route(/^https:\/\/thumb\.wikimedia\.org\//, (route) =>
    route.fulfill({
      path: picture,
      headers: { "access-control-allow-origin": "*" },
    }),
  );
  await context.route(/^https:\/\/pd\.w\.org\//, (route) =>
    route.fulfill({ path: picture }),
  );
}
