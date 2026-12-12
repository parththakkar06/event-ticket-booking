/** `item` as the last refresh found it, or as it was if it's no longer on this page. */
export function latest<Item extends { id: string }>(item: Item, page?: { items: Item[] }): Item {
  return page?.items.find(({ id }) => id === item.id) ?? item;
}
