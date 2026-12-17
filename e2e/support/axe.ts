import { AxeBuilder } from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";

/** Fails with the rule and the place of every accessibility problem. */
export async function expectAccessible(page: Page): Promise<void> {
  // Text that is still fading in would fail the contrast rule.
  await page.emulateMedia({ reducedMotion: "reduce" });
  const { violations } = await new AxeBuilder({ page }).analyze();

  expect(
    violations.map(
      ({ id: rule, nodes }) =>
        `${rule}: ${nodes.map((node) => node.target.join(" ")).join(", ")}`,
    ),
  ).toEqual([]);
}
