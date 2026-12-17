import { useTranslation } from "react-i18next";
import { ExternalLink } from "../components/ExternalLink.tsx";

export function Credits() {
  const [translate] = useTranslation();

  return (
    <p className="flex scrim flex-wrap justify-center gap-x-4 rounded-xl px-4 py-2 text-center text-xs text-muted-foreground">
      <ExternalLink
        className="rounded-sm hover:text-foreground"
        href="https://github.com/ConstantineTU/Momentum"
      >
        {translate("credits.source")}
      </ExternalLink>
      <ExternalLink
        className="rounded-sm hover:text-foreground"
        href="https://rs.school"
      >
        {translate("credits.origin")}
      </ExternalLink>
    </p>
  );
}
