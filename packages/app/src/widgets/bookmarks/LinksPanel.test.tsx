import { type Bookmark, bookmarks, type StoragePort } from "@momentum/core";
import { createMemoryStorage } from "@momentum/core/testing";
import { act, cleanup, fireEvent, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { afterEach, expect, onTestFinished, test, vi } from "vitest";
import { renderInApp } from "../../testing/render-in-app.tsx";
import { LinksPanel } from "./LinksPanel.tsx";

afterEach(cleanup);

/** Stores the bookmarks under their hosts as IDs, the first one as the oldest. */
const storedBookmarks = (
  ...items: readonly { address: string; title?: string }[]
) =>
  Object.fromEntries(
    items.map(({ address, title = "" }, index) => [
      bookmarks.prefix + address.split("/")[2],
      { schema: 1, data: { title, address, createdAt: index } },
    ]),
  );
const example = { title: "Example", address: "https://example.com/" };
const mozilla = { title: "Mozilla", address: "https://mozilla.org/" };

const links = () =>
  screen
    .queryAllByRole<HTMLAnchorElement>("link")
    .map(({ href, textContent }) => ({ href, text: textContent }));
const stored = async (storage: StoragePort) =>
  Object.values(await storage.local.list(bookmarks.prefix)).map(
    (record) => (record as { data: Bookmark }).data,
  );
const newBookmark = () => screen.getByRole("button", { name: "New bookmark" });
const titleField = () => screen.getByLabelText<HTMLInputElement>(/Title/);
const addressField = () => screen.getByLabelText<HTMLInputElement>("Address");

test("Enter saves a bookmark, which goes by its host when it has no title", async () => {
  const { storage } = await renderInApp(<LinksPanel />);
  expect(links()).toEqual([]);

  await userEvent.click(newBookmark());
  await userEvent.type(addressField(), "google.com{Enter}");

  expect(links()).toEqual([
    { href: "https://google.com/", text: "Ggoogle.com" },
  ]);
  expect(await stored(storage)).toEqual([
    {
      title: "",
      address: "https://google.com/",
      createdAt: expect.any(Number),
    },
  ]);
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(document.activeElement).toBe(newBookmark());
});

test("a title comes without the spaces around it and ends at 50 characters", async () => {
  await renderInApp(<LinksPanel />);
  await userEvent.click(newBookmark());
  expect(document.activeElement).toBe(titleField());

  await userEvent.paste("a".repeat(51));
  expect(titleField().value).toHaveLength(50);

  await userEvent.clear(titleField());
  await userEvent.type(titleField(), "  My mail ");
  await userEvent.type(addressField(), "почта.рф{Enter}");

  expect(links()).toEqual([
    { href: "https://xn--80a1acny.xn--p1ai/", text: "MMy mailпочта.рф" },
  ]);
});

test("a bookmark that could not be saved stays in its form for another try", async () => {
  const { sync, local } = createMemoryStorage();
  const write = vi
    .fn(local.write)
    .mockRejectedValueOnce(new Error("Quota exceeded"));
  await renderInApp(<LinksPanel />, {
    storage: { sync, local: { ...local, write } },
  });
  await userEvent.click(newBookmark());
  await userEvent.type(titleField(), "Search");
  await userEvent.type(addressField(), "google.com{Enter}");
  expect(links()).toEqual([]);
  expect(titleField().value).toBe("Search");

  await userEvent.click(screen.getByRole("button", { name: "Save" }));

  expect(links()).toEqual([
    { href: "https://google.com/", text: "SSearchgoogle.com" },
  ]);
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("a double click on Save adds one bookmark", async () => {
  const { storage } = await renderInApp(<LinksPanel />);
  await userEvent.click(newBookmark());
  await userEvent.type(addressField(), "google.com");

  // The form takes clicks until it has faded out.
  const form = addressField().form!;
  await act(async () => {
    form.requestSubmit();
    form.requestSubmit();
  });

  expect(await stored(storage)).toHaveLength(1);
});

test("a form that opens while the last one fades out is a new one", async () => {
  const { storage } = await renderInApp(<LinksPanel />);
  // Without an animation to wait for, the old form would be gone at once.
  const style = document.createElement("style");
  style.textContent = "[data-state=closed] { animation-name: fade-out }";
  document.head.append(style);
  onTestFinished(() => style.remove());
  await userEvent.click(newBookmark());
  await userEvent.type(addressField(), "google.com{Enter}");
  expect(screen.getByRole("dialog").dataset.state).toBe("closed");

  await userEvent.click(newBookmark());
  expect(addressField().value).toBe("");
  await userEvent.type(addressField(), "mozilla.org{Enter}");

  expect(await stored(storage)).toHaveLength(2);
});

test("an address that could run code is refused right in its field", async () => {
  const { storage } = await renderInApp(<LinksPanel />);
  await userEvent.click(newBookmark());
  await userEvent.type(titleField(), "Trick{Enter}");
  expect(document.activeElement).toBe(addressField());

  await userEvent.type(addressField(), "javascript:alert(1){Enter}");

  const message = screen.getByRole("alert");
  expect(message.textContent).toContain("not a web address");
  expect(addressField().getAttribute("aria-invalid")).toBe("true");
  expect(addressField().getAttribute("aria-describedby")).toBe(message.id);
  expect(await stored(storage)).toEqual([]);

  // The message goes as soon as the user corrects the address.
  await userEvent.type(addressField(), "x");
  expect(screen.queryByRole("alert")).toBeNull();
});

test("a stored address that could run code gets no tile", async () => {
  await renderInApp(<LinksPanel />, {
    storedLocally: {
      ...storedBookmarks(example),
      "bookmarks/trick": {
        schema: 1,
        data: { title: "Trick", address: "javascript:alert(1)", createdAt: 1 },
      },
    },
  });

  expect(links().map(({ href }) => href)).toEqual([example.address]);
});

test("the first letter stands in until the icon of the site arrives", async () => {
  await renderInApp(<LinksPanel />, {
    storedLocally: storedBookmarks(example, mozilla),
  });
  const [first, second] = screen.getAllByRole("link");
  const iconOf = (link: HTMLElement) => link.querySelector("img");
  expect(iconOf(first!)!.src).toBe("https://example.com/favicon.ico");
  expect(first!.textContent).toBe("EExampleexample.com");

  fireEvent.load(iconOf(first!)!);
  expect(first!.textContent).toBe("Exampleexample.com");

  fireEvent.error(iconOf(second!)!);
  expect(iconOf(second!)).toBeNull();
  expect(second!.textContent).toBe("MMozillamozilla.org");
});

test("a site in the local network gets a letter and no request", async () => {
  await renderInApp(<LinksPanel />, {
    storedLocally: storedBookmarks({ address: "https://localhost:3000/" }),
  });

  expect(links()[0]!.text).toBe("Llocalhost:3000");
  expect(document.querySelector("img")).toBeNull();
});

test("the keyboard reaches a link and its delete button one by one", async () => {
  const { storage } = await renderInApp(<LinksPanel />, {
    storedLocally: storedBookmarks(example, mozilla),
  });

  await userEvent.tab();
  expect(document.activeElement).toBe(screen.getAllByRole("link")[0]);
  await userEvent.tab();
  expect(document.activeElement).toBe(
    screen.getByRole("button", { name: "Delete: Example" }),
  );
  await userEvent.keyboard("{Enter}");

  expect(await stored(storage)).toEqual([expect.objectContaining(mozilla)]);
  expect(document.activeElement).toBe(screen.getByRole("link"));
});

test("the second click of a double click deletes nothing", async () => {
  const { storage } = await renderInApp(<LinksPanel />, {
    storedLocally: storedBookmarks(example),
  });

  const button = screen.getByRole("button", { name: "Delete: Example" });
  await act(async () => fireEvent.click(button, { detail: 2 }));

  expect(await stored(storage)).toHaveLength(1);
});

test("a bookmark added here and another one deleted elsewhere both count", async () => {
  const { storage } = await renderInApp(<LinksPanel />, {
    storedLocally: storedBookmarks(example),
  });
  await userEvent.click(newBookmark());
  await act(() => storage.local.remove(["bookmarks/example.com"]));
  await userEvent.type(addressField(), "mozilla.org{Enter}");

  expect(links().map(({ href }) => href)).toEqual([mozilla.address]);
  expect((await stored(storage)).map(({ address }) => address)).toEqual([
    mozilla.address,
  ]);
});

test.each(["_self", "_blank"] as const)(
  "a bookmark opens in %s when the shell says so",
  async (linkTarget) => {
    await renderInApp(<LinksPanel />, {
      storedLocally: storedBookmarks(example),
      shell: { linkTarget },
    });

    const { target, rel } = screen.getByRole<HTMLAnchorElement>("link");
    expect(target).toBe(linkTarget);
    expect(rel).toBe("noopener noreferrer");
  },
);
