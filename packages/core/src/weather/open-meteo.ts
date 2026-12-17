import type { Fetch } from "../ports/fetch.ts";

/** Rejects when there is no network and when the service refuses. */
export async function askOpenMeteo(
  address: string,
  query: Readonly<Record<string, string>>,
  fetch: Fetch,
): Promise<unknown> {
  const answer = await fetch(`${address}?${new URLSearchParams(query)}`);
  if (!answer.ok) throw new Error(`${address} refused to answer.`);
  return answer.json();
}
