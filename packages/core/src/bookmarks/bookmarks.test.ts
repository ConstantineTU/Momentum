import { expect, test } from "vitest";
import { createRecordStore } from "../storage/store.ts";
import { createMemoryStorage } from "../testing/memory-storage.ts";
import { bookmarks } from "./bookmarks.ts";

const now = Date.UTC(2026, 11, 17);

test.each([
  { title: "a".repeat(50), address: "https://example.com/", saved: true },
  { title: "", address: "http://example.com/", saved: true },
  { title: "a".repeat(51), address: "https://example.com/", saved: false },
  { title: "Script", address: "javascript:alert(1)", saved: false },
  { title: "Files", address: "ftp://files.example/", saved: false },
  { title: "Host", address: "example.com", saved: false },
])("$title at $address: saved is $saved", async (sample) => {
  const { local } = createMemoryStorage();
  const store = createRecordStore({
    area: local,
    backup: local,
    records: [bookmarks],
  });
  await store.load();

  const { title, address, saved } = sample;
  const bookmark = { title, address, createdAt: now };
  expect(await store.saveItem(bookmarks, "one", bookmark)).toBe(saved);
});
