import eslint from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import prettier from "eslint-config-prettier/flat";
// The eslint-community fork: the original plugin does not support ESLint 10.
import jsxA11y from "eslint-plugin-jsx-a11y-x";
import reactHooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";

// The single module that imports zod: it turns on jitless mode, because the
// extension CSP blocks the code generation zod would use otherwise.
const zodModule = "packages/core/src/zod.ts";

const zodImport = {
  regex: "^zod(/|$)",
  message: `Import zod from ${zodModule}, which configures it for the extension CSP.`,
};

const reactImport = {
  regex: "^react(-dom)?(/|$)",
  message: "The core is plain TypeScript without React.",
};

const workspaceImport = {
  regex: "^@momentum/",
  message: "The core imports no other workspace package.",
};

const appImport = {
  regex: "^@momentum/app(/|$)",
  message: "The UI kit does not import the app package.",
};

// Shell package names follow their folders: apps/extension and apps/web.
const shellImport = {
  regex: "^@momentum/(extension|web)(/|$)",
  message:
    "The app package does not import the shells; a shell passes its specifics in.",
};

const appsFolderImport = {
  regex: "^(\\.\\./)+apps/",
  message: "Packages do not import from apps/.",
};

const restrictImports = (...patterns) => ["error", { patterns }];

const browserGlobals = [
  "window",
  "document",
  "localStorage",
  "browser",
  "chrome",
].map((name) => ({
  name,
  message:
    "The core runs in Node without the DOM or browser APIs; a shell passes platform access in through a port.",
}));

// id-length checks bindings but not property keys, which data formats fix
// (ids, locale codes). It then also skips shorthand destructuring such as
// `const { t } = ...`, which still creates a short binding.
const shortDestructuredName = {
  selector:
    "ObjectPattern > Property[shorthand=true][value.type='Identifier'][key.name=/^(?![_xy]$)..?$/]",
  message:
    "Destructured names need at least three characters: rename the binding, as in `{ id: todoId }`.",
};

const dangerousHtml = {
  selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']",
  message: "Render text and elements instead of raw HTML.",
};

export default defineConfig(
  globalIgnores([
    "**/dist/",
    "**/.output/",
    "**/.wxt/",
    "**/coverage/",
    "**/playwright-report/",
    "**/test-results/",
  ]),
  eslint.configs.recommended,
  tseslint.configs.recommended,
  reactHooks.configs.flat.recommended,
  jsxA11y.configs.recommended,
  {
    rules: {
      "id-length": [
        "error",
        { min: 3, exceptions: ["_", "x", "y"], properties: "never" },
      ],
      "no-restricted-syntax": ["error", shortDestructuredName, dangerousHtml],
      "no-restricted-imports": restrictImports(zodImport),
    },
  },
  // Layer guards. A later block replaces an earlier block's options for the
  // same rule, so every scoped block restates the zod restriction.
  {
    files: ["packages/core/**"],
    rules: {
      "no-restricted-imports": restrictImports(
        zodImport,
        reactImport,
        workspaceImport,
        appsFolderImport,
      ),
      "no-restricted-globals": ["error", ...browserGlobals],
    },
  },
  {
    files: [zodModule],
    rules: {
      "no-restricted-imports": restrictImports(
        reactImport,
        workspaceImport,
        appsFolderImport,
      ),
    },
  },
  {
    files: ["packages/ui/**"],
    rules: {
      "no-restricted-imports": restrictImports(zodImport, appImport),
    },
  },
  {
    files: ["packages/app/**"],
    rules: {
      "no-restricted-imports": restrictImports(
        zodImport,
        shellImport,
        appsFolderImport,
      ),
    },
  },
  // Plain JavaScript for Node, where no type check knows the globals.
  {
    files: ["scripts/**"],
    languageOptions: {
      globals: { URL: "readonly", console: "readonly", process: "readonly" },
    },
  },
  prettier,
);
