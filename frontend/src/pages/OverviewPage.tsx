import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
  PieChart,
  Pie,
} from 'recharts';
import {
  Activity,
  AlertOctagon,
  ArrowUpRight,
  Building2,
  FolderSearch,
  Layers,
  Network,
  ShieldCheck,
} from 'lucide-react';
import { api } from '../services/api';
import type { AuditLogItem, IntelligenceRecord } from '../types';
import { PageHeader, RiskBadge, ServiceOfflineState, StatCard } from '../components/shared/Primitives';
import { GlobalIntelligenceScene } from '../components/three/AegisScenes';
import { VideoChoreographySlot } from '../components/media/VideoChoreography';
import { useTheme } from '../contexts/ThemeContext';

export function OverviewPage() {
  const { themeMeta } = useTheme();
  const [data, setData] = useState<{
    totals: Record<string, number>;
    risk_distribution: { name: string; value: number }[];
    corridor_distribution: { corridor: string; count: number }[];
    language_distribution: { language: string; code: string; count: number }[];
    hub_distribution: { hub: string; count: number }[];
    recent_records: IntelligenceRecord[];
    recent_activity: AuditLogItem[];
    intelligence_status: string;
  } | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .overview()
      .then(setData)
      .catch((e) => setError(e instanceof Error ? e.message : 'Failed to load overview'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-20 rounded-2xl glass-panel" />
        <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-32 rounded-2xl glass-panel" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !data) return <ServiceOfflineState error={error} />;

  const riskColors: Record<string, string> = {
    High: '#fb7185',
    Elevated: '#f59e0b',
    Moderate: themeMeta.swatch,
    Low: '#34d399',
  };

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="COMMAND OVERVIEW"
        title="Cross-Lingual Threat Telemetry"
        subtitle="Real-time passive OSINT monitoring across Pakistan-priority migration corridors, recycled accommodation clusters, and actor-attributed case logs."
        actions={
          <Link to="/precheck" className="aegis-btn-primary px-4 py-2.5 rounded-xl text-xs inline-flex items-center gap-2">
            <ShieldCheck className="w-4 h-4" /> New Pre-Check Screening
          </Link>
        }
      />

      {/* Live DB KPIs */}
      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          label="Screened Artifacts"
          value={data.totals.submissions ?? 0}
          hint={`${data.totals.high_risk ?? 0} High · ${data.totals.elevated_risk ?? 0} Elevated`}
          icon={Activity}
        />
        <StatCard
          label="Active Investigations"
          value={data.totals.active_investigations ?? 0}
          hint="Private to your account"
          icon={FolderSearch}
        />
        <StatCard
          label="Image Reuse Clusters"
          value={data.totals.image_reuse_clusters ?? 0}
          hint={`${data.totals.accommodation_anomalies ?? 0} accommodation anomalies`}
          icon={Layers}
        />
        <StatCard
          label="Masked Graph Entities"
          value={data.totals.graph_entities ?? 0}
          hint="Neo4j-compatible hashed nodes"
          icon={Network}
        />
      </div>

      {/* 3D Global Corridor + Video Choreography */}
      <div className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 glass-panel rounded-3xl p-5 flex flex-col justify-between min-h-[360px]">
          <div className="flex items-center justify-between mb-3">
            <div>
              <div className="text-[11px] font-mono uppercase tracking-[0.2em]" style={{ color: 'var(--accent)' }}>
                3D CORRIDOR TOPOLOGY
              </div>
              <div className="font-display text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
                Pakistan-Priority Origin & Transit Arcs
              </div>
            </div>
            <Link to="/entities" className="text-xs font-mono inline-flex items-center gap-1" style={{ color: 'var(--accent)' }}>
              3D Network <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="h-[290px] w-full rounded-2xl overflow-hidden" style={{ background: 'var(--bg-elevated)' }}>
            <GlobalIntelligenceScene />
          </div>
        </div>

        <div className="lg:col-span-5 grid grid-rows-2 gap-5">
          <VideoChoreographySlot slot="global-intel" className="relative overflow-hidden rounded-3xl min-h-[170px] glass-panel" />
          <VideoChoreographySlot slot="human-protection" className="relative overflow-hidden rounded-3xl min-h-[170px] glass-panel" />
        </div>
      </div>

      {/* Charts */}
      <div className="grid lg:grid-cols-2 gap-5">
        <div className="glass-panel rounded-3xl p-6">
          <div className="text-[11px] font-mono uppercase tracking-[0.2em]" style={{ color: 'var(--accent)' }}>
            CORRIDOR DISTRIBUTION
          </div>
          <div className="font-display text-lg font-semibold mb-4" style={{ color: 'var(--text-primary)' }}>
            Screened Artifacts by Corridor
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.corridor_distribution}>
                <XAxis dataKey="corridor" stroke="var(--text-muted)" fontSize={11} />
                <YAxis stroke="var(--text-muted)" fontSize={11} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    background: 'var(--bg-elevated)',
                    border: '1px solid var(--border-strong)',
                    borderRadius: 12,
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="count" radius={[8, 8, 0, 0]} fill={themeMeta.swatch} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass-panel rounded-3xl p-6">
          <div className="text-[11px] font-mono uppercase tracking-[0.2em]" style={{ color: 'var(--accent)' }}>
            RISK FUSION BREAKDOWN
          </div>
          <div className="font-display text-lg font-semibold mb-4" style={{ color: 'var(--text-primary)' }}>
            Risk Tier Distribution
          </div>
          <div className="h-60 flex items-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data.risk_distribution}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={84}
                  paddingAngle={4}
                >
                  {data.risk_distribution.map((entry) => (
                    <Cell key={entry.name} fill={riskColors[entry.name] || themeMeta.swatch} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    background: 'var(--bg-elevated)',
                    border: '1px solid var(--border-strong)',
                    borderRadius: 12,
                    fontSize: 12,
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Shared Workspace Records + Actor-Attributed Audit */}
      <div className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 glass-panel rounded-3xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-[11px] font-mono uppercase tracking-[0.2em]" style={{ color: 'var(--accent)' }}>
                YOUR INTELLIGENCE STREAM
              </div>
              <div className="font-display text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
                Your Redacted Records
              </div>
            </div>
            <Link to="/intelligence" className="text-xs font-mono" style={{ color: 'var(--accent)' }}>
              View all
            </Link>
          </div>

          {data.recent_records.length === 0 ? (
            <div className="p-6 rounded-2xl text-xs text-center" style={{ background: 'var(--bg-input)', color: 'var(--text-muted)' }}>
              No records fetched or screened yet. Submit an item in Pre-Check to see your results here.
            </div>
          ) : (
            <div className="space-y-2.5">
            {data.recent_records.map((rec) => (
              <div
                key={rec.id}
                className="p-3.5 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                style={{ background: 'var(--bg-input)', border: '1px solid var(--border-subtle)' }}
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-xs font-semibold" style={{ color: 'var(--accent)' }}>
                      {rec.record_code}
                    </span>
                    <span className="text-[11px] font-mono" style={{ color: 'var(--text-muted)' }}>
                      {rec.corridor} · {rec.city_hub}
                    </span>
                    {rec.submitted_by_name && (
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-full glass-panel" style={{ color: 'var(--text-secondary)' }}>
                        Actor: {rec.submitted_by_name}
                      </span>
                    )}
                  </div>
                  <p className="text-xs line-clamp-1" style={{ color: 'var(--text-secondary)' }}>
                    {rec.redacted_text}
                  </p>
                </div>
                <RiskBadge category={rec.risk_category} score={rec.risk_score} />
              </div>
            ))}
          </div>
          )}
        </div>

        <div className="lg:col-span-5 glass-panel rounded-3xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-[11px] font-mono uppercase tracking-[0.2em]" style={{ color: 'var(--accent)' }}>
                ACTOR-STAMPED AUDIT
              </div>
              <div className="font-display text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
                Recent Workspace Activity
              </div>
            </div>
            <Link to="/history" className="text-xs font-mono" style={{ color: 'var(--accent)' }}>
              Full log
            </Link>
          </div>
          <div className="space-y-2.5">
            {data.recent_activity.map((act) => (
              <div
                key={act.id}
                className="p-3 rounded-xl text-xs space-y-1"
                style={{ background: 'var(--bg-input)', border: '1px solid var(--border-subtle)' }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-semibold" style={{ color: 'var(--text-primary)' }}>
                    {act.action}
                  </span>
                  <span className="text-[10px] font-mono" style={{ color: 'var(--accent)' }}>
                    {act.actor_role}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  <span className="truncate">{act.actor_email}</span>
                  <span className="font-mono">{act.resource_id || act.resource_type}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Quick Corridor & Safety Notice */}
      <div className="glass-panel rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs" style={{ color: 'var(--text-secondary)' }}>
        <div className="flex items-center gap-2">
          <AlertOctagon className="w-4 h-4" style={{ color: 'var(--accent)' }} />
          <span>
            Automated screening indicators are investigative triage aids only — never proof of criminal conduct or a legal verdict.
          </span>
        </div>
        <Link to="/accommodation" className="inline-flex items-center gap-1 font-mono" style={{ color: 'var(--accent)' }}>
          <Building2 className="w-3.5 h-3.5" /> Accommodation Intel
        </Link>
      </div>
    </div>
  );
}
