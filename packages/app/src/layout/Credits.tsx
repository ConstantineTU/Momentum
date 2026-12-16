import { useTranslation } from "react-i18next";
import { useShell } from "../platform/PlatformProvider.tsx";

export function Credits() {
  const [translate] = useTranslation();
  const { linkTarget } = useShell();

  return (
    <p className="flex scrim flex-wrap justify-center gap-x-4 rounded-xl px-4 py-2 text-center text-xs text-muted-foreground">
      <a
        className="rounded-sm hover:text-foreground"
        href="https://github.com/ConstantineTU/Momentum"
        target={linkTarget}
        rel="noreferrer"
      >
        {translate("credits.source")}
      </a>
      <a
        className="rounded-sm hover:text-foreground"
        href="https://rs.school"
        target={linkTarget}
        rel="noreferrer"
      >
        {translate("credits.origin")}
      </a>
    </p>
  );
}
