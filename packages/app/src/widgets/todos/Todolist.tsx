import { ListChecksIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Panel } from "../../panels/PanelHost.tsx";

export function Todolist() {
  const [translate] = useTranslation();
  return (
    <Panel
      title={translate("panels.todolist")}
      side="right"
      icon={<ListChecksIcon />}
    />
  );
}
