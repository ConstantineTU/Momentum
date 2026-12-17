import { Button } from "@momentum/ui";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { focusNextItem } from "./focus-next-item.ts";

/** Deletes an item of a list and keeps the keyboard in that list. */
export function DeleteButton({
  name,
  icon,
  className = "",
  onDelete,
}: {
  readonly name: string;
  readonly icon: ReactNode;
  readonly className?: string;
  readonly onDelete: () => void;
}) {
  const [translate] = useTranslation();

  return (
    <Button
      variant="ghost"
      size="icon"
      className={`text-muted-foreground hover:text-foreground ${className}`}
      aria-label={translate("delete", { name })}
      onClick={({ currentTarget }) => {
        focusNextItem(currentTarget);
        onDelete();
      }}
    >
      {icon}
    </Button>
  );
}
