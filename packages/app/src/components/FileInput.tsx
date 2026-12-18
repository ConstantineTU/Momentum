/**
 * Chooses files for the label around it. It lies over the whole label, so
 * that files can be dropped on the label as well.
 */
export function FileInput({
  accept,
  busy,
  onFiles,
}: {
  readonly accept: string;
  readonly busy: boolean;
  readonly onFiles: (files: readonly File[]) => void;
}) {
  return (
    <input
      type="file"
      multiple
      accept={accept}
      aria-busy={busy}
      className="absolute inset-0 cursor-pointer rounded-md text-transparent file:hidden"
      onChange={({ currentTarget }) => {
        onFiles([...currentTarget.files!]);
        // The same file can be chosen again.
        currentTarget.value = "";
      }}
    />
  );
}
