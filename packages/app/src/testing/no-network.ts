import { beforeEach, vi } from "vitest";

// A test that needs an answer from the network brings it along.
beforeEach(() => {
  vi.stubGlobal("fetch", () =>
    Promise.reject(new TypeError("There is no network in unit tests.")),
  );
});
