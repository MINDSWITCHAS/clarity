import { createContext, useState, useCallback, type ReactNode } from "react";
import { type Locale, type T, translations } from "./translations";

export interface I18nContextValue {
  locale: Locale;
  t: T;
  setLocale: (locale: Locale) => void;
}

export const I18nContext = createContext<I18nContextValue | null>(null);

const LS_KEY = "ce-ui-lang";

function getInitialLocale(): Locale {
  try {
    const stored = localStorage.getItem(LS_KEY);
    if (stored === "en" || stored === "da") return stored;
  } catch {}
  return "en";
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(getInitialLocale);

  const setLocale = useCallback((l: Locale) => {
    setLocaleState(l);
    try { localStorage.setItem(LS_KEY, l); } catch {}
  }, []);

  return (
    <I18nContext.Provider value={{ locale, t: translations[locale] as T, setLocale }}>
      {children}
    </I18nContext.Provider>
  );
}
