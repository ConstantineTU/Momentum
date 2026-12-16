import { createMemoryStorage } from "@momentum/core/testing";
import { act, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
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
      shell: { linkTarget: "_self", bottomInset: "0px" },
    }),
  );

  screen.getByRole("button", { name: "Settings" });
  expect(reported).toHaveBeenCalledWith(failure);
});
