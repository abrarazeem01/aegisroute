import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { AlertTriangle, WifiOff } from 'lucide-react';
import type { RiskCategory } from '../../types';

export function RiskBadge({ category, score }: { category: RiskCategory | string; score?: number }) {
  const palette: Record<string, { bg: string; fg: string; border: string }> = {
    High: { bg: 'rgba(251,113,133,0.14)', fg: 'var(--risk-high)', border: 'rgba(251,113,133,0.34)' },
    Elevated: { bg: 'rgba(245,158,11,0.14)', fg: 'var(--risk-elevated)', border: 'rgba(245,158,11,0.34)' },
    Moderate: { bg: 'var(--accent-soft)', fg: 'var(--risk-moderate)', border: 'var(--border-strong)' },
    Low: { bg: 'rgba(52,211,153,0.14)', fg: 'var(--risk-low)', border: 'rgba(52,211,153,0.34)' },
  };
  const style = palette[category] || palette.Moderate;
  return (
    <span
      className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-medium"
      style={{ background: style.bg, color: style.fg, border: `1px solid ${style.border}` }}
    >
      <span className="w-1.5 h-1.5 rounded-full" style={{ background: style.fg }} />
      {category}
      {typeof score === 'number' ? ` · ${score.toFixed(0)}` : ''}
    </span>
  );
}

export function PageHeader({
  eyebrow,
  title,
  subtitle,
  actions,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  actions?: React.ReactNode;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b"
      style={{ borderColor: 'var(--border-subtle)' }}
    >
      <div>
        <div className="text-[11px] font-mono uppercase tracking-[0.22em]" style={{ color: 'var(--accent)' }}>
          {eyebrow}
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight mt-1" style={{ color: 'var(--text-primary)' }}>
          {title}
        </h1>
        <p className="text-sm mt-1 max-w-2xl" style={{ color: 'var(--text-secondary)' }}>
          {subtitle}
        </p>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
    </motion.div>
  );
}

export function AnimatedNumber({ value }: { value: number }) {
  const [display, setDisplay] = useState(0);
  useEffect(() => {
    const start = performance.now();
    const duration = 550;
    let raf = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplay(Math.round(value * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <>{display.toLocaleString()}</>;
}

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  accentColor = 'var(--accent)',
}: {
  label: string;
  value: number | string;
  hint?: string;
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
  accentColor?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="glass-panel rounded-2xl p-5 flex flex-col justify-between gap-3"
    >
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-mono uppercase tracking-[0.16em]" style={{ color: 'var(--text-muted)' }}>
          {label}
        </span>
        <div
          className="w-8 h-8 rounded-xl flex items-center justify-center"
          style={{ background: 'var(--accent-soft)', border: '1px solid var(--border-subtle)' }}
        >
          <Icon className="w-4 h-4" style={{ color: accentColor }} />
        </div>
      </div>
      <div className="font-display text-3xl font-bold tracking-tight" style={{ color: 'var(--text-primary)' }}>
        {typeof value === 'number' ? <AnimatedNumber value={value} /> : value}
      </div>
      {hint && (
        <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
          {hint}
        </div>
      )}
    </motion.div>
  );
}

export function EmptyState({ title, description }: { title: string; description: string }) {
  return (
    <div className="glass-panel rounded-2xl p-8 text-center space-y-2">
      <AlertTriangle className="w-6 h-6 mx-auto" style={{ color: 'var(--accent)' }} />
      <div className="font-display text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
        {title}
      </div>
      <div className="text-xs max-w-md mx-auto" style={{ color: 'var(--text-secondary)' }}>
        {description}
      </div>
    </div>
  );
}

export function ServiceOfflineState({ error }: { error?: string }) {
  return (
    <div className="glass-panel rounded-2xl p-8 text-center space-y-2 border border-rose-500/30">
      <WifiOff className="w-6 h-6 mx-auto" style={{ color: 'var(--risk-high)' }} />
      <div className="font-display text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
        Backend Intelligence Service Unavailable
      </div>
      <div className="text-xs max-w-md mx-auto" style={{ color: 'var(--text-secondary)' }}>
        {error || 'Unable to reach FastAPI / Supabase endpoint. Verify the backend server is running.'}
      </div>
    </div>
  );
}
