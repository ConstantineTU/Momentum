import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "wxt";

// WXT loads this file without transforming TypeScript in dependencies, so it
// must not import the workspace packages.
export default defineConfig({
  srcDir: "src",
  // WXT would build Firefox as Manifest V2 by default.
  manifestVersion: 3,
  // Imports stay explicit, as in the packages.
  imports: false,
  manifest: {
    name: "Momentum",
    permissions: ["storage"],
  },
  vite: () => ({
    plugins: [react(), tailwindcss()],
  }),
});
