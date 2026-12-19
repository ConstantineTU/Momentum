import {
  Button,
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@momentum/ui";
import {
  type ComponentProps,
  createContext,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
  useContext,
  useId,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import { ErrorBoundary } from "../components/ErrorBoundary.tsx";
import { retroIconButton } from "../components/retro.ts";
import { NoticeBar } from "../notices/NoticeBar.tsx";

type OpenPanel = string | null;

const PanelContext = createContext<
  readonly [OpenPanel, Dispatch<SetStateAction<OpenPanel>>]
>([null, () => {}]);

/** Keeps at most one of the panels inside it open. */
export function PanelHost({ children }: { readonly children: ReactNode }) {
  return (
    <PanelContext value={useState<OpenPanel>(null)}>{children}</PanelContext>
  );
}

export function Panel({
  title,
  side,
  icon,
  triggerClassName = "",
  children,
}: {
  readonly title: string;
  readonly side: ComponentProps<typeof SheetContent>["side"];
  /** Replaces the title on the button, which keeps it as its name. */
  readonly icon?: ReactNode;
  readonly triggerClassName?: string;
  readonly children?: ReactNode;
}) {
  const panelId = useId();
  const [openPanel, setOpenPanel] = useContext(PanelContext);
  const [translate] = useTranslation();

  return (
    <Sheet
      open={openPanel === panelId}
      onOpenChange={(open) => setOpenPanel(open ? panelId : null)}
    >
      <SheetTrigger asChild>
        <Button
          variant="scrim"
          size={icon ? "icon" : "default"}
          aria-label={title}
          // Above the dimmed page and below the open panel, so that one click
          // goes from panel to panel.
          className={`pointer-events-auto relative z-45 ${icon ? retroIconButton : ""} ${triggerClassName}`}
        >
          {icon ?? title}
        </Button>
      </SheetTrigger>
      <SheetContent
        side={side}
        closeLabel={translate("panels.close")}
        aria-describedby={undefined}
      >
        <SheetTitle>{title}</SheetTitle>
        {/* The panel covers the page and its notices. An empty bar takes no gap. */}
        <NoticeBar className="empty:-mb-6" />
        <ErrorBoundary>{children}</ErrorBoundary>
      </SheetContent>
    </Sheet>
  );
}
