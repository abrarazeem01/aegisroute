import React, { createContext, useContext, useEffect, useState } from 'react';
import type { ThemeId } from '../types';

export interface ThemeMeta {
  id: ThemeId;
  name: string;
  tagline: string;
  swatch: string;
  surface: string;
}

export const THEMES: ThemeMeta[] = [
  { id: 'obsidian', name: 'Obsidian', tagline: 'Electric cyan & deep graphite', swatch: '#38bdf8', surface: '#06080d' },
  { id: 'arctic', name: 'Arctic', tagline: 'Frost white & cool silver', swatch: '#0284c7', surface: '#f2f5f9' },
  { id: 'emerald', name: 'Emerald', tagline: 'Forest green & muted jade', swatch: '#34d399', surface: '#06100c' },
  { id: 'crimson', name: 'Crimson', tagline: 'Burgundy & restrained warning', swatch: '#e14962', surface: '#0d0709' },
  { id: 'midnight', name: 'Midnight', tagline: 'Deep navy & cobalt indigo', swatch: '#60a5fa', surface: '#050a18' },
];

interface ThemeContextValue {
  theme: ThemeId;
  setTheme: (t: ThemeId) => void;
}

const ThemeContext = createContext<ThemeContextValue>({ theme: 'obsidian', setTheme: () => {} });

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemeId>(() => {
    const saved = localStorage.getItem('aegis_theme') as ThemeId | null;
    return saved && THEMES.some((t) => t.id === saved) ? saved : 'obsidian';
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('aegis_theme', theme);
  }, [theme]);

  return (
    <ThemeContext.Provider value={{ theme, setTheme: setThemeState }}>
      {children}
    </ThemeContext.Provider>
  );
}

export const useTheme = () => useContext(ThemeContext);
