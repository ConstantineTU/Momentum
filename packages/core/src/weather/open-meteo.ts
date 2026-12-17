/** The part of fetch that the core needs. The app passes it in. */
export type Fetch = (address: string) => Promise<{
  readonly ok: boolean;
  json(): Promise<unknown>;
}>;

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
