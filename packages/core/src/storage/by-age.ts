/** The items of a collection with their IDs, the oldest first. */
export const byAge = <Data extends { readonly createdAt: number }>(
  items: ReadonlyMap<string, Data>,
): (Data & { readonly id: string })[] =>
  [...items]
    .map(([itemId, data]) => ({ ...data, id: itemId }))
    .sort((left, right) => left.createdAt - right.createdAt);
