import React, { useEffect, useMemo, useState } from 'react';
import { Search, Bookmark, Plus, Send, Share2, Layers, Building2, X } from 'lucide-react';
import { api } from '../../services/api';
import type { GraphEdge, GraphNode, IntelligenceRecord, Investigation, RiskCluster } from '../../types';
import { LoadingPanel, PageHeader, RiskBadge } from '../../components/shared/Primitives';

export function IntelligenceCenterPage() {
  const [items, setItems] = useState<IntelligenceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [risk, setRisk] = useState('All');
  const [corridor, setCorridor] = useState('All');
  const [selected, setSelected] = useState<IntelligenceRecord | null>(null);
  const [toast, setToast] = useState('');

  const load = () => {
    setLoading(true);
    api.intelligence({ search, risk_category: risk, corridor })
      .then((res) => setItems(res.items))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, [risk, corridor]);

  const onSave = async (id: string) => {
    await api.saveRecord(id, { collection_name: 'Priority Watchlist', private_note: 'Bookmarked from Intelligence Center' });
    setToast('Record saved to Priority Watchlist.');
    setTimeout(() => setToast(''), 2500);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Privacy-Redacted Artifact Repository"
        title="Intelligence Center"
        description="Search and filter processed screening artifacts. Raw personal phone numbers, CNICs, and identities are redacted at ingestion."
      />

      {toast && <div className="rounded-xl px-4 py-2 text-xs" style={{ background: 'var(--accent-soft)', color: 'var(--accent-strong)' }}>{toast}</div>}

      <div className="glass-panel rounded-2xl p-4 flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 absolute left-3 top-2.5 opacity-50" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && load()}
            placeholder="Search redacted text, code, hub..."
            className="w-full aegis-input rounded-xl pl-9 pr-3 py-2 text-xs"
          />
        </div>
        <select value={risk} onChange={(e) => setRisk(e.target.value)} className="aegis-input rounded-xl px-3 py-2 text-xs">
          {['All', 'High', 'Elevated', 'Moderate', 'Low'].map((v) => <option key={v} value={v}>Risk: {v}</option>)}
        </select>
        <select value={corridor} onChange={(e) => setCorridor(e.target.value)} className="aegis-input rounded-xl px-3 py-2 text-xs">
          {['All', 'PK-GULF', 'PK-EU', 'PK-SEA', 'PK-DOMESTIC'].map((v) => <option key={v} value={v}>Corridor: {v}</option>)}
        </select>
        <button onClick={load} className="aegis-btn-primary rounded-xl px-4 py-2 text-xs">Apply</button>
      </div>

      {loading ? <LoadingPanel /> : (
        <div className="glass-panel rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
                  <th className="p-3.5">Code</th>
                  <th className="p-3.5">Category</th>
                  <th className="p-3.5">Corridor / Hub</th>
                  <th className="p-3.5">Risk</th>
                  <th className="p-3.5">Redacted Snippet</th>
                  <th className="p-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((rec) => (
                  <tr key={rec.id} className="border-b last:border-0 hover:bg-white/[0.02]" style={{ borderColor: 'var(--border-subtle)' }}>
                    <td className="p-3.5 font-mono" style={{ color: 'var(--accent)' }}>{rec.record_code}</td>
                    <td className="p-3.5 capitalize">{rec.category.replace(/_/g, ' ')}</td>
                    <td className="p-3.5">{rec.corridor} • {rec.city_hub}</td>
                    <td className="p-3.5"><RiskBadge category={rec.risk_category} score={rec.risk_score} /></td>
                    <td className="p-3.5 max-w-[320px] truncate" style={{ color: 'var(--text-secondary)' }}>{rec.redacted_text}</td>
                    <td className="p-3.5 text-right whitespace-nowrap space-x-2">
                      <button onClick={() => setSelected(rec)} className="aegis-btn-ghost rounded-lg px-2.5 py-1 text-[11px]">Inspect</button>
                      <button onClick={() => onSave(rec.id)} className="aegis-btn-ghost rounded-lg p-1.5" title="Bookmark record">
                        <Bookmark className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {selected && (
        <div className="fixed inset-0 bg-black/65 z-50 flex items-center justify-center p-4" onClick={() => setSelected(null)}>
          <div className="glass-panel rounded-3xl p-6 max-w-2xl w-full max-h-[85vh] overflow-y-auto space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-xs font-mono" style={{ color: 'var(--accent)' }}>{selected.record_code}</div>
                <h2 className="font-display text-xl font-semibold mt-0.5 capitalize">{selected.category.replace(/_/g, ' ')}</h2>
              </div>
              <button onClick={() => setSelected(null)} className="aegis-btn-ghost rounded-lg p-1.5"><X className="w-4 h-4" /></button>
            </div>
            <div className="flex flex-wrap gap-2 items-center">
              <RiskBadge category={selected.risk_category} score={selected.risk_score} />
              <span className="text-xs font-mono px-2.5 py-0.5 rounded-full" style={{ background: 'var(--bg-surface-hover)' }}>{selected.corridor}</span>
              <span className="text-xs font-mono px-2.5 py-0.5 rounded-full" style={{ background: 'var(--bg-surface-hover)' }}>{selected.city_hub}</span>
            </div>
            <div className="rounded-xl p-3.5 text-xs font-mono leading-relaxed" style={{ background: 'var(--bg-input)', border: '1px solid var(--border-subtle)' }}>
              {selected.redacted_text}
            </div>
            <div className="text-[11px] font-mono break-all" style={{ color: 'var(--text-muted)' }}>
              SHA-256: {selected.artifact_sha256}
              {selected.perceptual_hash ? ` | pHash: ${selected.perceptual_hash}` : ''}
            </div>
            <div className="space-y-1.5">
              <div className="text-xs font-medium">Triggered Indicators</div>
              {selected.triggered_indicators.length === 0 ? (
                <div className="text-xs" style={{ color: 'var(--text-muted)' }}>No high-risk coercion indicators detected.</div>
              ) : selected.triggered_indicators.map((ind) => (
                <div key={ind.code} className="text-xs rounded-xl p-2.5" style={{ background: 'var(--bg-surface-hover)' }}>
                  <span className="font-medium">{ind.label}</span> — <span style={{ color: 'var(--text-secondary)' }}>{ind.explanation}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function InvestigationsPage({ mineOnly = false }: { mineOnly?: boolean }) {
  const [items, setItems] = useState<Investigation[]>([]);
  const [loading, setLoading] = useState(true);
  const [showNew, setShowNew] = useState(false);
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [corridor, setCorridor] = useState('PK-GULF');
  const [priority, setPriority] = useState('Medium');
  const [noteById, setNoteById] = useState<Record<string, string>>({});

  const load = () => {
    setLoading(true);
    api.investigations().then((r) => setItems(r.items)).finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.createInvestigation({ title, summary, corridor, priority });
    setTitle('');
    setSummary('');
    setShowNew(false);
    load();
  };

  const updateStatus = async (id: string, status: string) => {
    await api.updateInvestigation(id, { status });
    load();
  };

  const addObservation = async (id: string) => {
    const note = (noteById[id] || '').trim();
    if (!note) return;
    await api.updateInvestigation(id, { observation: note });
    setNoteById((prev) => ({ ...prev, [id]: '' }));
    load();
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Compartmentalized Case Management"
        title={mineOnly ? 'My Investigations' : 'Investigations'}
        description="Manage persistent case records, track status transitions, and append structured analyst observations."
        actions={
          <button onClick={() => setShowNew((s) => !s)} className="aegis-btn-primary rounded-xl px-4 py-2 text-xs inline-flex items-center gap-1.5">
            <Plus className="w-3.5 h-3.5" /> New Investigation
          </button>
        }
      />

      {showNew && (
        <form onSubmit={create} className="glass-panel rounded-2xl p-5 space-y-3">
          <div className="grid md:grid-cols-3 gap-3">
            <input required placeholder="Case title" value={title} onChange={(e) => setTitle(e.target.value)} className="md:col-span-2 aegis-input rounded-xl px-3.5 py-2 text-sm" />
            <div className="grid grid-cols-2 gap-2">
              <select value={corridor} onChange={(e) => setCorridor(e.target.value)} className="aegis-input rounded-xl px-2.5 py-2 text-xs">
                <option value="PK-GULF">PK-GULF</option>
                <option value="PK-EU">PK-EU</option>
                <option value="PK-SEA">PK-SEA</option>
                <option value="PK-DOMESTIC">PK-DOMESTIC</option>
              </select>
              <select value={priority} onChange={(e) => setPriority(e.target.value)} className="aegis-input rounded-xl px-2.5 py-2 text-xs">
                {['Low', 'Medium', 'High', 'Critical'].map((p) => <option key={p}>{p}</option>)}
              </select>
            </div>
          </div>
          <textarea required rows={3} placeholder="Case scope and passive monitoring summary..." value={summary} onChange={(e) => setSummary(e.target.value)} className="w-full aegis-input rounded-xl p-3 text-sm" />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowNew(false)} className="aegis-btn-ghost rounded-xl px-3.5 py-1.5 text-xs">Cancel</button>
            <button type="submit" className="aegis-btn-primary rounded-xl px-4 py-1.5 text-xs">Create Case</button>
          </div>
        </form>
      )}

      {loading ? <LoadingPanel /> : (
        <div className="grid gap-4">
          {items.map((inv) => (
            <div key={inv.id} className="glass-panel rounded-2xl p-5 space-y-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div>
                  <div className="text-[11px] font-mono" style={{ color: 'var(--accent)' }}>{inv.case_code} • {inv.corridor} • Priority: {inv.priority}</div>
                  <h3 className="font-display text-lg font-semibold mt-0.5">{inv.title}</h3>
                  <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>{inv.summary}</p>
                </div>
                <select value={inv.status} onChange={(e) => updateStatus(inv.id, e.target.value)} className="aegis-input rounded-xl px-3 py-2 text-xs shrink-0">
                  {['Open', 'Under Review', 'Escalated', 'Resolved', 'Archived'].map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div className="space-y-2 border-t pt-3" style={{ borderColor: 'var(--border-subtle)' }}>
                {inv.observations.map((o, i) => (
                  <div key={i} className="text-xs rounded-xl px-3 py-2" style={{ background: 'var(--bg-surface-hover)' }}>
                    <span className="font-medium">{o.author}:</span> <span style={{ color: 'var(--text-secondary)' }}>{o.note}</span>
                  </div>
                ))}
                <div className="flex gap-2">
                  <input
                    value={noteById[inv.id] || ''}
                    onChange={(e) => setNoteById((p) => ({ ...p, [inv.id]: e.target.value }))}
                    placeholder="Add structured analyst observation..."
                    className="flex-1 aegis-input rounded-xl px-3 py-2 text-xs"
                  />
                  <button onClick={() => addObservation(inv.id)} className="aegis-btn-ghost rounded-xl px-3 py-2 text-xs inline-flex items-center gap-1">
                    <Send className="w-3.5 h-3.5" /> Add
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const NODE_COLORS: Record<string, string> = {
  ListingCluster: '#38bdf8',
  Corridor: '#34d399',
  Phone: '#fb7185',
  Handle: '#f59e0b',
  PaymentTag: '#fb923c',
  ImageHash: '#a78bfa',
  AgencyClaim: '#60a5fa',
};

export function EntityIntelligencePage() {
  const [nodes, setNodes] = useState<GraphNode[]>([]);
  const [edges, setEdges] = useState<GraphEdge[]>([]);
  const [mode, setMode] = useState('');
  const [filterType, setFilterType] = useState('All');
  const [selected, setSelected] = useState<GraphNode | null>(null);

  useEffect(() => {
    api.graph(filterType).then((res) => {
      setNodes(res.nodes);
      setEdges(res.edges);
      setMode(res.backend_mode);
      if (res.nodes.length > 0) setSelected(res.nodes[0]);
    });
  }, [filterType]);

  const positioned = useMemo(() => {
    const cx = 390;
    const cy = 230;
    const rx = 290;
    const ry = 175;
    return nodes.slice(0, 32).map((n, idx, arr) => {
      const angle = (idx / Math.max(1, arr.length)) * Math.PI * 2;
      const ring = n.type === 'Corridor' ? 0.35 : n.type === 'ListingCluster' ? 0.68 : 1.0;
      return {
        ...n,
        x: cx + Math.cos(angle) * rx * ring,
        y: cy + Math.sin(angle) * ry * ring,
      };
    });
  }, [nodes]);

  const posMap = useMemo(() => Object.fromEntries(positioned.map((n) => [n.id, n])), [positioned]);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={`Stage 3 Link Graph • ${mode.replace(/_/g, ' ')}`}
        title="Entity Intelligence"
        description="Interactive graph exploring masked Phones, Handles, PaymentTags, Corridors, ListingClusters, and ImageHashes."
        actions={
          <select value={filterType} onChange={(e) => setFilterType(e.target.value)} className="aegis-input rounded-xl px-3 py-2 text-xs">
            {['All', 'ListingCluster', 'Corridor', 'Phone', 'Handle', 'PaymentTag', 'ImageHash'].map((t) => <option key={t} value={t}>Type: {t}</option>)}
          </select>
        }
      />

      <div className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 glass-panel rounded-2xl p-4 overflow-hidden">
          <svg viewBox="0 0 780 460" className="w-full h-[420px]">
            {edges.map((e, i) => {
              const s = posMap[e.source];
              const t = posMap[e.target];
              if (!s || !t) return null;
              return (
                <line
                  key={i}
                  x1={s.x}
                  y1={s.y}
                  x2={t.x}
                  y2={t.y}
                  stroke="rgba(148,179,214,0.22)"
                  strokeWidth={selected && (selected.id === e.source || selected.id === e.target) ? 2 : 1}
                />
              );
            })}
            {positioned.map((n) => {
              const col = NODE_COLORS[n.type] || '#38bdf8';
              const isSel = selected?.id === n.id;
              return (
                <g key={n.id} onClick={() => setSelected(n)} style={{ cursor: 'pointer' }}>
                  <circle cx={n.x} cy={n.y} r={isSel ? 13 : 9} fill={col} fillOpacity={isSel ? 0.95 : 0.72} stroke="#06080d" strokeWidth={2} />
                  <text x={n.x} y={n.y + 21} textAnchor="middle" fill="#cbd5e1" fontSize="9" fontFamily="JetBrains Mono, monospace">
                    {n.label.slice(0, 12)}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        <div className="lg:col-span-4 glass-panel rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2 font-display font-semibold text-base">
            <Share2 className="w-4 h-4" style={{ color: 'var(--accent)' }} /> Node Inspector
          </div>
          {selected ? (
            <div className="space-y-3 text-xs">
              <div className="p-3 rounded-xl space-y-1" style={{ background: 'var(--bg-surface-hover)' }}>
                <div className="font-mono text-[10px] uppercase" style={{ color: NODE_COLORS[selected.type] }}>{selected.type}</div>
                <div className="font-display text-lg font-semibold">{selected.label}</div>
                <div className="pt-1"><RiskBadge category={selected.risk_category} score={selected.risk_score} /></div>
              </div>
              <div className="text-[11px] font-mono break-all" style={{ color: 'var(--text-muted)' }}>ID: {selected.id}</div>
              <div>
                <div className="font-medium mb-1.5">Connected Relationships</div>
                <div className="space-y-1.5 max-h-48 overflow-y-auto">
                  {edges.filter((e) => e.source === selected.id || e.target === selected.id).map((e, idx) => (
                    <div key={idx} className="rounded-lg px-2.5 py-1.5 font-mono text-[10px]" style={{ background: 'var(--bg-input)' }}>
                      {e.relation} → {e.source === selected.id ? e.target : e.source}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Click any graph node to inspect masked relationships.</p>
          )}
        </div>
      </div>
    </div>
  );
}

export function RiskClustersPage() {
  const [clusters, setClusters] = useState<RiskCluster[]>([]);
  const [note, setNote] = useState('');

  useEffect(() => {
    api.clusters().then((r) => {
      setClusters(r.items);
      setNote(r.note);
    });
  }, []);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Pattern & Provenance Clustering"
        title="Risk Clusters"
        description={note || 'Grouped listing templates, recycled images, and co-occurring masked identifiers.'}
      />
      <div className="grid md:grid-cols-2 gap-5">
        {clusters.map((c) => (
          <div key={c.id} className="glass-panel rounded-2xl p-5 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-[11px] font-mono" style={{ color: 'var(--accent)' }}>{c.cluster_code} • {c.corridor}</div>
                <h3 className="font-display text-lg font-semibold mt-0.5 flex items-center gap-2"><Layers className="w-4 h-4 opacity-70" /> {c.title}</h3>
              </div>
              <RiskBadge category={c.risk_category} />
            </div>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{c.provenance_summary}</p>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {c.shared_identifiers.map((sid) => (
                <span key={sid} className="font-mono text-[10px] px-2 py-0.5 rounded-lg" style={{ background: 'var(--bg-input)', border: '1px solid var(--border-subtle)' }}>{sid}</span>
              ))}
            </div>
            <div className="flex justify-between text-[11px] pt-2 border-t" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
              <span>Members: {c.member_count}</span>
              <span>Confidence: {(c.confidence * 100).toFixed(0)}%</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AccommodationIntelPage() {
  const [items, setItems] = useState<IntelligenceRecord[]>([]);
  const [pairs, setPairs] = useState<{ source: string; target: string; similarity: number }[]>([]);

  useEffect(() => {
    api.accommodation().then((r) => {
      setItems(r.items);
      setPairs(r.similarity_pairs);
    });
  }, []);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Perceptual Hash & Pricing Anomaly Screening"
        title="Accommodation Intelligence"
        description="Detects recycled hostel, room, and PG listings with anomalous below-market pricing and blind deposit requests."
      />
      <div className="grid md:grid-cols-2 gap-4">
        {items.map((rec) => (
          <div key={rec.id} className="glass-panel rounded-2xl p-5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs flex items-center gap-1.5" style={{ color: 'var(--accent)' }}><Building2 className="w-3.5 h-3.5" /> {rec.record_code} • {rec.city_hub}</span>
              <RiskBadge category={rec.risk_category} score={rec.risk_score} />
            </div>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{rec.redacted_text}</p>
            <div className="text-[10px] font-mono" style={{ color: 'var(--text-muted)' }}>
              pHash: {rec.perceptual_hash || 'text-only'} | Forgery Score: {rec.forgery_score}
            </div>
          </div>
        ))}
      </div>

      {pairs.length > 0 && (
        <div className="glass-panel rounded-2xl p-5 space-y-2">
          <h3 className="font-display text-base font-semibold">Perceptual Hash Similarity Matches</h3>
          {pairs.map((p, i) => (
            <div key={i} className="flex items-center justify-between text-xs py-2 border-b last:border-0" style={{ borderColor: 'var(--border-subtle)' }}>
              <span className="font-mono">{p.source} ↔ {p.target}</span>
              <span className="font-mono font-semibold" style={{ color: p.similarity > 0.7 ? 'var(--risk-elevated)' : 'var(--accent)' }}>
                {(p.similarity * 100).toFixed(1)}% match
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
