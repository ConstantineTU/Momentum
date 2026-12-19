import { useTranslation } from "react-i18next";
import { ExternalLink } from "../components/ExternalLink.tsx";

export function Credits() {
  const [translate] = useTranslation();

  return (
    // 2021: "GitHub © 2021 RS School", in words: the logos of both belong to
    // others. The links keep their full names.
    <p className="flex scrim flex-wrap justify-center gap-x-4 rounded-xl px-4 py-2 text-center text-xs text-muted-foreground retro:items-center retro:gap-x-6 retro:text-base retro:text-foreground">
      <ExternalLink
        className="rounded-sm hover:text-foreground"
        href="https://github.com/ConstantineTU/Momentum"
      >
        <span className="retro:sr-only">{translate("credits.source")}</span>
        <span className="hidden retro:inline" aria-hidden="true">
          GitHub
        </span>
      </ExternalLink>
      <span className="hidden retro:inline" aria-hidden="true">
        © 2021
      </span>
      <ExternalLink
        className="rounded-sm hover:text-foreground"
        href="https://rs.school"
      >
        <span className="retro:sr-only">{translate("credits.origin")}</span>
        <span className="hidden font-bold retro:inline" aria-hidden="true">
          RS School
        </span>
      </ExternalLink>
    </p>
  );
}
