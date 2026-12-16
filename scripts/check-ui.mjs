// Guards two rules that nothing else notices: the UI kit takes its looks from
// design tokens only, and Cyrillic stays in data files.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import typescript from "typescript";

const primitiveFile = /^packages\/ui\/src\/primitives\/(?!.*\.test\.).+\.tsx?$/;
const textFile = /\.(?:tsx?|m?js|css|html|json|ya?ml|md)$/;

// Translations, quotes, place names, store texts, photo and track metadata,
// test data.
// Documents are not code.
const cyrillicDataFiles = [
  /^packages\/app\/src\/i18n\/[^/]+\.json$/,
  /^packages\/core\/src\/(?:quotes|weather)\/[^/]+\.json$/,
  /\/_locales\/.+\.json$/,
  /^packages\/app\/src\/assets\/.+\.json$/,
  /\.(?:test|spec)\.tsx?$/,
  /(?:^|\/)fixtures\//,
  /^docs\//,
];

// The shadcn CLI writes `data-open:` and the like for a stylesheet of its own.
// Without it they look for attributes that Radix and cmdk do not set that way.
const stateSelectors = {
  open: "data-[state=open]",
  closed: "data-[state=closed]",
  checked: "data-[state=checked]",
  unchecked: "data-[state=unchecked]",
  active: "data-[state=active]",
  selected: "data-[selected=true]",
  horizontal: "data-[orientation=horizontal]",
  vertical: "data-[orientation=vertical]",
};

// In these patterns "(?:^|:)" is the place after the variants of a class, as in
// "sm:hover:p-[7px]".
const forbiddenStyles = [
  {
    pattern:
      /#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})(?![\da-z-])|\b(?:rgb|hsl|hwb|lab|lch|oklab|oklch)a?\(/i,
    advice: "raw color, use a token",
  },
  {
    pattern: /(?:^|:)rounded(?:-[a-z]+)*-\[/,
    advice: "arbitrary radius, use rounded-sm to rounded-xl or rounded-full",
  },
  {
    pattern: /(?:^|:)(?:inset-|drop-|text-)?shadow-\[/,
    advice: "arbitrary shadow, use the panel class",
  },
  {
    pattern:
      /(?:^|:)-?(?:(?:scroll-)?[pm](?:[xytrblse]|b[se])?|gap(?:-[xy])?|space-[xy]|inset(?:-[xyse]|-b[se])?|top|right|bottom|left|start|end)-\[/,
    advice: "arbitrary spacing, use a step of the scale",
  },
  {
    pattern: /(?:^|:)transition-all$/,
    advice: "animates layout too, use transition-colors or name the properties",
  },
  ...Object.entries(stateSelectors).map(([state, selector]) => ({
    pattern: new RegExp(`(?:^|[:-])data-${state}(?:/[\\w-]+)?:`),
    advice: `does not follow the state, write ${selector}:`,
  })),
];

// Allowed when a comment on the line or right above it names the class.
const stylesWithReason = [
  {
    pattern: /(?:^|:)!|!$/,
    advice: "add a comment that names the class and says why it needs the !",
  },
  {
    pattern: /(?<!(?:^|:)transition-\[[^\]]*)\](?:\/[^:]+)?$/,
    advice: "add a comment that names the class and explains the value",
  },
];

/** Every word of every string literal, with the line it is on. */
function stringWords(source) {
  const file = typescript.createSourceFile(
    "source.tsx",
    source,
    typescript.ScriptTarget.Latest,
    true,
  );
  const words = [];
  const visit = (node) => {
    if (
      typescript.isStringLiteral(node) ||
      typescript.isTemplateLiteralToken(node)
    ) {
      // Blanked quotes keep the offsets of the words true.
      const text = node
        .getText(file)
        .replace(/^["'`}]|["'`]$|\$\{$/g, (quote) => " ".repeat(quote.length));
      for (const { 0: word, index } of text.matchAll(/\S+/g)) {
        const offset = node.getStart(file) + index;
        const { line } = file.getLineAndCharacterOfPosition(offset);
        words.push({ word, line: line + 1 });
      }
    }
    typescript.forEachChild(node, visit);
  };
  visit(file);
  return words;
}

/** Whether a comment at the end of the line or right above it names the class. */
function hasReason(lines, line, className) {
  const isComment = (text) => /^\s*(?:\/\/|\/?\*|\{\/\*)/.test(text);
  const above = lines.slice(0, line - 1);
  const commentStart = above.findLastIndex((text) => !isComment(text)) + 1;
  const trailing = lines[line - 1].split(/\/\/|\/\*/).slice(1);
  const withoutVariants = className.split(":").at(-1);
  return [...above.slice(commentStart), ...trailing].some((comment) =>
    comment.includes(withoutVariants),
  );
}

export function findStyleViolations(source) {
  const lines = source.split("\n");
  return stringWords(source).flatMap(({ word, line }) => {
    const rule =
      forbiddenStyles.find(({ pattern }) => pattern.test(word)) ??
      stylesWithReason.find(
        ({ pattern }) => pattern.test(word) && !hasReason(lines, line, word),
      );
    return rule ? [{ line, message: `${word}: ${rule.advice}` }] : [];
  });
}

export function findCyrillic(source) {
  return source.split("\n").flatMap((text, index) => {
    const word = text.match(/\p{Script=Cyrillic}+/u)?.[0];
    return word
      ? [
          {
            line: index + 1,
            message: `${word}: Cyrillic outside of data files`,
          },
        ]
      : [];
  });
}

export function holdsCyrillicData(path) {
  return cyrillicDataFiles.some((pattern) => pattern.test(path));
}

if (import.meta.main) {
  const root = fileURLToPath(new URL("..", import.meta.url));
  // Files that are not added yet count too; deleted ones are still listed.
  const files = execFileSync(
    "git",
    ["ls-files", "-z", "--cached", "--others", "--exclude-standard"],
    { cwd: root, encoding: "utf8" },
  )
    .split("\0")
    .filter((path) => textFile.test(path) && existsSync(join(root, path)));
  const primitives = files.filter((path) => primitiveFile.test(path));
  const code = files.filter((path) => !holdsCyrillicData(path));
  // A moved folder must not turn into a check of nothing.
  if (primitives.length === 0) throw new Error("No primitives found.");

  const check = (paths, findViolations) =>
    paths.flatMap((path) =>
      findViolations(readFileSync(join(root, path), "utf8")).map(
        ({ line, message }) => `${path}:${line} ${message}`,
      ),
    );
  const violations = [
    ...check(primitives, findStyleViolations),
    ...check(code, findCyrillic),
  ];

  if (violations.length > 0) {
    console.error(violations.join("\n"));
    process.exitCode = 1;
  } else {
    console.log(
      `Clean: ${primitives.length} primitives, ${code.length} files without Cyrillic.`,
    );
  }
}
