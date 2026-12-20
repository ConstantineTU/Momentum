/**
 * Pictures downloaded ahead, under the address of the copy, so that the next
 * tab shows one without the network.
 */
export interface PhotoCache {
  /**
   * Stores the picture, or rejects. Resolves to whether other tabs find it
   * too: where the browser keeps no cache for the page, it stays in this tab.
   */
  put(address: string, picture: Blob): Promise<boolean>;
  get(address: string): Promise<Blob | null>;
  /**
   * Removes the pictures stored before the time, in milliseconds since 1970,
   * except those under the addresses.
   */
  removeExcept(
    addresses: readonly string[],
    storedBefore: number,
  ): Promise<void>;
}
