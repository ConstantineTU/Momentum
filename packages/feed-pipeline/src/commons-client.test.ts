import { describe, expect, test, vi } from "vitest";
import recorded from "../fixtures/commons-files.json" with { type: "json" };
import { createCommons } from "./commons-client.ts";

/** A server that gives its answers one after another. */
function connect(...answers: readonly (() => Response)[]) {
  const requests: {
    url: URL;
    agent: string | null;
    signal: AbortSignal | null | undefined;
  }[] = [];
  let running = 0;
  let mostAtOnce = 0;
  const fetch = async (address: string | URL | Request, init?: RequestInit) => {
    running += 1;
    mostAtOnce = Math.max(mostAtOnce, running);
    requests.push({
      url: new URL(String(address)),
      agent: new Headers(init?.headers).get("user-agent"),
      signal: init?.signal,
    });
    await Promise.resolve();
    running -= 1;
    return answers[requests.length - 1]!();
  };
  const wait = vi.fn(async (milliseconds: number) => void milliseconds);
  return { requests, fetch, wait, mostAtOnce: () => mostAtOnce };
}
const files = (...titles: readonly string[]) => ({
  query: {
    pages: recorded.query.pages.filter(({ title }) =>
      titles.some((start) => title.startsWith(`File:${start}`)),
    ),
  },
});

test("a file comes with what decides about it", async () => {
  const { fetch, wait } = connect(() => Response.json(files("Karula")));

  const [file] = await createCommons({ fetch, wait }).search("anything");

  expect(file).toEqual({
    title: "File:Karula vaade.jpg",
    mime: "image/jpeg",
    width: 3557,
    height: 2002,
    thumbnail: expect.stringMatching(
      /^https:\/\/thumb\.wikimedia\.org\/.*\/1920px-Karula_vaade\.jpg$/,
    ),
    uploadedAt: new Date("2014-05-31T10:11:10Z"),
    editedAt: new Date("2026-06-20T09:27:25Z"),
    license: "cc-by-sa-3.0-ee",
    artist: expect.stringContaining("Amadvr"),
    attribution: "",
    assessments: ["featured", "potd"],
    categories: expect.arrayContaining(["Sunsets of Estonia"]),
  });
});

test("the next part is asked for only after the one before, until the end", async () => {
  const { requests, fetch, wait, mostAtOnce } = connect(
    () =>
      Response.json({
        ...files("Karula"),
        continue: { gsroffset: 50, continue: "gsroffset||" },
      }),
    () => Response.json(files("Lake Tahoe")),
  );

  const found = await createCommons({ fetch, wait }).search("lakes");

  expect(found.map(({ title }) => title.slice(5, 11))).toEqual([
    "Karula",
    "Lake T",
  ]);
  expect(mostAtOnce()).toBe(1);
  const [first, second] = requests.map(({ url }) => url.searchParams);
  expect(first!.get("gsrsearch")).toContain("lakes");
  expect(first!.get("maxlag")).toBe("5");
  expect(first!.has("gsroffset")).toBe(false);
  expect(second!.get("gsroffset")).toBe("50");
});

test("a file that comes in two parts is put together", async () => {
  const [page] = files("Karula").query.pages;
  const { revisions, ...rest } = page!;
  const { fetch, wait } = connect(
    () =>
      Response.json({
        query: { pages: [rest] },
        continue: { rvcontinue: "1" },
      }),
    () =>
      Response.json({
        query: {
          pages: [{ pageid: rest.pageid, title: rest.title, revisions }],
        },
      }),
  );

  const found = await createCommons({ fetch, wait }).search("anything");

  expect(found).toHaveLength(1);
  expect(found[0]).toMatchObject({ width: 3557, license: "cc-by-sa-3.0-ee" });
});

test.each([
  { contact: undefined, agent: /^MomentumFeedBot\/[\d.]+ node\/24/ },
  {
    contact: "https://example.com/feed",
    agent: /^MomentumFeedBot\/[\d.]+ \(https:\/\/example\.com\/feed\) node\/24/,
  },
])("it says who is asking, contact: $contact", async ({ contact, agent }) => {
  const { requests, fetch, wait } = connect(() => Response.json(files()));

  await createCommons({ fetch, wait, contact }).search("anything");

  expect(requests[0]!.agent).toMatch(agent);
});

describe("a failure", () => {
  const tooMany = () => new Response("Too many", { status: 429 });
  const searchIsBusy = () =>
    Response.json({ error: { code: "any", info: "Search is too busy." } });

  test("may pass: the next try comes when the server says, or after a while", async () => {
    const { requests, fetch, wait } = connect(
      () =>
        Response.json(
          { error: { code: "maxlag", info: "Waiting for a database" } },
          { headers: { "retry-after": "7" } },
        ),
      tooMany,
      searchIsBusy,
      () => {
        throw new TypeError("fetch failed");
      },
      () => Response.json(files("Karula")),
    );

    const found = await createCommons({ fetch, wait }).search("anything");

    expect(found).toHaveLength(1);
    expect(requests).toHaveLength(5);
    const pauses = wait.mock.calls.flat();
    expect(pauses.slice(0, 4)).toEqual([7000, 10_000, 20_000, 40_000]);
  });

  test("cut off on the way is tried again, and no request may hang", async () => {
    const { requests, fetch, wait } = connect(
      () => new Response('{"query": {"pa', { status: 200 }),
      () => Response.json(files("Karula")),
    );

    const found = await createCommons({ fetch, wait }).search("anything");

    expect(found).toHaveLength(1);
    expect(requests).toHaveLength(2);
    for (const { signal } of requests) {
      expect(signal).toBeInstanceOf(AbortSignal);
      expect(signal!.aborted).toBe(false);
    }
  });

  test.each([
    { answer: searchIsBusy, message: "Search is too busy." },
    { answer: tooMany, message: "status 429" },
  ])("that does not pass ends the run: $message", async (sample) => {
    const { requests, fetch, wait } = connect(
      ...Array.from({ length: 20 }, () => sample.answer),
    );

    await expect(
      createCommons({ fetch, wait }).search("anything"),
    ).rejects.toThrow(sample.message);
    expect(requests).toHaveLength(6);
  });
});
