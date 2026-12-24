import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  EN,
  getBundle,
  LANGUAGES,
  loadBundle,
  type LangCode,
  type TranslationBundle,
} from './translations';

interface I18nContextValue {
  lang: LangCode;
  setLang: (code: LangCode) => void;
  t: TranslationBundle;
  isRtl: boolean;
}

const STORAGE_KEY = 'pips_lang';

const I18nContext = createContext<I18nContextValue>({
  lang: 'en',
  setLang: () => {},
  t: EN,
  isRtl: false,
});

export const I18nProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<LangCode>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY) as LangCode | null;
      if (saved && LANGUAGES.some((l) => l.code === saved)) {
        return saved;
      }
      const nav = (navigator.language || 'en').toLowerCase();
      const match = LANGUAGES.find((l) => nav === l.code || nav.startsWith(l.code + '-'));
      if (match) return match.code;
    } catch {
      // ignore storage errors
    }
    return 'en';
  });

  const [bundle, setBundle] = useState<TranslationBundle>(() => getBundle(lang));

  useEffect(() => {
    let cancelled = false;
    const info = LANGUAGES.find((l) => l.code === lang);
    document.documentElement.lang = lang;
    document.documentElement.dir = info?.rtl ? 'rtl' : 'ltr';

    loadBundle(lang).then((loaded) => {
      if (!cancelled) {
        setBundle(loaded);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [lang]);

  const setLang = useCallback((code: LangCode) => {
    setLangState(code);
    try {
      localStorage.setItem(STORAGE_KEY, code);
    } catch {
      // ignore
    }
    loadBundle(code).then((loaded) => {
      setBundle(loaded);
    });
  }, []);

  const isRtl = Boolean(LANGUAGES.find((l) => l.code === lang)?.rtl);

  const value = useMemo<I18nContextValue>(
    () => ({
      lang,
      setLang,
      t: bundle,
      isRtl,
    }),
    [lang, setLang, bundle, isRtl],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}
