import { useContext } from "react";
import { I18nContext, type I18nContextValue } from "./context";
import { translations, type Locale } from "./translations";

const FALLBACK: I18nContextValue = {
  locale: "en",
  t: translations.en,
  setLocale: () => {},
};

export function useI18n(forceLocale?: Locale): I18nContextValue {
  const ctx = useContext(I18nContext);
  const base = ctx ?? FALLBACK;
  if (forceLocale && forceLocale !== base.locale) {
    return { ...base, locale: forceLocale, t: translations[forceLocale] };
  }
  return base;
}
