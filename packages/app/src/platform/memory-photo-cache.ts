import type { PhotoCache } from "@momentum/core";

/**
 * Keeps pictures until the tab closes, where the browser keeps no cache for
 * the page. Other tabs never see them.
 */
export function createMemoryPhotoCache(): PhotoCache {
  const pictures = new Map<
    string,
    { readonly picture: Blob; readonly storedAt: number }
  >();

  return {
    async put(address, picture) {
      pictures.set(address, { picture, storedAt: Date.now() });
      return false;
    },
    get: async (address) => pictures.get(address)?.picture ?? null,
    async removeExcept(addresses, storedBefore) {
      for (const [address, { storedAt }] of pictures) {
        if (!addresses.includes(address) && storedAt < storedBefore) {
          pictures.delete(address);
        }
      }
    },
  };
}
