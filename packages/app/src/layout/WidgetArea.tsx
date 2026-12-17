import { widgetVisibility } from "@momentum/core";
import { ErrorBoundary } from "../components/ErrorBoundary.tsx";
import { useSetting } from "../platform/PlatformProvider.tsx";
import type { WidgetDefinition, WidgetPlace } from "../widgets/registry.ts";

/** The visible widgets of one place. It keeps its spot even when empty. */
export function WidgetArea({
  widgets,
  place,
  className,
}: {
  readonly widgets: readonly WidgetDefinition[];
  readonly place: WidgetPlace;
  readonly className?: string;
}) {
  return (
    <div className={className}>
      {widgets
        .filter((widget) => widget.place === place)
        .map((widget) => (
          <WidgetSlot key={widget.id} widget={widget} />
        ))}
    </div>
  );
}

function WidgetSlot({ widget }: { readonly widget: WidgetDefinition }) {
  const visible = useSetting(widgetVisibility[widget.id]);
  return (
    visible && (
      <ErrorBoundary>
        <widget.component />
      </ErrorBoundary>
    )
  );
}
