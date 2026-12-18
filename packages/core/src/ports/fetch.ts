/** The part of fetch that the core needs. The app passes it in. */
export type Fetch = (address: string) => Promise<{
  readonly ok: boolean;
  readonly status: number;
  json(): Promise<unknown>;
}>;
