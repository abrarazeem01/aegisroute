import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts';
import { ShieldAlert, FileSearch, Briefcase, Layers, Building2, ArrowUpRight, Sparkles } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../services/api';
import type { AuditLogItem, IntelligenceRecord } from '../types';
import { LoadingPanel, PageHeader, RiskBadge } from '../components/shared/Primitives';

const RISK_COLORS: Record<string, string> = {
  High: '#fb7185',
  Elevated: '#f59e0b',
  Moderate: '#38bdf8',
  Low: '#34d399',
};

export function OverviewPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState<{
    totals: Record<string, number>;
    risk_distribution: { name: string; value: number }[];
    corridor_distribution: { corridor: string; count: number }[];
    hub_distribution: { hub: string; count: number }[];
    recent_records: IntelligenceRecord[];
    recent_activity: AuditLogItem[];
    intelligence_status: string;
  } | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.overview().then(setData).catch((e) => setError(e.message));
  }, []);

  if (error) {
    return (
      <div className="glass-panel rounded-2xl p-6 text-sm" style={{ color: 'var(--risk-high)' }}>
        Backend API unavailable: {error}. Ensure FastAPI server is running on port 8000.
      </div>
    );
  }
  if (!data) return <LoadingPanel label="Fetching live intelligence overview..." />;

  const kpis = [
    { label: 'Processed Submissions', value: data.totals.submissions, icon: FileSearch, accent: 'var(--accent)' },
    { label: 'High-Risk Assessments', value: data.totals.high_risk, icon: ShieldAlert, accent: 'var(--risk-high)' },
    { label: 'Active Investigations', value: data.totals.active_investigations, icon: Briefcase, accent: 'var(--risk-elevated)' },
    { label: 'Image Reuse Clusters', value: data.totals.image_reuse_clusters, icon: Layers, accent: 'var(--accent-strong)' },
    { label: 'Housing Anomalies', value: data.totals.accommodation_anomalies, icon: Building2, accent: 'var(--risk-moderate)' },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`Welcome back, ${user?.full_name || 'Analyst'} • ${data.intelligence_status.replace(/_/g, ' ')}`}
        title="Intelligence Overview"
        description="Real-time passive OSINT metrics queried directly from the AegisRoute database across Pakistan-first corridors."
        actions={
          <>
            <button onClick={() => navigate('/experience')} className="aegis-btn-ghost rounded-xl px-3.5 py-2 text-xs inline-flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" /> 3D Experience
            </button>
            <button onClick={() => navigate('/precheck')} className="aegis-btn-primary rounded-xl px-4 py-2 text-xs">
              Run Pre-Check Screening
            </button>
          </>
        }
      />

      {/* KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <div key={k.label} className="glass-panel rounded-2xl p-4 flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium" style={{ color: 'var(--text-secondary)' }}>{k.label}</span>
                <Icon className="w-4 h-4" style={{ color: k.accent }} />
              </div>
              <div className="font-display text-3xl font-semibold tabular-nums" style={{ color: 'var(--text-primary)' }}>
                {k.value}
              </div>
            </div>
          );
        })}
      </div>

      {/* Charts */}
      <div className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 glass-panel rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-base font-semibold">Risk Distribution</h2>
            <span className="text-[10px] font-mono uppercase" style={{ color: 'var(--text-muted)' }}>Live DB</span>
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={data.risk_distribution} dataKey="value" nameKey="name" innerRadius={58} outerRadius={86} paddingAngle={3}>
                  {data.risk_distribution.map((entry) => (
                    <Cell key={entry.name} fill={RISK_COLORS[entry.name] || '#38bdf8'} stroke="transparent" />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ background: '#0b101b', border: '1px solid rgba(148,179,214,0.2)', borderRadius: 12, fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="grid grid-cols-4 gap-2 pt-2">
            {data.risk_distribution.map((r) => (
              <div key={r.name} className="text-center">
                <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>{r.name}</div>
                <div className="text-sm font-mono font-semibold" style={{ color: RISK_COLORS[r.name] }}>{r.value}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7 glass-panel rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-base font-semibold">Corridor & Hub Volume</h2>
            <span className="text-[10px] font-mono uppercase" style={{ color: 'var(--text-muted)' }}>Pakistan Hubs</span>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.hub_distribution}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
                <XAxis dataKey="hub" tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ background: '#0b101b', border: '1px solid rgba(148,179,214,0.2)', borderRadius: 12, fontSize: 12 }} />
                <Bar dataKey="count" fill="var(--accent)" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Recent Redacted Records + Audit Stream */}
      <div className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 glass-panel rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-base font-semibold">Recent Redacted Intelligence Artifacts</h2>
            <button onClick={() => navigate('/intelligence')} className="text-xs inline-flex items-center gap-1" style={{ color: 'var(--accent)' }}>
              View all <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
                  <th className="py-2 pr-3 font-medium">Code</th>
                  <th className="py-2 pr-3 font-medium">Corridor</th>
                  <th className="py-2 pr-3 font-medium">Hub</th>
                  <th className="py-2 pr-3 font-medium">Lang</th>
                  <th className="py-2 pr-3 font-medium">Risk</th>
                  <th className="py-2 font-medium">Redacted Summary</th>
                </tr>
              </thead>
              <tbody>
                {data.recent_records.map((rec) => (
                  <tr key={rec.id} className="border-b last:border-0" style={{ borderColor: 'var(--border-subtle)' }}>
                    <td className="py-2.5 pr-3 font-mono whitespace-nowrap" style={{ color: 'var(--accent)' }}>{rec.record_code}</td>
                    <td className="py-2.5 pr-3 whitespace-nowrap">{rec.corridor}</td>
                    <td className="py-2.5 pr-3 whitespace-nowrap">{rec.city_hub}</td>
                    <td className="py-2.5 pr-3 uppercase font-mono opacity-80">{rec.language}</td>
                    <td className="py-2.5 pr-3"><RiskBadge category={rec.risk_category} score={rec.risk_score} /></td>
                    <td className="py-2.5 truncate max-w-[260px]" style={{ color: 'var(--text-secondary)' }}>{rec.redacted_text}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-4 glass-panel rounded-2xl p-5">
          <h2 className="font-display text-base font-semibold mb-4">Audit Activity Stream</h2>
          <div className="space-y-3">
            {data.recent_activity.map((ev) => (
              <div key={ev.id} className="pb-3 border-b last:border-0 last:pb-0" style={{ borderColor: 'var(--border-subtle)' }}>
                <div className="text-xs font-mono" style={{ color: 'var(--accent-strong)' }}>{ev.action}</div>
                <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                  {ev.resource_type} {ev.resource_id ? `• ${ev.resource_id}` : ''}
                </div>
                <div className="text-[10px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                  {ev.actor_role} • {new Date(ev.created_at).toLocaleString()}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
