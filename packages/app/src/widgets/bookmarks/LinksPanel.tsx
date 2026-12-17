import { bookmarks, byAge } from "@momentum/core";
import { ignoreSecondClick } from "../../components/ignore-second-click.ts";
import { useItems } from "../../platform/PlatformProvider.tsx";
import { BookmarkTile } from "./BookmarkTile.tsx";
import { NewBookmark } from "./NewBookmark.tsx";

export function LinksPanel() {
  const items = useItems(bookmarks);

  return (
    <ul
      className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(9rem,1fr))]"
      onClickCapture={ignoreSecondClick}
    >
      {byAge(items).map((bookmark) => (
        <BookmarkTile key={bookmark.id} bookmark={bookmark} />
      ))}
      <li>
        <NewBookmark />
      </li>
    </ul>
  );
}
