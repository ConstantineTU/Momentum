import { expect, test, vi } from "vitest";
import placeBrestInRussian from "../../../../e2e/fixtures/open-meteo/place-brest-ru.json" with { type: "json" };
import placeMinskInEnglish from "../../../../e2e/fixtures/open-meteo/place-minsk-en.json" with { type: "json" };
import searchBrest from "../../../../e2e/fixtures/open-meteo/search-brest-en.json" with { type: "json" };
import searchMinskInRussian from "../../../../e2e/fixtures/open-meteo/search-minsk-ru.json" with { type: "json" };
import searchNothing from "../../../../e2e/fixtures/open-meteo/search-nothing.json" with { type: "json" };
import { completePlace, findPlaces } from "./geocoding.ts";

const answering = (body: unknown, accepted = true) =>
  vi.fn(async (address: string) => {
    void address;
    return {
      ok: accepted,
      status: accepted ? 200 : 400,
      json: async () => body,
    };
  });
/** What the only request asked for. */
const asked = (fetch: ReturnType<typeof answering>) => {
  expect(fetch).toHaveBeenCalledOnce();
  const [address, query] = fetch.mock.calls[0]![0].split("?");
  return {
    address,
    ...Object.fromEntries(new Map(query!.split("&").map(splitPair))),
  };
};
const splitPair = (pair: string) =>
  pair.split("=").map(decodeURIComponent) as [string, string];

test("a Latin name is looked up in the language of the page", async () => {
  const fetch = answering(searchBrest);

  const places = await findPlaces(" Brest ", "en", fetch);

  expect(asked(fetch)).toEqual({
    address: "https://geocoding-api.open-meteo.com/v1/search",
    name: "Brest",
    language: "en",
    count: "5",
    format: "json",
  });
  expect(places.map(({ label }) => label)).toEqual([
    // The region is called Brest too and says nothing new.
    "Brest, Belarus",
    "Brest, France, Brittany Region",
    "Brest, Germany, Lower Saxony",
    "Brest, Bulgaria, Pleven",
    "Brest, Bulgaria, Kyustendil",
  ]);
});

test("a Cyrillic name is looked up in Russian on an English page too", async () => {
  const fetch = answering(searchMinskInRussian);

  const places = await findPlaces("Минск", "en", fetch);

  expect(asked(fetch)).toMatchObject({ name: "Минск", language: "ru" });
  expect(places[0]!.label).toBe("Минск, Беларусь");
});

test("an unknown name finds nothing, which is not an error", async () => {
  expect(
    await findPlaces("Qwertyzxcv", "en", answering(searchNothing)),
  ).toEqual([]);
});

test.each([
  { problem: "a refusal", fetch: answering({ error: true }, false) },
  { problem: "a strange answer", fetch: answering({ results: "none" }) },
  {
    problem: "no network",
    fetch: () => Promise.reject(new TypeError("Failed to fetch")),
  },
])("$problem is an error", async ({ fetch }) => {
  await expect(findPlaces("Brest", "en", fetch)).rejects.toThrow();
});

test("a chosen place gets its name in the other language as well", async () => {
  const [, french] = await findPlaces("Brest", "en", answering(searchBrest));
  const fetch = answering(placeBrestInRussian);

  expect(await completePlace(french!, fetch)).toEqual({
    id: 3030300,
    latitude: 48.39029,
    longitude: -4.48628,
    name: { en: "Brest", ru: "Брест" },
  });
  expect(asked(fetch)).toEqual({
    address: "https://geocoding-api.open-meteo.com/v1/get",
    id: "3030300",
    language: "ru",
  });
});

test("a place found in Russian asks for its English name", async () => {
  const [minsk] = await findPlaces(
    "Минск",
    "en",
    answering(searchMinskInRussian),
  );

  const place = await completePlace(minsk!, answering(placeMinskInEnglish));

  expect(place.name).toEqual({ en: "Minsk", ru: "Минск" });
});

test.each([
  { problem: "a refusal", fetch: answering({ error: true }, false) },
  { problem: "a strange answer", fetch: answering({}) },
  {
    problem: "no network",
    fetch: () => Promise.reject(new TypeError("Failed to fetch")),
  },
])("after $problem the known name serves both languages", async ({ fetch }) => {
  const [, french] = await findPlaces("Brest", "en", answering(searchBrest));

  const place = await completePlace(french!, fetch);

  expect(place.name).toEqual({ en: "Brest", ru: "Brest" });
  expect(place).toEqual(french!.place);
});
