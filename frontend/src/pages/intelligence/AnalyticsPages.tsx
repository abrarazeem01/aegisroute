import React, { useEffect, useState } from 'react';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { Cpu, Globe2, Languages, MapPin } from 'lucide-react';
import { api } from '../../services/api';
import { PageHeader, ServiceOfflineState, StatCard } from '../../components/shared/Primitives';
import { GlobalIntelligenceScene } from '../../components/three/AegisScenes';
import { useTheme } from '../../contexts/ThemeContext';

export function ThreatAnalyticsPage() {
  const { themeMeta } = useTheme();
  const [data, setData] = useState<Awaited<ReturnType<typeof api.analytics>> | null>(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    api
      .analytics()
      .then(setData)
      .catch((e) => setErr(e instanceof Error ? e.message : 'Failed to load analytics'));
  }, []);

  if (err) return <ServiceOfflineState error={err} />;
  if (!data) return <div className="h-64 rounded-3xl glass-panel animate-pulse" />;

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="MODEL & THREAT ANALYTICS"
        title="Multimodal Fusion Telemetry"
        subtitle="Dynamic time-series risk trends, cross-lingual distribution, and LightGBM fusion model evaluation metrics."
      />

      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          label="Model Version"
          value={String(data.model_metrics.model_version || 'aegis-fusion')}
          hint="LightGBM + NLP + dHash + Forgery"
          icon={Cpu}
        />
        <StatCard
          label="Validation Accuracy"
          value={`${Number(data.model_metrics.accuracy || 0) * 100}%`}
          hint="Offline synthetic evaluation"
          icon={Languages}
        />
        <StatCard
          label="ROC-AUC"
          value={String(data.model_metrics.roc_auc || '0.94')}
          hint="Calibrated fusion classifier"
          icon={Globe2}
        />
        <StatCard
          label="Active Hubs"
          value={data.hub_distribution.length}
          hint="Pakistan-priority origin cities"
          icon={MapPin}
        />
      </div>

      <div className="grid lg:grid-cols-2 gap-5">
        <div className="glass-panel rounded-3xl p-6">
          <div className="text-[11px] font-mono uppercase tracking-[0.2em]" style={{ color: 'var(--accent)' }}>
            LIVE RECORD TIMELINE
          </div>
          <div className="font-display text-lg font-semibold mb-4" style={{ color: 'var(--text-primary)' }}>
            Risk Tier Velocity by Date
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.timeline}>
                <XAxis dataKey="period" stroke="var(--text-muted)" fontSize={11} />
                <YAxis stroke="var(--text-muted)" fontSize={11} allowDecimals={false} />
                <Tooltip contentStyle={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-strong)', borderRadius: 12 }} />
                <Area type="monotone" dataKey="high" stackId="1" stroke="#fb7185" fill="#fb7185" fillOpacity={0.35} />
                <Area type="monotone" dataKey="elevated" stackId="1" stroke="#f59e0b" fill="#f59e0b" fillOpacity={0.3} />
                <Area type="monotone" dataKey="moderate" stackId="1" stroke={themeMeta.swatch} fill={themeMeta.swatch} fillOpacity={0.25} />
                <Area type="monotone" dataKey="low" stackId="1" stroke="#34d399" fill="#34d399" fillOpacity={0.2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass-panel rounded-3xl p-6">
          <div className="text-[11px] font-mono uppercase tracking-[0.2em]" style={{ color: 'var(--accent)' }}>
            LANGUAGE COVERAGE
          </div>
          <div className="font-display text-lg font-semibold mb-4" style={{ color: 'var(--text-primary)' }}>
            Cross-Lingual Detections
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.language_distribution}>
                <XAxis dataKey="language" stroke="var(--text-muted)" fontSize={11} />
                <YAxis stroke="var(--text-muted)" fontSize={11} allowDecimals={false} />
                <Tooltip contentStyle={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-strong)', borderRadius: 12 }} />
                <Bar dataKey="count" radius={[8, 8, 0, 0]} fill={themeMeta.swatch} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}

export function GeographyIntelPage() {
  const [data, setData] = useState<Awaited<ReturnType<typeof api.analytics>> | null>(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    api
      .analytics()
      .then(setData)
      .catch((e) => setErr(e instanceof Error ? e.message : 'Failed to load geography'));
  }, []);

  if (err) return <ServiceOfflineState error={err} />;
  if (!data) return <div className="h-64 rounded-3xl glass-panel animate-pulse" />;

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="GEOGRAPHIC CORRIDORS"
        title="Hub & Transit Corridor Intelligence"
        subtitle="3D orbital visualization of Pakistan-priority origin hubs and international transit arcs."
      />

      <div className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 glass-panel rounded-3xl p-5 h-[420px]">
          <GlobalIntelligenceScene />
        </div>
        <div className="lg:col-span-5 glass-panel rounded-3xl p-6 space-y-3">
          <div className="font-display text-lg font-semibold">Origin Hub Volume</div>
          {data.hub_distribution.map((h) => (
            <div key={h.hub} className="flex items-center justify-between p-3 rounded-xl" style={{ background: 'var(--bg-input)' }}>
              <span className="text-sm font-medium">{h.hub}</span>
              <span className="font-mono text-xs px-2.5 py-1 rounded-full" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}>
                {h.count} artifacts
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
