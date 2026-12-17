import { SettingsIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { NoticeBar } from "../notices/NoticeBar.tsx";
import { Panel } from "../panels/PanelHost.tsx";
import { SettingsPanel } from "../panels/settings/SettingsPanel.tsx";
import { useShell } from "../platform/PlatformProvider.tsx";
import { LinksPanel } from "../widgets/bookmarks/LinksPanel.tsx";
import type { WidgetDefinition } from "../widgets/registry.ts";
import { Credits } from "./Credits.tsx";
import { WidgetArea } from "./WidgetArea.tsx";

/** The regions stand where they stood in the 2021 version. */
export function Layout({
  widgets,
}: {
  readonly widgets: readonly WidgetDefinition[];
}) {
  const [translate] = useTranslation();
  const { notice } = useShell();

  return (
    // Equal rows above and below keep the clock in the middle, whatever the
    // quote takes up. A phone has no room for that.
    <div className="flex min-h-dvh flex-col p-4 sm:grid sm:grid-rows-[1fr_auto_1fr] sm:p-6">
      <div>
        <NoticeBar notice={notice} className="not-empty:mb-6" />
        <header className="grid justify-items-center gap-4 sm:grid-cols-3 sm:items-start">
          <WidgetArea
            widgets={widgets}
            place="header-start"
            className="sm:justify-self-start"
          />
          <Panel title={translate("panels.links")} side="top">
            <LinksPanel />
          </Panel>
          <WidgetArea
            widgets={widgets}
            place="header-end"
            className="w-full sm:w-auto sm:justify-self-end"
          />
        </header>
      </div>
      <main className="flex flex-1 flex-col items-center justify-center gap-4 py-6">
        <h1 className="sr-only">Momentum</h1>
        <WidgetArea
          widgets={widgets}
          place="center"
          className="flex scrim max-w-full flex-col items-center gap-4 rounded-xl px-6 py-6 empty:hidden sm:px-10 sm:py-8"
        />
      </main>
      <footer className="flex flex-col justify-end gap-6">
        <WidgetArea widgets={widgets} place="footer" />
        <div className="flex items-center justify-between gap-4">
          <Panel
            title={translate("panels.settings")}
            side="left"
            icon={<SettingsIcon />}
          >
            <SettingsPanel widgets={widgets} />
          </Panel>
          <Credits />
          <WidgetArea widgets={widgets} place="footer-end" />
        </div>
      </footer>
    </div>
  );
}
