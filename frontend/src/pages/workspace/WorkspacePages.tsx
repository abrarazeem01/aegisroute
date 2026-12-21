import React, { useEffect, useState } from 'react';
import { Bookmark, Download, Bell, ShieldCheck, CheckCircle2, Lock, BookOpen } from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { THEMES, useTheme } from '../../contexts/ThemeContext';
import type { AuditLogItem, IntelligenceRecord, NotificationItem } from '../../types';
import { PageHeader, RiskBadge } from '../../components/shared/Primitives';

export function SavedRecordsPage({ title = 'Saved Records' }: { title?: string }) {
  const [items, setItems] = useState<IntelligenceRecord[]>([]);
  useEffect(() => {
    api.savedRecords().then((r) => setItems(r.items));
  }, []);
  return (
    <div className="space-y-5">
      <PageHeader eyebrow="Personal Workspace" title={title} description="Bookmarked intelligence findings and private analyst watchlist notes." />
      {items.length === 0 ? (
        <div className="glass-panel rounded-2xl p-10 text-center space-y-2">
          <Bookmark className="w-8 h-8 mx-auto opacity-45" style={{ color: 'var(--accent)' }} />
          <div className="font-display text-base">No saved records yet</div>
          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>Open the Intelligence Center and click the bookmark icon on any record to save it here.</p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {items.map((r) => (
            <div key={r.id} className="glass-panel rounded-2xl p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs" style={{ color: 'var(--accent)' }}>{r.record_code}</span>
                <RiskBadge category={r.risk_category} score={r.risk_score} />
              </div>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>{r.redacted_text}</p>
              <div className="text-[10px] font-mono" style={{ color: 'var(--text-muted)' }}>Collection: {r.collection_name || 'Priority Watchlist'}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function ReportsPage() {
  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Privacy-Safe Intelligence Exports"
        title="Reports"
        description="Export redacted aggregate intelligence in CSV, JSON, or printable PDF format. Protected raw PII is never exported."
      />
      <div className="grid md:grid-cols-3 gap-5">
        {[
          { fmt: 'CSV Dataset', desc: 'Spreadsheet-compatible redacted records, risk scores, corridor metadata, and SHA-256 hashes.', href: api.exportUrl('csv') },
          { fmt: 'JSON Intelligence Pack', desc: 'Full structured output including triggered indicators, model version, and confidence metadata.', href: api.exportUrl('json') },
          { fmt: 'Printable PDF Summary', desc: 'Use browser print-to-PDF to archive the formatted briefing with investigator attribution.', action: () => window.print() },
        ].map((card) => (
          <div key={card.fmt} className="glass-panel rounded-2xl p-5 flex flex-col justify-between gap-4">
            <div>
              <h3 className="font-display text-lg font-semibold">{card.fmt}</h3>
              <p className="text-xs mt-1.5" style={{ color: 'var(--text-secondary)' }}>{card.desc}</p>
            </div>
            {card.href ? (
              <a href={card.href} target="_blank" rel="noreferrer" className="aegis-btn-primary rounded-xl px-4 py-2 text-xs inline-flex items-center justify-center gap-2">
                <Download className="w-3.5 h-3.5" /> Export {card.fmt.split(' ')[0]}
              </a>
            ) : (
              <button onClick={card.action} className="aegis-btn-ghost rounded-xl px-4 py-2 text-xs inline-flex items-center justify-center gap-2">
                <Download className="w-3.5 h-3.5" /> Print / Save PDF
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export function NotificationsPage() {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const load = () => api.notifications().then((r) => setItems(r.items));
  useEffect(() => { load(); }, []);
  return (
    <div className="space-y-5">
      <PageHeader eyebrow="System Alerts" title="Notifications" description="Corridor anomaly updates, perceptual match alerts, and evaluation confirmations." />
      <div className="space-y-3">
        {items.map((n) => (
          <div key={n.id} className="glass-panel rounded-2xl p-4 flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <Bell className="w-4 h-4 mt-0.5 shrink-0" style={{ color: n.is_read ? 'var(--text-muted)' : 'var(--accent)' }} />
              <div>
                <div className="text-sm font-medium">{n.title}</div>
                <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>{n.message}</p>
              </div>
            </div>
            {!n.is_read && (
              <button onClick={async () => { await api.markNotificationRead(n.id); load(); }} className="aegis-btn-ghost rounded-lg px-2.5 py-1 text-[11px] shrink-0">
                Mark read
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export function ActivityHistoryPage() {
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  useEffect(() => { api.audit().then((r) => setLogs(r.items)); }, []);
  return (
    <div className="space-y-5">
      <PageHeader eyebrow="Immutable Append-Only Ledger" title="Activity History" description="Audit trail recording screenings, case mutations, profile updates, and report exports." />
      <div className="glass-panel rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
                <th className="p-3.5">Action</th>
                <th className="p-3.5">Actor</th>
                <th className="p-3.5">Resource</th>
                <th className="p-3.5">Timestamp</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((l) => (
                <tr key={l.id} className="border-b last:border-0" style={{ borderColor: 'var(--border-subtle)' }}>
                  <td className="p-3.5 font-mono" style={{ color: 'var(--accent)' }}>{l.action}</td>
                  <td className="p-3.5">{l.actor_email} <span className="opacity-60">({l.actor_role})</span></td>
                  <td className="p-3.5 font-mono">{l.resource_type} {l.resource_id}</td>
                  <td className="p-3.5" style={{ color: 'var(--text-muted)' }}>{new Date(l.created_at).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function SettingsSecurityPage({ section = 'settings' }: { section?: 'settings' | 'security' }) {
  const { user, updateLocalUser } = useAuth();
  const { theme, setTheme } = useTheme();
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [org, setOrg] = useState(user?.organization || '');
  const [designation, setDesignation] = useState(user?.designation || '');
  const [mfa, setMfa] = useState(Boolean(user?.mfa_enabled));
  const [saved, setSaved] = useState(false);

  const onSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const updated = await api.updateProfile({ full_name: fullName, organization: org, designation, mfa_enabled: mfa, theme_preference: theme }, user?.email);
    updateLocalUser(updated);
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Workspace Preferences & Access Control"
        title={section === 'security' ? 'Security & Access' : 'Settings'}
        description="Manage profile details, MFA enrollment status, visual themes, and RBAC workspace defaults."
      />
      <form onSubmit={onSave} className="glass-panel rounded-2xl p-6 space-y-5 max-w-3xl">
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs mb-1" style={{ color: 'var(--text-secondary)' }}>Full Name</label>
            <input value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full aegis-input rounded-xl px-3.5 py-2.5 text-sm" />
          </div>
          <div>
            <label className="block text-xs mb-1" style={{ color: 'var(--text-secondary)' }}>Organization</label>
            <input value={org} onChange={(e) => setOrg(e.target.value)} className="w-full aegis-input rounded-xl px-3.5 py-2.5 text-sm" />
          </div>
          <div>
            <label className="block text-xs mb-1" style={{ color: 'var(--text-secondary)' }}>Designation</label>
            <input value={designation} onChange={(e) => setDesignation(e.target.value)} className="w-full aegis-input rounded-xl px-3.5 py-2.5 text-sm" />
          </div>
          <div>
            <label className="block text-xs mb-1" style={{ color: 'var(--text-secondary)' }}>Assigned Role (RBAC)</label>
            <input readOnly value={user?.role || 'Lead Analyst'} className="w-full aegis-input rounded-xl px-3.5 py-2.5 text-sm opacity-75 font-mono" />
          </div>
        </div>

        <label className="flex items-center justify-between p-4 rounded-xl cursor-pointer" style={{ background: 'var(--bg-surface-hover)' }}>
          <div className="flex items-center gap-3">
            <Lock className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            <div>
              <div className="text-sm font-medium">Require TOTP Two-Factor Authentication</div>
              <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>Enforced via Supabase MFA factor when connected.</div>
            </div>
          </div>
          <input type="checkbox" checked={mfa} onChange={(e) => setMfa(e.target.checked)} />
        </label>

        <div>
          <div className="text-xs font-medium mb-2" style={{ color: 'var(--text-secondary)' }}>Visual Theme Identity</div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {THEMES.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTheme(t.id)}
                className="rounded-xl p-2.5 text-left transition-all"
                style={{
                  background: theme === t.id ? 'var(--accent-soft)' : 'var(--bg-input)',
                  border: `1px solid ${theme === t.id ? 'var(--border-strong)' : 'var(--border-subtle)'}`,
                }}
              >
                <div className="w-4 h-4 rounded-full mb-1.5" style={{ background: t.swatch }} />
                <div className="text-xs font-medium">{t.name}</div>
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button type="submit" className="aegis-btn-primary rounded-xl px-5 py-2.5 text-xs">Save Preferences</button>
          {saved && <span className="text-xs inline-flex items-center gap-1" style={{ color: 'var(--risk-low)' }}><CheckCircle2 className="w-3.5 h-3.5" /> Saved to database</span>}
        </div>
      </form>
    </div>
  );
}

export function HelpDocsPage() {
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Architecture & Ethical Boundaries" title="Help & Documentation" description="AegisRoute 3-stage defense framing and non-negotiable privacy guarantees." />
      <div className="grid md:grid-cols-3 gap-5">
        {[
          { step: 'Stage 01', title: 'Input & Privacy Gate', body: 'SHA-256 artifact hashing, EXIF/GPS metadata stripping, skin-tone face-region blur before persistent storage, and PII redaction regexes.' },
          { step: 'Stage 02', title: 'AI Screening (DL + ML)', body: 'Multilingual NLP coercion scoring (EN/UR/Roman Urdu), perceptual dHash similarity matching, error-level forgery + Grad-CAM hook, and tabular risk fusion.' },
          { step: 'Stage 03', title: 'Link Graph', body: 'Neo4j-compatible Cypher schema connecting masked Phones, Handles, PaymentTags, Corridors, ListingClusters, and ImageHashes.' },
        ].map((s) => (
          <div key={s.step} className="glass-panel rounded-2xl p-5 space-y-2">
            <div className="text-[11px] font-mono uppercase tracking-[0.18em]" style={{ color: 'var(--accent)' }}>{s.step}</div>
            <h3 className="font-display text-lg font-semibold flex items-center gap-2"><BookOpen className="w-4 h-4 opacity-70" /> {s.title}</h3>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{s.body}</p>
          </div>
        ))}
      </div>
      <div className="glass-panel rounded-2xl p-5 flex items-start gap-3">
        <ShieldCheck className="w-5 h-5 mt-0.5 shrink-0" style={{ color: 'var(--risk-low)' }} />
        <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
          <strong>Explicit Boundaries:</strong> Passive OSINT screening only. Zero automated DMs, zero sting chats, zero explicit media/CSAM ingestion, zero live FIA/police database claims, and zero automated legal verdicts.
        </p>
      </div>
    </div>
  );
}
