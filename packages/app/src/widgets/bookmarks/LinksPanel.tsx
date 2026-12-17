import { bookmarks, byAge } from "@momentum/core";
import { useItems } from "../../platform/PlatformProvider.tsx";
import { BookmarkTile } from "./BookmarkTile.tsx";
import { NewBookmark } from "./NewBookmark.tsx";

export function LinksPanel() {
  const items = useItems(bookmarks);

  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(9rem,1fr))]">
      {byAge(items).map((bookmark) => (
        <BookmarkTile key={bookmark.id} bookmark={bookmark} />
      ))}
      <li>
        <NewBookmark />
      </li>
    </ul>
  );
}
