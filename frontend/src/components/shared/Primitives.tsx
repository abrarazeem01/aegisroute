import React from 'react';
import type { RiskCategory } from '../../types';

const COLOR_MAP: Record<RiskCategory, { color: string; bg: string }> = {
  High: { color: 'var(--risk-high)', bg: 'rgba(251, 113, 133, 0.14)' },
  Elevated: { color: 'var(--risk-elevated)', bg: 'rgba(245, 158, 11, 0.14)' },
  Moderate: { color: 'var(--risk-moderate)', bg: 'rgba(56, 189, 248, 0.14)' },
  Low: { color: 'var(--risk-low)', bg: 'rgba(52, 211, 153, 0.14)' },
};

export function RiskBadge({ category, score }: { category: RiskCategory; score?: number }) {
  const s = COLOR_MAP[category] || COLOR_MAP.Moderate;
  return (
    <span
      className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium tracking-wide whitespace-nowrap"
      style={{ color: s.color, backgroundColor: s.bg, border: `1px solid ${s.color}33` }}
    >
      <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: s.color }} />
      {category}
      {score !== undefined && <span className="font-mono opacity-85">{score.toFixed(0)}</span>}
    </span>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
      <div>
        {eyebrow && (
          <div className="text-[11px] font-mono uppercase tracking-[0.2em] mb-1.5" style={{ color: 'var(--accent)' }}>
            {eyebrow}
          </div>
        )}
        <h1 className="font-display text-2xl md:text-3xl font-semibold" style={{ color: 'var(--text-primary)' }}>
          {title}
        </h1>
        <p className="text-sm mt-1 max-w-2xl" style={{ color: 'var(--text-secondary)' }}>
          {description}
        </p>
      </div>
      {actions && <div className="flex items-center gap-2 flex-wrap">{actions}</div>}
    </div>
  );
}

export function LoadingPanel({ label = 'Loading intelligence data...' }: { label?: string }) {
  return (
    <div className="glass-panel rounded-2xl p-10 flex flex-col items-center justify-center gap-3">
      <div
        className="w-7 h-7 rounded-full border-2 border-t-transparent animate-spin"
        style={{ borderColor: 'var(--accent)', borderTopColor: 'transparent' }}
      />
      <div className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>
        {label}
      </div>
    </div>
  );
}
