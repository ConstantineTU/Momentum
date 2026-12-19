import { ListChecksIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { retroIcon } from "../../components/retro.ts";
import { Panel } from "../../panels/PanelHost.tsx";
import { TodoPanel } from "./TodoPanel.tsx";

export function Todolist() {
  const [translate] = useTranslation();
  return (
    <Panel
      title={translate("panels.todolist")}
      side="right"
      icon={<ListChecksIcon className={retroIcon} />}
    >
      <TodoPanel />
    </Panel>
  );
}
