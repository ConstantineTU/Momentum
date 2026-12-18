import { useLocalData, useLocalValue, useTranslation } from "@momentum/app";
import { demoNoteClosed } from "@momentum/core";
import { Button } from "@momentum/ui";
import { XIcon } from "lucide-react";

/** Says that the demo keeps everything in this browser, until it is closed. */
export function DemoNote() {
  const [translate] = useTranslation();
  const localData = useLocalData();
  const closed = useLocalValue(demoNoteClosed);
  if (closed) return null;

  return (
    <p className="mx-auto flex scrim w-fit max-w-2xl items-center gap-2 rounded-xl py-1 ps-4 pe-1 text-sm">
      {translate("demo.note")}
      <Button
        variant="ghost"
        size="icon"
        className="shrink-0"
        aria-label={translate("demo.close")}
        onClick={() => void localData.save(demoNoteClosed, true)}
      >
        <XIcon />
      </Button>
    </p>
  );
}
