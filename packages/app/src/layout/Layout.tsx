import { SettingsIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { ErrorBoundary } from "../components/ErrorBoundary.tsx";
import { NoticeBar } from "../notices/NoticeBar.tsx";
import { Panel } from "../panels/PanelHost.tsx";
import { SettingsPanel } from "../panels/settings/SettingsPanel.tsx";
import { useShell } from "../platform/PlatformProvider.tsx";
import { Background } from "../widgets/background/Background.tsx";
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
    <div className="flex min-h-dvh flex-col p-4 sm:grid sm:grid-cols-1 sm:grid-rows-[1fr_auto_1fr] sm:p-6">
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
      {/* The arrows of the background stand at the sides of a roomy page. */}
      <main className="flex flex-1 flex-col items-center justify-center gap-4 py-6 roomy:px-10">
        <h1 className="sr-only">Momentum</h1>
        <WidgetArea
          widgets={widgets}
          place="center"
          className="flex scrim max-w-full flex-col items-center gap-4 rounded-xl px-6 py-6 empty:hidden sm:px-10 sm:py-8"
        />
      </main>
      <footer className="flex flex-col justify-end gap-6">
        <WidgetArea widgets={widgets} place="footer" />
        {/* A wide page has one row here, which leaves the clock in the middle.
            Otherwise the photo gets a row of its own above the rest. */}
        <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-6 lg:grid-cols-[auto_minmax(0,1fr)_auto_minmax(0,1fr)_auto]">
          <Panel
            title={translate("panels.settings")}
            side="left"
            icon={<SettingsIcon />}
          >
            <SettingsPanel widgets={widgets} />
          </Panel>
          <div className="order-first col-span-full lg:order-none lg:col-span-1">
            <ErrorBoundary>
              <Background />
            </ErrorBoundary>
          </div>
          <div className="justify-self-center">
            <Credits />
          </div>
          <WidgetArea
            widgets={widgets}
            place="footer-end"
            className="lg:col-start-5"
          />
        </div>
      </footer>
    </div>
  );
}
