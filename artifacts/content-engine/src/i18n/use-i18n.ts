import { useContext } from "react";
import { I18nContext, type I18nContextValue } from "./context";
import { translations, type Locale, type T } from "./translations";

const FALLBACK: I18nContextValue = {
  locale: "da",
  t: translations.da as unknown as T,
  setLocale: () => {},
};

export function useI18n(forceLocale?: Locale): I18nContextValue {
  const ctx = useContext(I18nContext);
  const base = ctx ?? FALLBACK;
  if (forceLocale && forceLocale !== base.locale) {
    return { ...base, locale: forceLocale, t: translations[forceLocale] as unknown as T };
  }
  return base;
}
