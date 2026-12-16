import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import { contentSecurityPolicy } from "../../packages/app/src/platform/content-security-policy.ts";

/**
 * GitHub Pages sends no headers of ours, so the page carries its policy itself.
 * Only the built page does: hot reload needs what the policy forbids.
 */
const policyInPage = (): Plugin => ({
  name: "policy-in-page",
  apply: "build",
  transformIndexHtml: () => [
    {
      tag: "meta",
      attrs: {
        "http-equiv": "Content-Security-Policy",
        content: contentSecurityPolicy(),
      },
      injectTo: "head-prepend",
    },
  ],
});

export default defineConfig({
  // The address of the demo on GitHub Pages.
  base: "/Momentum/",
  plugins: [react(), tailwindcss(), policyInPage()],
});
