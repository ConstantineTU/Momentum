import { createMemoryStorage } from "@momentum/core/testing";
import { act, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import english from "./i18n/en.json" with { type: "json" };
import { startApp } from "./start-app.tsx";

test("a storage that cannot be read still gives a working page", async () => {
  const reported = vi.fn();
  vi.stubGlobal("reportError", reported);
  const { sync, local } = createMemoryStorage();
  const failure = new Error("Storage is turned off");
  const container = document.body.appendChild(document.createElement("div"));

  await act(() =>
    startApp(container, {
      storage: {
        sync: { ...sync, read: () => Promise.reject(failure) },
        local,
      },
      shell: { linkTarget: "_self" },
    }),
  );

  screen.getByRole("button", { name: "Settings" });
  expect(screen.getByRole("status").textContent).toBe(
    english.notices.notLoaded,
  );
  expect(reported).toHaveBeenCalledWith(failure);
});

test("a page that the browser kept for Back starts anew", async () => {
  const reload = vi.spyOn(location, "reload").mockReturnValue();
  await act(() =>
    startApp(document.createElement("div"), {
      storage: createMemoryStorage(),
      shell: { linkTarget: "_self" },
    }),
  );
  const show = (persisted: boolean) =>
    window.dispatchEvent(Object.assign(new Event("pageshow"), { persisted }));

  show(false);
  expect(reload).not.toHaveBeenCalled();

  show(true);
  expect(reload).toHaveBeenCalledOnce();
});
