import { defineProject } from "vitest/config";
import { WxtVitest } from "wxt/testing/vitest-plugin";

export default defineProject({
  // Replaces the browser API with an in-memory one.
  plugins: [WxtVitest({ root: import.meta.dirname })],
});
