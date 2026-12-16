import { describe, expect, test } from "vitest";
import {
  findCyrillic,
  findStyleViolations,
  holdsCyrillicData,
} from "./check-ui.mjs";

const withClass = (className: string) =>
  `export const Probe = () => <i className="flex ${className}" />;`;

describe("styles of a primitive", () => {
  test.each([
    { className: "bg-[#fc5c12]", reason: "color" },
    { className: "hover:text-[#FFF]/80", reason: "color" },
    { className: "bg-[rgb(0_0_0/50%)]", reason: "color" },
    { className: "border-[oklch(0.7_0.1_80)]", reason: "color" },
    { className: "rounded-[8px]", reason: "radius" },
    { className: "sm:rounded-t-[0.5rem]", reason: "radius" },
    { className: "shadow-[0_1px_2px_black]", reason: "shadow" },
    { className: "p-[7px]", reason: "spacing" },
    { className: "-mt-[3px]", reason: "spacing" },
    { className: "sm:gap-x-[13px]", reason: "spacing" },
    { className: "after:bottom-[-5px]", reason: "spacing" },
    { className: "data-open:animate-in", reason: "data-[state=open]" },
    { className: "data-closed:fade-out-0", reason: "data-[state=closed]" },
    {
      className: "group-data-checked/switch:bg-primary",
      reason: "data-[state=checked]",
    },
    { className: "data-selected:bg-accent", reason: "data-[selected=true]" },
    {
      className: "data-vertical:h-full",
      reason: "data-[orientation=vertical]",
    },
    { className: "transition-all", reason: "transition-colors" },
    { className: "sm:transition-all", reason: "transition-colors" },
    { className: "size-3!", reason: "!" },
    { className: "hover:!p-0", reason: "!" },
    { className: "max-h-[300px]", reason: "comment" },
    { className: "w-[calc(100%-1px)]", reason: "comment" },
  ])("$className is a violation", ({ className, reason }) => {
    const violations = findStyleViolations(withClass(className));

    // The class itself may contain the word that the advice has to say.
    expect(
      violations.map(({ line, message }) => ({
        line,
        name: message.slice(0, className.length),
        advice: message.slice(className.length),
      })),
    ).toEqual([
      { line: 1, name: className, advice: expect.stringContaining(reason) },
    ]);
  });

  test("a raw color outside of a class is a violation too", () => {
    const violations = findStyleViolations('const icon = { fill: "#fff" };');

    expect(violations).toEqual([
      { line: 1, message: expect.stringContaining("#fff") },
    ]);
  });

  test("every class of a string is checked, and the line is reported", () => {
    const source = [
      "cn(",
      '  "p-[7px] rounded-[8px]",',
      "  `gap-[1px]`,",
      "  `m-[1px] ${size} m-[2px] ${side} m-[3px]`,",
      ")",
    ];

    const lines = findStyleViolations(source.join("\n")).map(
      ({ line }: { line: number }) => line,
    );

    expect(lines).toEqual([2, 2, 3, 4, 4, 4]);
  });

  test("tokens, scale steps and Radix states are clean", () => {
    const source = `
      const closed = !open && items.length > 0;
      cva("rounded-full bg-primary/85 p-2.5 -mt-px gap-x-1.5 shadow-none", {
        open: "data-[state=open]:animate-in data-disabled:opacity-50",
        parts: "[&_svg:not([class*='size-'])]:size-4 has-[>svg]:px-3",
        group: "group-data-[side=left]/sheet:left-0 group-hover/item:flex",
        radix: "w-(--radix-popover-trigger-width) sm:max-h-11/12",
        motion: "transition-[color,translate] transition-colors",
      });
    `;

    expect(findStyleViolations(source)).toEqual([]);
  });
});

describe("a reason in a comment", () => {
  const violationsOf = (...lines: string[]) =>
    findStyleViolations(lines.join("\n"));

  test.each(["max-h-[300px]", "size-3!"])("allows %s", (className) => {
    expect(
      violationsOf(
        `// ${className}: the reason, which may take`,
        "// more than one line",
        `"flex ${className}"`,
      ),
    ).toEqual([]);
    expect(
      violationsOf(`"flex ${className}", // ${className}: the reason`),
    ).toEqual([]);
  });

  test("has to name the class and stand right above it", () => {
    expect(
      violationsOf("// some other remark", '"max-h-[300px]"'),
    ).toHaveLength(1);
    expect(
      violationsOf("// max-h-[300px]: far away", "", '"max-h-[300px]"'),
    ).toHaveLength(1);
  });

  test.each([
    "bg-[#fff]",
    "rounded-[8px]",
    "shadow-[0_0_4px_black]",
    "p-[7px]",
    "data-open:flex",
  ])("does not excuse %s", (className) => {
    expect(
      violationsOf(`// ${className}: the reason`, `"${className}"`),
    ).toHaveLength(1);
  });
});

describe("Cyrillic", () => {
  // Spelled as escapes, so that this file holds no Cyrillic itself.
  const russian = "\u0417\u0430\u043a\u0440\u044b\u0442\u044c";

  test("in a string or a comment is a violation", () => {
    const source = `const label = "Close";\nconst name = "${russian}";\n// ${russian}`;

    expect(findCyrillic(source)).toEqual([
      { line: 2, message: expect.stringContaining("Cyrillic") },
      { line: 3, message: expect.stringContaining("Cyrillic") },
    ]);
    expect(findCyrillic('const name = "Caf\u00e9";')).toEqual([]);
  });

  test.each([
    "packages/app/src/i18n/ru.json",
    "packages/core/src/quotes/ru.json",
    "packages/core/src/weather/default-place.json",
    "apps/extension/public/_locales/ru/messages.json",
    "packages/app/src/assets/tracks/tracks.json",
    "packages/core/src/weather/geocoding.test.ts",
    "e2e/web/demo.spec.ts",
    "e2e/fixtures/feed/feed.json",
    "packages/feed-pipeline/fixtures/commons.json",
    "docs/plans/plan.md",
  ])("belongs in %s", (path) => {
    expect(holdsCyrillicData(path)).toBe(true);
  });

  test.each([
    "packages/app/src/App.tsx",
    "packages/app/src/i18n/i18n.ts",
    "packages/core/src/quotes/quotes.ts",
    "packages/ui/src/primitives/ui/button.tsx",
    "apps/extension/wxt.config.ts",
    "e2e/support/axe.ts",
    "README.md",
  ])("does not belong in %s", (path) => {
    expect(holdsCyrillicData(path)).toBe(false);
  });
});
