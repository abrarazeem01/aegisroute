import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Palette, Check } from 'lucide-react';
import { THEMES, useTheme } from '../../contexts/ThemeContext';

export function ThemeSwitcher({ compact = false }: { compact?: boolean }) {
  const { theme, themeMeta, setTheme } = useTheme();
  const [open, setOpen] = useState(false);

  if (compact) {
    return (
      <div className="relative">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="flex items-center gap-2 px-3 py-1.5 rounded-full glass-panel text-xs font-medium transition-all hover:scale-[1.02]"
          aria-label="Switch visual theme"
        >
          <span
            className="w-2.5 h-2.5 rounded-full ring-2 ring-white/20"
            style={{ background: themeMeta.swatch }}
          />
          <span className="hidden sm:inline font-display tracking-wide" style={{ color: 'var(--text-primary)' }}>
            {themeMeta.name}
          </span>
          <Palette className="w-3.5 h-3.5" style={{ color: 'var(--text-secondary)' }} />
        </button>

        <AnimatePresence>
          {open && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
              <motion.div
                initial={{ opacity: 0, y: 8, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 6, scale: 0.96 }}
                transition={{ duration: 0.18 }}
                className="absolute right-0 mt-2 w-60 rounded-2xl glass-panel-elevated p-2 z-50 space-y-1"
              >
                <div className="px-2.5 py-1 text-[10px] font-mono uppercase tracking-[0.18em]" style={{ color: 'var(--text-muted)' }}>
                  Atmosphere
                </div>
                {THEMES.map((t) => {
                  const active = theme === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        setTheme(t.id);
                        setOpen(false);
                      }}
                      className="relative w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-left transition-colors"
                      style={{
                        background: active ? 'var(--accent-soft)' : 'transparent',
                        color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
                      }}
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className="w-4 h-4 rounded-full border border-white/20 flex-shrink-0"
                          style={{
                            background: `linear-gradient(135deg, ${t.surface} 35%, ${t.swatch} 100%)`,
                          }}
                        />
                        <div>
                          <div className="text-xs font-semibold font-display">{t.name}</div>
                          <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>{t.tagline}</div>
                        </div>
                      </div>
                      {active && <Check className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />}
                    </button>
                  );
                })}
              </motion.div>
            </>
          )}
        </AnimatePresence>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-2xl glass-panel">
      {THEMES.map((t) => {
        const active = theme === t.id;
        return (
          <button
            key={t.id}
            type="button"
            onClick={() => setTheme(t.id)}
            className="relative px-3 py-1.5 rounded-xl text-xs font-medium flex items-center gap-2 transition-colors"
            style={{ color: active ? 'var(--text-primary)' : 'var(--text-secondary)' }}
          >
            {active && (
              <motion.span
                layoutId="aegis-theme-pill"
                transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                className="absolute inset-0 rounded-xl"
                style={{ background: 'var(--accent-soft)', border: '1px solid var(--border-strong)' }}
              />
            )}
            <span
              className="relative z-10 w-2.5 h-2.5 rounded-full"
              style={{ background: t.swatch }}
            />
            <span className="relative z-10 font-display">{t.name}</span>
          </button>
        );
      })}
    </div>
  );
}
