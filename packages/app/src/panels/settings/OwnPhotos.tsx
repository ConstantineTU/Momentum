import type { StoredFile } from "@momentum/core";
import { ImagePlusIcon, Trash2Icon } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { DeleteButton } from "../../components/DeleteButton.tsx";
import { ignoreSecondClick } from "../../components/ignore-second-click.ts";
import { formatSize } from "../../i18n/format-size.ts";
import { useLocale } from "../../i18n/use-locale.ts";
import { StorageUnavailableNotice } from "../../notices/StorageUnavailableNotice.tsx";
import { useFiles } from "../../platform/PlatformProvider.tsx";
import { maxFileMegabytes } from "../../platform/own-files.ts";
import { useOwnFiles } from "../../platform/use-own-files.ts";
import {
  addOwnPhoto,
  type PhotoProblem,
} from "../../widgets/background/own-photos.ts";

export function OwnPhotos() {
  const [translate] = useTranslation();
  const photos = useOwnFiles("photo").data;

  return (
    <div className="flex flex-col gap-4">
      <AddPhotos />
      <StorageUnavailableNotice className="empty:-mb-4" />
      {photos?.length === 0 && (
        <p className="text-muted-foreground">{translate("ownPhotos.none")}</p>
      )}
      {photos && photos.length > 0 && <PhotoList photos={photos} />}
    </div>
  );
}

interface Refusal {
  readonly name: string;
  readonly problem: PhotoProblem;
}

function AddPhotos() {
  const [translate] = useTranslation();
  const store = useFiles();
  const [underWay, setUnderWay] = useState(0);
  const [refusals, setRefusals] = useState<readonly Refusal[]>([]);

  const add = async (files: readonly File[]) => {
    setUnderWay((count) => count + 1);
    if (underWay === 0) setRefusals([]);
    // One by one: an unpacked photo takes up to a hundred times its size.
    for (const file of files) {
      const problem = await addOwnPhoto(store, file);
      if (problem) {
        setRefusals((known) => [...known, { name: file.name, problem }]);
      }
    }
    setUnderWay((count) => count - 1);
  };

  return (
    <>
      <label className="relative flex flex-col items-center gap-1 rounded-md border border-dashed border-border p-4 text-center transition-colors hover:bg-accent">
        <ImagePlusIcon aria-hidden="true" className="size-6" />
        <span className="font-medium">
          {translate(underWay > 0 ? "ownPhotos.adding" : "ownPhotos.add")}
        </span>
        <span className="text-muted-foreground">
          {translate("ownPhotos.hint", { limit: maxFileMegabytes })}
        </span>
        {/* Lies over the whole label, so that files can be dropped on it. */}
        <input
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp,image/avif"
          aria-busy={underWay > 0}
          className="absolute inset-0 cursor-pointer rounded-md text-transparent file:hidden"
          onChange={({ currentTarget }) => {
            void add([...currentTarget.files!]);
            // The same file can be chosen again.
            currentTarget.value = "";
          }}
        />
      </label>
      {/* Stays when it is empty, for screen readers. Then it takes no gap. */}
      <div role="alert" className="empty:-mb-4">
        {refusals.length > 0 && (
          <ul className="flex flex-col gap-1 wrap-anywhere text-destructive">
            {refusals.map(({ name, problem }, index) => (
              <li key={index}>
                {translate(`ownPhotos.problems.${problem}`, {
                  name,
                  limit: maxFileMegabytes,
                })}
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}

function PhotoList({ photos }: { readonly photos: readonly StoredFile[] }) {
  const [translate] = useTranslation();
  const locale = useLocale();
  const store = useFiles();
  const total = photos.reduce((sum, photo) => sum + photo.size, 0);

  return (
    <div>
      <ul className="flex flex-col gap-2" onClickCapture={ignoreSecondClick}>
        {/* What has just been added is right under the field that added it. */}
        {photos.toReversed().map((photo) => (
          <li key={photo.id} className="flex items-center gap-3 rounded-sm">
            <img
              src={photo.preview}
              alt=""
              className="h-9 w-14 rounded-sm object-cover"
            />
            <span className="min-w-0 flex-1 truncate">{photo.name}</span>
            <span className="text-muted-foreground">
              {formatSize(photo.size, locale)}
            </span>
            <DeleteButton
              name={photo.name}
              icon={<Trash2Icon />}
              onDelete={() => void store.remove(photo.id)}
            />
          </li>
        ))}
      </ul>
      <p className="mt-2 text-muted-foreground">
        {translate("ownPhotos.total", { size: formatSize(total, locale) })}
      </p>
    </div>
  );
}
