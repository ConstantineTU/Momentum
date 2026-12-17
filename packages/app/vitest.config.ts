import { defineProject } from "vitest/config";

export default defineProject({
  test: {
    environment: "happy-dom",
    setupFiles: ["./src/testing/no-network.ts"],
  },
});
