import { expect, test } from "vitest";
import { ownPhotoKey, photoKey } from "./photo-key.ts";

const page =
  "https://commons.wikimedia.org/wiki/File:Lofoten,_Norway_(Unsplash).jpg";

test.each([
  {
    written: "over http",
    link: "http://commons.wikimedia.org/wiki/File:Lofoten,_Norway_(Unsplash).jpg",
  },
  {
    written: "with capitals in the host",
    link: "https://Commons.Wikimedia.ORG/wiki/File:Lofoten,_Norway_(Unsplash).jpg",
  },
  {
    written: "with percent-encoding",
    link: "https://commons.wikimedia.org/wiki/File:Lofoten%2C_Norway_%28Unsplash%29.jpg",
  },
  { written: "with an anchor", link: `${page}#/media/File:Lofoten.jpg` },
])("a page of Commons $written has the same key", ({ link }) => {
  expect(photoKey(link)).toBe(photoKey(page));
});

test("a photo of the feed and the same one of the package have one key", () => {
  // The feed encodes the name of a file, and the package keeps the link that
  // Commons gave.
  const ofFeed =
    "https://commons.wikimedia.org/wiki/File:Desn%C3%A1_river_(Unsplash).jpg";
  const ofPackage =
    "https://commons.wikimedia.org/wiki/File:Desn%C3%A1_river_%28Unsplash%29.jpg";

  expect(photoKey(ofFeed)).toBe(photoKey(ofPackage));
});

test("pages told apart by their query alone have keys of their own", () => {
  const curid = (number: number) =>
    photoKey(`https://commons.wikimedia.org/w/index.php?curid=${number}`);

  expect(curid(1)).not.toBe(curid(2));
});

test("a key is short and of one length, however long the page", () => {
  const long = `https://commons.wikimedia.org/wiki/File:${"Very_long_name_".repeat(20)}.jpg`;

  expect(photoKey(page)).toMatch(/^[0-9a-f]{16}$/);
  expect(photoKey(long)).toMatch(/^[0-9a-f]{16}$/);
});

test("a key stays the same from one run to the next: tabs keep it", () => {
  expect(photoKey(page)).toBe("136d8967eb7f952d");
});

test("a page with a broken percent-encoding still has a key", () => {
  const latin = "https://example.com/photos/caf%E9";

  expect(photoKey(latin)).toMatch(/^[0-9a-f]{16}$/);
  expect(photoKey(latin)).not.toBe(photoKey("https://example.com/photos/caf"));
});

test("a photo of the user is known by its file", () => {
  expect(ownPhotoKey("8c0e5d8e-2b1f-4f0a-9d7c-3e6a1b2c4d5f")).toBe(
    "own-8c0e5d8e-2b1f-4f0a-9d7c-3e6a1b2c4d5f",
  );
});
