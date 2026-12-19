import { Tabs, TabsContent, TabsList, TabsTrigger } from "@momentum/ui";
import { useTranslation } from "react-i18next";
import type { WidgetDefinition } from "../../widgets/registry.ts";
import { ImagesSection } from "./ImagesSection.tsx";
import { LanguageSection } from "./LanguageSection.tsx";
import { LookSection } from "./LookSection.tsx";
import { WidgetsSection } from "./WidgetsSection.tsx";

export function SettingsPanel({
  widgets,
}: {
  readonly widgets: readonly WidgetDefinition[];
}) {
  const [translate] = useTranslation();

  return (
    <Tabs defaultValue="main" className="gap-6">
      <TabsList>
        <TabsTrigger value="main">{translate("settings.main")}</TabsTrigger>
        <TabsTrigger value="images">{translate("settings.images")}</TabsTrigger>
      </TabsList>
      <TabsContent value="main" className="flex flex-col gap-6">
        <LanguageSection />
        <LookSection />
        <WidgetsSection widgets={widgets} />
      </TabsContent>
      <TabsContent value="images" className="flex flex-col gap-6">
        <ImagesSection />
      </TabsContent>
    </Tabs>
  );
}
