import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // One project per workspace package, plus one for the Node scripts.
    // Playwright specs live in e2e/, which none of these projects reaches.
    projects: [
      "packages/*",
      "apps/*",
      {
        test: {
          name: "scripts",
          include: ["scripts/**/*.test.ts"],
          environment: "node",
        },
      },
    ],
  },
});
