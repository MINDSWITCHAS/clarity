import { useContext } from "react";
import { I18nContext, type I18nContextValue } from "./context";
import { translations } from "./translations";

const FALLBACK: I18nContextValue = {
  locale: "en",
  t: translations.en,
  setLocale: () => {},
};

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  return ctx ?? FALLBACK;
}
