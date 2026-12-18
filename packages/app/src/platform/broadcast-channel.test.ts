// @vitest-environment node
import { expect, test, vi } from "vitest";
import { createTabChannel } from "./broadcast-channel.ts";

test("a message reaches the other tabs, if this version knows it", async () => {
  const [here, there] = [createTabChannel(), createTabChannel()];
  const received = { here: vi.fn(), there: vi.fn() };
  here.subscribe(received.here);
  const unsubscribe = there.subscribe(received.there);
  const strange = new BroadcastChannel("momentum");

  strange.postMessage({ changed: "the weather" });
  strange.postMessage("files");
  here.send({ changed: "files" });

  await vi.waitFor(() => expect(received.there).toHaveBeenCalled());
  expect(received.there.mock.calls).toEqual([[{ changed: "files" }]]);
  expect(received.here).not.toHaveBeenCalled();

  unsubscribe();
  strange.postMessage({ changed: "files" });
  await vi.waitFor(() => expect(received.here).toHaveBeenCalledOnce());
  expect(received.there).toHaveBeenCalledOnce();
  strange.close();
});
