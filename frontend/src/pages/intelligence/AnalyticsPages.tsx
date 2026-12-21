import React, { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  BarChart,
  Bar,
} from 'recharts';
import { api } from '../../services/api';
import { LoadingPanel, PageHeader } from '../../components/shared/Primitives';

export function ThreatAnalyticsPage() {
  const [data, setData] = useState<{
    timeline: { period: string; high: number; elevated: number; moderate: number; low: number }[];
    language_distribution: { language: string; count: number }[];
    corridor_distribution: { corridor: string; count: number }[];
    model_metrics: Record<string, number | string>;
  } | null>(null);

  useEffect(() => {
    api.analytics().then(setData);
  }, []);

  if (!data) return <LoadingPanel label="Loading threat analytics..." />;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Aggregate Intelligence & Model Evaluation"
        title="Threat Analytics"
        description="Temporal risk trends, cross-lingual distribution, and offline fusion model metrics. Aggregate indicators are distinct from verified incidents."
      />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { k: 'F1 Score', v: data.model_metrics.f1 },
          { k: 'ROC-AUC', v: data.model_metrics.roc_auc },
          { k: 'Precision', v: data.model_metrics.precision },
          { k: 'Recall', v: data.model_metrics.recall },
        ].map((m) => (
          <div key={m.k} className="glass-panel rounded-2xl p-4">
            <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>{m.k} ({String(data.model_metrics.model_version)})</div>
            <div className="font-display text-2xl font-semibold mt-1" style={{ color: 'var(--accent)' }}>{String(m.v)}</div>
          </div>
        ))}
      </div>

      <div className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 glass-panel rounded-2xl p-5">
          <h2 className="font-display text-base font-semibold mb-4">Weekly Risk Trend</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.timeline}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
                <XAxis dataKey="period" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <Tooltip contentStyle={{ background: '#0b101b', border: '1px solid rgba(148,179,214,0.2)', borderRadius: 12, fontSize: 12 }} />
                <Area type="monotone" dataKey="high" stackId="1" stroke="#fb7185" fill="#fb7185" fillOpacity={0.25} />
                <Area type="monotone" dataKey="elevated" stackId="1" stroke="#f59e0b" fill="#f59e0b" fillOpacity={0.22} />
                <Area type="monotone" dataKey="moderate" stackId="1" stroke="#38bdf8" fill="#38bdf8" fillOpacity={0.2} />
                <Area type="monotone" dataKey="low" stackId="1" stroke="#34d399" fill="#34d399" fillOpacity={0.18} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 glass-panel rounded-2xl p-5">
          <h2 className="font-display text-base font-semibold mb-4">Language Distribution</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.language_distribution} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
                <XAxis type="number" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <YAxis type="category" dataKey="language" width={110} tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <Tooltip contentStyle={{ background: '#0b101b', border: '1px solid rgba(148,179,214,0.2)', borderRadius: 12, fontSize: 12 }} />
                <Bar dataKey="count" fill="var(--accent)" radius={[0, 8, 8, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}

export function GeographyIntelPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Pakistan-First Corridors & International Portability"
        title="Geographic Intelligence"
        description="Swappable corridor priors monitoring major Pakistan hubs (Lahore, Karachi, Islamabad, Rawalpindi, Faisalabad, Sialkot, Gujranwala) and outward transit corridors."
      />
      <div className="glass-panel rounded-3xl overflow-hidden relative min-h-[300px] flex items-end">
        <img src="/assets/network-corridor.jpg" alt="South Asia and Gulf Corridors" className="absolute inset-0 w-full h-full object-cover opacity-70" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#06080d] via-[#06080d]/30 to-transparent" />
        <div className="relative z-10 p-6 md:p-8 max-w-2xl space-y-2">
          <div className="text-[11px] font-mono uppercase tracking-[0.2em]" style={{ color: 'var(--accent)' }}>Swappable Corridor Configuration</div>
          <h2 className="font-display text-2xl font-semibold text-white">South Asia → Gulf / Europe / SEA Transit View</h2>
          <p className="text-sm text-slate-300">
            Language rules, corridor baselines, and regulatory referral links live in modular config so AegisRoute scales beyond Pakistan without rewriting core services.
          </p>
        </div>
      </div>
      <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { code: 'PK-GULF', risk: 'Baseline 0.48', hubs: 'Lahore, Karachi, Rawalpindi, Sialkot' },
          { code: 'PK-EU', risk: 'Baseline 0.72', hubs: 'Gujranwala, Sialkot, Islamabad' },
          { code: 'PK-SEA', risk: 'Baseline 0.68', hubs: 'Karachi, Lahore, Faisalabad' },
          { code: 'PK-DOMESTIC', risk: 'Baseline 0.34', hubs: 'All 7 major Pakistan hubs' },
        ].map((c) => (
          <div key={c.code} className="glass-panel rounded-2xl p-4 space-y-1.5">
            <div className="font-mono text-sm font-semibold" style={{ color: 'var(--accent)' }}>{c.code}</div>
            <div className="text-xs font-medium">{c.risk}</div>
            <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>{c.hubs}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
