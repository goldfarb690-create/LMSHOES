import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

export type AppTheme = 'light' | 'dark';
export type AppLang = 'bn' | 'en';

interface PreferencesContextValue {
  theme: AppTheme;
  lang: AppLang;
  setTheme: (theme: AppTheme) => void;
  toggleTheme: () => void;
  setLang: (lang: AppLang) => void;
  toggleLang: () => void;
  tr: (bn: string, en: string) => string;
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

const THEME_STORAGE_KEY = 'lmshoes_theme';
const LANG_STORAGE_KEY = 'lmshoes_lang';

function readInitialTheme(): AppTheme {
  if (typeof window === 'undefined') return 'light';
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // ignore storage errors
  }
  return 'light';
}

function readInitialLang(): AppLang {
  if (typeof window === 'undefined') return 'bn';
  try {
    const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'bn' || saved === 'en') return saved;
  } catch {
    // ignore storage errors
  }
  return 'bn';
}

export function PreferencesProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<AppTheme>(readInitialTheme);
  const [lang, setLangState] = useState<AppLang>(readInitialLang);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    root.style.colorScheme = theme;
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // ignore storage errors
    }
  }, [lang]);

  const setTheme = useCallback((next: AppTheme) => {
    setThemeState(next);
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  const setLang = useCallback((next: AppLang) => {
    setLangState(next);
  }, []);

  const toggleLang = useCallback(() => {
    setLangState((prev) => (prev === 'bn' ? 'en' : 'bn'));
  }, []);

  const tr = useCallback(
    (bn: string, en: string) => (lang === 'bn' ? bn : en),
    [lang]
  );

  return (
    <PreferencesContext.Provider
      value={{
        theme,
        lang,
        setTheme,
        toggleTheme,
        setLang,
        toggleLang,
        tr,
      }}
    >
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences(): PreferencesContextValue {
  const ctx = useContext(PreferencesContext);
  if (!ctx) {
    throw new Error('usePreferences must be used inside PreferencesProvider');
  }
  return ctx;
}
