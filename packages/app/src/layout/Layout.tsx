import { SettingsIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { NoticeBar } from "../notices/NoticeBar.tsx";
import { Panel } from "../panels/PanelHost.tsx";
import { useShell } from "../platform/PlatformProvider.tsx";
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
  const { bottomInset } = useShell();

  return (
    <div
      className="flex min-h-dvh flex-col"
      style={{ paddingBottom: bottomInset }}
    >
      <div className="flex flex-1 flex-col p-4 sm:p-6">
        <NoticeBar className="not-empty:mb-6" />
        <header className="grid justify-items-center gap-4 sm:grid-cols-3 sm:items-start">
          <WidgetArea
            widgets={widgets}
            place="header-start"
            className="sm:justify-self-start"
          />
          <Panel title={translate("panels.links")} side="top" />
          <WidgetArea
            widgets={widgets}
            place="header-end"
            className="sm:justify-self-end"
          />
        </header>
        <main className="flex flex-1 flex-col items-center justify-center gap-4 py-6">
          <h1 className="sr-only">Momentum</h1>
          <WidgetArea
            widgets={widgets}
            place="center"
            className="flex flex-col items-center gap-4"
          />
        </main>
        <footer className="flex flex-col gap-6">
          <WidgetArea widgets={widgets} place="footer" />
          <div className="flex items-center justify-between gap-4">
            <Panel
              title={translate("panels.settings")}
              side="left"
              icon={<SettingsIcon />}
            />
            <Credits />
            <WidgetArea widgets={widgets} place="footer-end" />
          </div>
        </footer>
      </div>
    </div>
  );
}
