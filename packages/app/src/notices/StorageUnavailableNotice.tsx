import { useTranslation } from "react-i18next";
import { useFileState } from "../platform/PlatformProvider.tsx";

/** Says, where files are added, that the browser does not keep them. */
export function StorageUnavailableNotice({
  className,
}: {
  readonly className?: string;
}) {
  const [translate] = useTranslation();
  const state = useFileState();

  return (
    <p role="status" className={className}>
      {state === "temporary" && translate("notices.temporaryFiles")}
    </p>
  );
}
