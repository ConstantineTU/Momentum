// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";

type Color = { channels: [number, number, number]; alpha: number };

const tokens = readFileSync(new URL("./tokens.css", import.meta.url), "utf8");

// tokens.css writes every color as rgb(red green blue) or
// rgb(red green blue / alpha%).
function readToken(name: string): Color {
  const value = tokens.match(new RegExp(`--${name}: rgb\\(([^)]+)\\);`))?.[1];
  const [red, green, blue, alpha = 100] = (value?.match(/\d+/g) ?? []).map(
    Number,
  );
  if (red === undefined || green === undefined || blue === undefined) {
    throw new Error(`tokens.css has no rgb() color --${name}`);
  }
  return { channels: [red, green, blue], alpha: alpha / 100 };
}

const gray = (level: number): Color => ({
  channels: [level, level, level],
  alpha: 1,
});
const white = gray(255);
const black = gray(0);

/** The color on screen after the layers are painted over the backdrop. */
function paint(backdrop: Color, layers: Color[]): Color {
  return layers.reduce((below, layer) => {
    const mix = (index: 0 | 1 | 2) =>
      below.channels[index] * (1 - layer.alpha) +
      layer.channels[index] * layer.alpha;
    return { channels: [mix(0), mix(1), mix(2)], alpha: 1 };
  }, backdrop);
}

/** Relative luminance, as WCAG 2.2 defines it. */
function luminance({ channels }: Color): number {
  const [red, green, blue] = channels.map((channel) => {
    const share = channel / 255;
    return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
  }) as Color["channels"];
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

/** Contrast ratio, as WCAG 2.2 defines it. */
function contrast(first: Color, second: Color): number {
  const lights = [luminance(first), luminance(second)];
  return (Math.max(...lights) + 0.05) / (Math.min(...lights) + 0.05);
}

// Published reference values, so that a wrong formula cannot pass the tokens.
test("the contrast formula matches known ratios", () => {
  expect(contrast(white, black)).toBeCloseTo(21, 2);
  expect(contrast(gray(0x76), white)).toBeCloseTo(4.54, 2);
  expect(contrast(gray(0x77), white)).toBeCloseTo(4.48, 2);
});

// Surfaces go from the bottom up: the last one is right under the text.
describe.each([
  { text: "foreground", surfaces: ["background"] },
  { text: "foreground", surfaces: ["scrim"] },
  { text: "muted-foreground", surfaces: ["scrim"] },
  { text: "destructive", surfaces: ["scrim"] },
  { text: "foreground", surfaces: ["scrim", "accent"] },
  { text: "muted-foreground", surfaces: ["scrim", "muted"] },
  { text: "foreground", surfaces: ["popover"] },
  { text: "muted-foreground", surfaces: ["popover"] },
  { text: "destructive", surfaces: ["popover"] },
  { text: "foreground", surfaces: ["popover", "accent"] },
  { text: "muted-foreground", surfaces: ["popover", "accent"] },
  { text: "muted-foreground", surfaces: ["popover", "muted"] },
  { text: "primary-foreground", surfaces: ["primary"] },
])("$text on $surfaces", ({ text, surfaces }) => {
  test.each([
    { photo: "white", backdrop: white },
    { photo: "black", backdrop: black },
  ])("reads at 4.5:1 or more over a $photo photo", ({ backdrop }) => {
    const surface = paint(backdrop, surfaces.map(readToken));

    expect(contrast(readToken(text), surface)).toBeGreaterThanOrEqual(4.5);
  });
});

// The ring is drawn between two dark lines, so its contrast with them does not
// depend on what is behind it. WCAG asks for 3:1 in focus indicators.
test("the focus ring stands out from its halo", () => {
  const contrastRatio = contrast(readToken("ring"), readToken("ring-halo"));

  expect(contrastRatio).toBeGreaterThanOrEqual(3);
});
