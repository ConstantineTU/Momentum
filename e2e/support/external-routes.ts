import type { BrowserContext } from "@playwright/test";

/**
 * The only place that answers for the outside world: tests must not depend on
 * the network. Whatever has no answer here fails, and the page reports it.
 */
export async function answerExternalRequests(
  context: BrowserContext,
): Promise<void> {
  await context.route(/^https:/, (route) => route.abort());
}
