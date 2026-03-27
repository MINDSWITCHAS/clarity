import { useI18n } from "@/i18n/use-i18n";
import type { Locale } from "@/i18n/translations";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ChevronDown } from "lucide-react";

const LANGUAGES: { code: Locale; flag: string; label: string }[] = [
  { code: "da", flag: "🇩🇰", label: "Danish" },
  { code: "en", flag: "🇬🇧", label: "English" },
];

export function LanguageDropdown() {
  const { locale, setLocale } = useI18n();
  const current = LANGUAGES.find((l) => l.code === locale) ?? LANGUAGES[0];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="flex items-center gap-1.5 rounded-lg border border-border/50 px-2.5 sm:px-3 py-1.5 min-h-[44px] sm:min-h-0 text-xs font-semibold text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
          <span className="text-sm leading-none">{current.flag}</span>
          <span className="hidden sm:inline">{current.label}</span>
          <ChevronDown className="w-3 h-3 text-muted-foreground/60" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-[140px]">
        {LANGUAGES.map((lang) => (
          <DropdownMenuItem
            key={lang.code}
            onClick={() => setLocale(lang.code)}
            className={locale === lang.code ? "bg-accent" : ""}
          >
            <span className="text-sm leading-none mr-2">{lang.flag}</span>
            <span className="text-sm">{lang.label}</span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
