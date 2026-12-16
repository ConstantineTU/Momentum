import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "wxt";
import { contentSecurityPolicy } from "../../packages/app/src/platform/content-security-policy.ts";

// Gives the build for end-to-end tests a fixed extension ID. The private half of
// this key was never stored, so nobody can sign with it.
const testKey =
  "MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAx4KZGFVJ2MK0qEa9OpPW2Pjdne/92W/XM6pHuiXQJUYL9+1xqo+s+zQY1Hcud5lvqbFRsJqX0ZT6TMYf7g3VQKP34KiBnu/PU+2mNEOoVKCDnpxyOTLZiyu+pfPYl36izd8L66TUXG35ZwgaOQfF+YG0Ea41fDzqMpEzLl3aM1FF8BB8m4O/44vJDCarxEAeDOzz3egwu56Pvqm8U7jwqyR83uyabjbcrQmWKBcIaUsyreqUtdkG9ErqML56btweKbrQ9LG8hLONQGEmaarpECoR802n9jFG8bZogocYRS0xTKPUYJcp4JO+QRDg0IRN1ks+zC2tctz5z09186IL+wIDAQAB";

// WXT names the environment after the mode, and anything but "production" brings
// React's debug version. The tests have to run what users get.
if (process.env.NODE_ENV === "e2e") process.env.NODE_ENV = "production";

// WXT loads this file without a bundler, so it can import a plain TypeScript
// file, but not a workspace package.
export default defineConfig({
  srcDir: "src",
  // WXT would build Firefox as Manifest V2 by default.
  manifestVersion: 3,
  // Imports stay explicit, as in the packages.
  imports: false,
  manifest: ({ browser, command, mode }) => ({
    name: "__MSG_extensionName__",
    description: "__MSG_extensionDescription__",
    default_locale: "en",
    // Without unlimitedStorage the browser may delete the user's own photos and
    // music when the disk runs low.
    permissions: ["storage", "unlimitedStorage"],
    content_security_policy: {
      extension_pages:
        command === "serve"
          ? contentSecurityPolicy("http://localhost:*", "ws://localhost:*")
          : contentSecurityPolicy(),
    },
    ...(browser === "firefox" && {
      browser_specific_settings: {
        gecko: {
          id: "momentum@constantinetu.github.io",
          // The first version that asks for consent to the data below.
          strict_min_version: "140.0",
          data_collection_permissions: {
            // The city for the weather and the tags for photos.
            required: ["locationInfo", "searchTerms"],
          },
        },
      },
    }),
    ...(mode === "e2e" && { key: testKey }),
  }),
  vite: () => ({
    plugins: [react(), tailwindcss()],
  }),
});
