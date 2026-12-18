import { z } from "../zod.ts";

/**
 * What the tabs of the app tell each other: the files have changed, or the
 * music has started here, so that it stops everywhere else.
 */
export const tabMessageSchema = z.union([
  z.object({ changed: z.literal("files") }),
  z.object({ started: z.literal("music") }),
]);
export type TabMessage = z.infer<typeof tabMessageSchema>;

/** Reaches the other open tabs, but not the one that sends. */
export interface TabChannel {
  send(message: TabMessage): void;
  /** Returns a function that ends the subscription. */
  subscribe(listener: (message: TabMessage) => void): () => void;
}
