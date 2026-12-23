import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, Check, Download, FileJson, FileSpreadsheet, FileText, History, ShieldAlert, ShieldCheck, Users } from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { THEMES, useTheme } from '../../contexts/ThemeContext';
import type { AuditLogItem, IntelligenceRecord, NotificationItem, ThemeId, UserProfile } from '../../types';
import { EmptyState, PageHeader, RiskBadge, ServiceOfflineState } from '../../components/shared/Primitives';
import { ThemeSwitcher } from '../../components/shared/ThemeSwitcher';

export function ReportsPage() {
  const { user } = useAuth();
  const [busyFmt, setBusyFmt] = useState<string | null>(null);
  const [err, setErr] = useState('');

  const downloadReport = async (format: 'pdf' | 'csv' | 'json') => {
    setErr('');
    setBusyFmt(format);
    try {
      const token = localStorage.getItem('aegis_token');
      const res = await fetch(api.exportUrl(format), {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error(`Export failed (${res.status})`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `aegisroute-redacted-report.${format}`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Export failed');
    } finally {
      setBusyFmt(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="ATTRIBUTED EXPORTS"
        title="Intelligence Reports"
        subtitle="Generate redacted PDF, CSV, and JSON intelligence briefings stamped with model version, timestamp, SHA-256 refs, and your actor identity."
      />

      {err && <ServiceOfflineState error={err} />}

      <div className="grid md:grid-cols-3 gap-5">
        {[
          { fmt: 'pdf' as const, title: 'Executive Brief (PDF)', desc: 'Formatted dark-brief PDF with model version, timestamp, redaction notice & record table.', icon: FileText },
          { fmt: 'csv' as const, title: 'Structured Dataset (CSV)', desc: 'Tabular export of redacted records, risk fusion scores, SHA-256 hashes & actor attribution.', icon: FileSpreadsheet },
          { fmt: 'json' as const, title: 'Full Telemetry (JSON)', desc: 'Machine-readable bundle including triggered indicators, safe referrals & metadata.', icon: FileJson },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.fmt} className="glass-panel rounded-3xl p-6 flex flex-col justify-between gap-5">
              <div className="space-y-2">
                <Icon className="w-6 h-6" style={{ color: 'var(--accent)' }} />
                <div className="font-display text-lg font-semibold">{card.title}</div>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{card.desc}</p>
              </div>
              <button
                type="button"
                disabled={busyFmt !== null}
                onClick={() => downloadReport(card.fmt)}
                className="w-full aegis-btn-primary rounded-xl py-2.5 text-xs flex items-center justify-center gap-2"
              >
                <Download className="w-3.5 h-3.5" />
                {busyFmt === card.fmt ? 'Generating...' : `Export ${card.fmt.toUpperCase()}`}
              </button>
            </div>
          );
        })}
      </div>

      {user && (
        <div className="glass-panel rounded-2xl p-4 text-xs font-mono" style={{ color: 'var(--text-secondary)' }}>
          Export Actor Attribution: {user.full_name} ({user.email}) · Role: {user.role}
        </div>
      )}
    </div>
  );
}

export function SavedRecordsPage({ title = 'Saved Records' }: { title?: string }) {
  const { user } = useAuth();
  const [items, setItems] = useState<IntelligenceRecord[]>([]);
  const [err, setErr] = useState('');

  useEffect(() => {
    if (!user) return;
    api
      .savedRecords(user.id)
      .then((r) => setItems(r.items))
      .catch((e) => setErr(e instanceof Error ? e.message : 'Failed to load saved records'));
  }, [user]);

  if (err) return <ServiceOfflineState error={err} />;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="PERSONAL WATCHLIST"
        title={title}
        subtitle="Bookmarked intelligence records pinned to your investigator profile."
      />
      {items.length === 0 ? (
        <EmptyState title="No Saved Records" description="Bookmark records from the Intelligence Center to track them here." />
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {items.map((rec) => (
            <div key={rec.id} className="glass-panel rounded-2xl p-5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-semibold" style={{ color: 'var(--accent)' }}>{rec.record_code}</span>
                <RiskBadge category={rec.risk_category} score={rec.risk_score} />
              </div>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>{rec.redacted_text}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function NotificationsPage() {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [err, setErr] = useState('');

  const load = () => {
    api
      .notifications()
      .then((r) => setItems(r.items))
      .catch((e) => setErr(e instanceof Error ? e.message : 'Failed to load notifications'));
  };

  useEffect(() => {
    load();
  }, []);

  if (err) return <ServiceOfflineState error={err} />;

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="ALERTS" title="Notifications" subtitle="Corridor spikes, perceptual image matches, and pipeline events." />
      {items.length === 0 ? (
        <EmptyState title="No Notifications" description="You are all caught up." />
      ) : (
        <div className="space-y-3">
          {items.map((n) => (
            <div key={n.id} className="glass-panel rounded-2xl p-4 flex items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <Bell className="w-4 h-4 mt-1 flex-shrink-0" style={{ color: 'var(--accent)' }} />
                <div>
                  <div className="text-sm font-semibold">{n.title}</div>
                  <div className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>{n.message}</div>
                </div>
              </div>
              {!n.is_read && (
                <button
                  type="button"
                  onClick={async () => {
                    await api.markNotificationRead(n.id);
                    load();
                  }}
                  className="aegis-btn-ghost px-3 py-1.5 rounded-xl text-xs inline-flex items-center gap-1"
                >
                  <Check className="w-3.5 h-3.5" /> Mark read
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function ActivityHistoryPage() {
  const [items, setItems] = useState<AuditLogItem[]>([]);
  const [err, setErr] = useState('');

  useEffect(() => {
    api
      .audit()
      .then((r) => setItems(r.items))
      .catch((e) => setErr(e instanceof Error ? e.message : 'Failed to load audit logs'));
  }, []);

  if (err) return <ServiceOfflineState error={err} />;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="APPEND-ONLY AUDIT TRAIL"
        title="Workspace Activity History"
        subtitle="Every screening, investigation update, export, and role change is stamped with its actor identity."
      />
      <div className="glass-panel rounded-3xl overflow-hidden">
        <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
          {items.map((a) => (
            <div key={a.id} className="p-4 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-3">
                <History className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                <div>
                  <span className="font-mono font-semibold">{a.action}</span>
                  <span className="mx-2" style={{ color: 'var(--text-muted)' }}>·</span>
                  <span style={{ color: 'var(--text-secondary)' }}>{a.actor_email} ({a.actor_role})</span>
                </div>
              </div>
              <div className="font-mono text-[11px]" style={{ color: 'var(--text-muted)' }}>
                {a.resource_type}: {a.resource_id} · {new Date(a.created_at).toLocaleString()}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function SettingsSecurityPage({ section }: { section: 'settings' | 'security' }) {
  const { user, updateLocalUser } = useAuth();
  const { theme, setTheme } = useTheme();
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [designation, setDesignation] = useState(user?.designation || '');
  const [savedMsg, setSavedMsg] = useState('');
  const [roster, setRoster] = useState<UserProfile[]>([]);

  useEffect(() => {
    if (user?.role === 'Admin') {
      api.adminUsers().then((r) => setRoster(r.items)).catch(() => {});
    }
  }, [user?.role]);

  if (!user) return null;

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow={section === 'security' ? 'SECURITY & MFA' : 'PREFERENCES & GOVERNANCE'}
        title={section === 'security' ? 'Security & Sessions' : 'Workspace Settings'}
        subtitle="Manage your profile, 5-theme atmosphere, TOTP two-factor authentication, and active sessions."
      />

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="glass-panel rounded-3xl p-6 space-y-4">
          <div className="font-display text-lg font-semibold">Profile & Theme</div>
          <div className="space-y-3">
            <div>
              <label className="block text-xs mb-1" style={{ color: 'var(--text-muted)' }}>Full Name</label>
              <input value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full aegis-input rounded-xl px-3.5 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs mb-1" style={{ color: 'var(--text-muted)' }}>Designation</label>
              <input value={designation} onChange={(e) => setDesignation(e.target.value)} className="w-full aegis-input rounded-xl px-3.5 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs mb-2" style={{ color: 'var(--text-muted)' }}>Visual Theme</label>
              <ThemeSwitcher />
            </div>
            <button
              type="button"
              onClick={async () => {
                const updated = await api.updateProfile({ full_name: fullName, designation, theme_preference: theme as ThemeId });
                updateLocalUser(updated);
                setTheme(updated.theme_preference);
                setSavedMsg('Profile preferences saved.');
                setTimeout(() => setSavedMsg(''), 2500);
              }}
              className="aegis-btn-primary px-4 py-2.5 rounded-xl text-xs"
            >
              Save Changes
            </button>
            {savedMsg && <div className="text-xs" style={{ color: 'var(--risk-low)' }}>{savedMsg}</div>}
          </div>
        </div>

        <div className="glass-panel rounded-3xl p-6 space-y-4">
          <div className="font-display text-lg font-semibold flex items-center gap-2">
            <ShieldCheck className="w-5 h-5" style={{ color: 'var(--accent)' }} /> Account Security
          </div>
          <div className="p-4 rounded-2xl text-xs space-y-1" style={{ background: 'var(--bg-input)' }}>
            <div>Signed in as <span className="font-mono font-semibold">{user.email}</span></div>
            <div>Role: <span className="font-mono" style={{ color: 'var(--accent)' }}>{user.role}</span> · TOTP MFA: {user.mfa_enabled ? 'Enabled' : 'Not enrolled'}</div>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link to="/auth/mfa-enroll" className="aegis-btn-primary px-4 py-2 rounded-xl text-xs">
              Enroll TOTP MFA
            </Link>
            <Link to="/auth/sessions" className="aegis-btn-ghost px-4 py-2 rounded-xl text-xs">
              Manage Active Sessions
            </Link>
            <Link to="/history" className="aegis-btn-ghost px-4 py-2 rounded-xl text-xs">
              View Audit Trail
            </Link>
          </div>
        </div>
      </div>

      {/* Single-Admin Oversight Panel (Restricted strictly to Admin: Abrar) */}
      {user.role === 'Admin' && (
        <div className="glass-panel-elevated rounded-3xl p-6 space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <div className="text-[11px] font-mono uppercase tracking-[0.2em]" style={{ color: 'var(--accent)' }}>
                SINGLE-ADMIN GOVERNANCE
              </div>
              <div className="font-display text-lg font-semibold flex items-center gap-2">
                <Users className="w-5 h-5" style={{ color: 'var(--accent)' }} /> Workspace Roster & Role Control
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-mono px-3 py-1 rounded-full bg-amber-500/15 text-amber-300">
              <ShieldAlert className="w-3.5 h-3.5" /> Single-Admin Invariant Enforced
            </span>
          </div>

          <div className="grid md:grid-cols-2 gap-3">
            {roster.map((member) => (
              <div key={member.id} className="p-3.5 rounded-2xl flex items-center justify-between gap-3" style={{ background: 'var(--bg-input)', border: '1px solid var(--border-subtle)' }}>
                <div className="min-w-0">
                  <div className="text-sm font-semibold truncate">{member.full_name}</div>
                  <div className="text-[11px] font-mono truncate" style={{ color: 'var(--text-muted)' }}>
                    {member.email}
                  </div>
                </div>
                {member.role === 'Admin' ? (
                  <span className="text-[11px] font-mono px-2.5 py-1 rounded-lg" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}>
                    Admin (Primary)
                  </span>
                ) : (
                  <select
                    value={member.role}
                    onChange={async (e) => {
                      const nextRole = e.target.value as 'Lead Analyst' | 'Investigator';
                      const updated = await api.adminUpdateRole(member.id, nextRole);
                      setRoster((prev) => prev.map((u) => (u.id === member.id ? updated : u)));
                    }}
                    className="aegis-input rounded-xl px-2.5 py-1.5 text-xs font-mono"
                  >
                    <option value="Lead Analyst">Lead Analyst</option>
                    <option value="Investigator">Investigator</option>
                  </select>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function HelpDocsPage() {
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="CHARTER & ARCHITECTURE" title="Passive OSINT & Privacy Guide" subtitle="Operational guardrails for AegisRoute analysts." />
      <div className="glass-panel rounded-3xl p-6 text-sm space-y-3" style={{ color: 'var(--text-secondary)' }}>
        <p>1. Passive OSINT only — zero direct messaging, baiting, or sting operations.</p>
        <p>2. Every submission passes through SHA-256 hashing, EXIF stripping, and automated face/PII redaction before persistence.</p>
        <p>3. Shared workspace visibility ensures peer records are never siloed, while every action carries actor attribution.</p>
      </div>
    </div>
  );
}
