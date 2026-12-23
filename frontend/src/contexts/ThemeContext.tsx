import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type { ThemeId } from '../types';

export interface ThemeMeta {
  id: ThemeId;
  name: string;
  tagline: string;
  swatch: string;
  secondarySwatch: string;
  surface: string;
  isLight: boolean;
  threePrimary: string;
  threeSecondary: string;
  threeAmbient: string;
}

export const THEMES: ThemeMeta[] = [
  {
    id: 'obsidian',
    name: 'Obsidian',
    tagline: 'Electric ice & champagne titanium',
    swatch: '#5ce1e6',
    secondarySwatch: '#e2c799',
    surface: '#050609',
    isLight: false,
    threePrimary: '#5ce1e6',
    threeSecondary: '#e2c799',
    threeAmbient: '#0b0d13',
  },
  {
    id: 'arctic',
    name: 'Arctic',
    tagline: 'Alabaster frost & glacier cobalt',
    swatch: '#1d4ed8',
    secondarySwatch: '#0f766e',
    surface: '#f3f5f8',
    isLight: true,
    threePrimary: '#1d4ed8',
    threeSecondary: '#0f766e',
    threeAmbient: '#e2e8f0',
  },
  {
    id: 'emerald',
    name: 'Emerald',
    tagline: 'Deep jade & burnished brass',
    swatch: '#2dd4bf',
    secondarySwatch: '#d4af37',
    surface: '#040d0a',
    isLight: false,
    threePrimary: '#2dd4bf',
    threeSecondary: '#d4af37',
    threeAmbient: '#091813',
  },
  {
    id: 'crimson',
    name: 'Crimson',
    tagline: 'Oxblood velvet & rose quartz',
    swatch: '#f43f5e',
    secondarySwatch: '#fda4af',
    surface: '#0b0507',
    isLight: false,
    threePrimary: '#f43f5e',
    threeSecondary: '#fda4af',
    threeAmbient: '#150b0f',
  },
  {
    id: 'midnight',
    name: 'Midnight',
    tagline: 'Abyssal indigo & bioluminescent teal',
    swatch: '#38bdf8',
    secondarySwatch: '#a5b4fc',
    surface: '#040714',
    isLight: false,
    threePrimary: '#38bdf8',
    threeSecondary: '#a5b4fc',
    threeAmbient: '#0a1024',
  },
];

interface ThemeContextValue {
  theme: ThemeId;
  themeMeta: ThemeMeta;
  setTheme: (t: ThemeId) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: 'obsidian',
  themeMeta: THEMES[0],
  setTheme: () => {},
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemeId>(() => {
    const saved = sessionStorage.getItem('aegis_theme') || localStorage.getItem('aegis_theme');
    return saved && THEMES.some((t) => t.id === saved) ? (saved as ThemeId) : 'obsidian';
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    sessionStorage.setItem('aegis_theme', theme);
    localStorage.setItem('aegis_theme', theme);
  }, [theme]);

  const themeMeta = useMemo(() => THEMES.find((t) => t.id === theme) || THEMES[0], [theme]);

  return (
    <ThemeContext.Provider value={{ theme, themeMeta, setTheme: setThemeState }}>
      {children}
    </ThemeContext.Provider>
  );
}

export const useTheme = () => useContext(ThemeContext);
