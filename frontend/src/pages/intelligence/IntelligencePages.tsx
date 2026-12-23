import React, { useEffect, useState } from 'react';
import { Bookmark, Building2, Layers, Network, Plus, Search, Send } from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import type { GraphEdge, GraphNode, IntelligenceRecord, Investigation, RiskCluster } from '../../types';
import { EmptyState, PageHeader, RiskBadge, ServiceOfflineState } from '../../components/shared/Primitives';
import { IntelligenceNetworkScene } from '../../components/three/AegisScenes';

export function IntelligenceCenterPage() {
  const { user } = useAuth();
  const [items, setItems] = useState<IntelligenceRecord[]>([]);
  const [search, setSearch] = useState('');
  const [riskCategory, setRiskCategory] = useState('All');
  const [corridor, setCorridor] = useState('All');
  const [selected, setSelected] = useState<IntelligenceRecord | null>(null);
  const [err, setErr] = useState('');
  const [savedNotice, setSavedNotice] = useState('');

  const load = () => {
    api
      .intelligence({ search, risk_category: riskCategory, corridor })
      .then((r) => {
        setItems(r.items);
        if (!selected && r.items.length > 0) setSelected(r.items[0]);
      })
      .catch((e) => setErr(e instanceof Error ? e.message : 'Failed to load intelligence'));
  };

  useEffect(() => {
    load();
  }, [riskCategory, corridor]);

  if (err) {
    return (
      <div className="space-y-4">
        <div className="glass-panel rounded-2xl p-5 border border-rose-500/40 bg-rose-500/10">
          <div className="font-mono text-xs font-bold text-rose-300 uppercase">HTTP 503 · Neo4j Entity Graph Offline</div>
          <div className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>{err}</div>
        </div>
        <ServiceOfflineState error={err} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="PRIVATE INTELLIGENCE CORPUS"
        title="Intelligence Center"
        subtitle="Your personal repository of privacy-redacted artifacts. Strictly isolated to your account."
      />

      <div className="glass-panel rounded-2xl p-4 flex flex-wrap items-center gap-3">
        <div className="flex-1 min-w-[220px] relative">
          <Search className="w-4 h-4 absolute left-3 top-3" style={{ color: 'var(--text-muted)' }} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && load()}
            placeholder="Search record code, hub, or redacted text..."
            className="w-full aegis-input rounded-xl pl-9 pr-3 py-2 text-sm"
          />
        </div>
        <select value={riskCategory} onChange={(e) => setRiskCategory(e.target.value)} className="aegis-input rounded-xl px-3 py-2 text-sm">
          <option value="All">All Risks</option>
          <option value="High">High</option>
          <option value="Elevated">Elevated</option>
          <option value="Moderate">Moderate</option>
          <option value="Low">Low</option>
        </select>
        <select value={corridor} onChange={(e) => setCorridor(e.target.value)} className="aegis-input rounded-xl px-3 py-2 text-sm">
          <option value="All">All Corridors</option>
          <option value="PK-GULF">PK-GULF</option>
          <option value="PK-EU">PK-EU</option>
          <option value="PK-SEA">PK-SEA</option>
          <option value="PK-DOMESTIC">PK-DOMESTIC</option>
        </select>
        <button type="button" onClick={load} className="aegis-btn-primary px-4 py-2 rounded-xl text-xs">
          Filter
        </button>
      </div>

      {items.length === 0 ? (
        <EmptyState title="No Matching Records" description="Adjust filters or submit a new artifact in Pre-Check." />
      ) : (
        <div className="grid lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 space-y-2.5">
            {items.map((rec) => {
              const active = selected?.id === rec.id;
              return (
                <button
                  key={rec.id}
                  type="button"
                  onClick={() => setSelected(rec)}
                  className="w-full text-left p-4 rounded-2xl transition-all glass-panel"
                  style={{
                    borderColor: active ? 'var(--border-strong)' : 'var(--border-subtle)',
                    background: active ? 'var(--bg-surface-hover)' : 'var(--bg-surface)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-xs font-semibold" style={{ color: 'var(--accent)' }}>
                        {rec.record_code}
                      </span>
                      <span className="text-[11px] font-mono" style={{ color: 'var(--text-muted)' }}>
                        {rec.corridor} · {rec.city_hub} · {rec.language.toUpperCase()}
                      </span>
                    </div>
                    <RiskBadge category={rec.risk_category} score={rec.risk_score} />
                  </div>
                  <p className="text-xs line-clamp-2" style={{ color: 'var(--text-secondary)' }}>
                    {rec.redacted_text}
                  </p>
                  <div className="mt-2 text-[10px] font-mono" style={{ color: 'var(--text-muted)' }}>
                    Submitted by: {rec.submitted_by_name || 'Workspace Analyst'}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-5">
            {selected && (
              <div className="sticky top-20 glass-panel-elevated rounded-3xl p-6 space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-mono text-xs" style={{ color: 'var(--accent)' }}>
                      {selected.record_code}
                    </div>
                    <div className="font-display text-lg font-bold">{selected.category.replace(/_/g, ' ')}</div>
                    <div className="text-[11px] font-mono mt-0.5" style={{ color: 'var(--text-muted)' }}>
                      Owner: {selected.submitted_by_name || 'Workspace Analyst'}
                    </div>
                  </div>
                  <RiskBadge category={selected.risk_category} score={selected.risk_score} />
                </div>

                <div className="p-3.5 rounded-2xl text-xs leading-relaxed" style={{ background: 'var(--bg-input)', color: 'var(--text-secondary)' }}>
                  {selected.redacted_text}
                </div>

                <div className="text-[11px] font-mono break-all" style={{ color: 'var(--text-muted)' }}>
                  SHA-256: {selected.artifact_sha256}
                </div>

                {selected.triggered_indicators.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[10px] font-mono uppercase" style={{ color: 'var(--text-muted)' }}>
                      Indicators
                    </div>
                    {selected.triggered_indicators.map((ind) => (
                      <div key={ind.code} className="p-2.5 rounded-xl text-xs" style={{ background: 'var(--bg-input)' }}>
                        <div className="font-semibold">{ind.label}</div>
                        <div style={{ color: 'var(--text-secondary)' }}>{ind.explanation}</div>
                      </div>
                    ))}
                  </div>
                )}

                <button
                  type="button"
                  onClick={async () => {
                    if (!user) return;
                    await api.saveRecord(selected.id, { user_id: user.id, collection_name: 'Priority Watchlist' });
                    setSavedNotice(`Saved ${selected.record_code} to your watchlist.`);
                    setTimeout(() => setSavedNotice(''), 2500);
                  }}
                  className="w-full aegis-btn-primary rounded-xl py-2.5 text-xs flex items-center justify-center gap-2"
                >
                  <Bookmark className="w-3.5 h-3.5" /> Save to Watchlist
                </button>
                {savedNotice && (
                  <div className="text-xs text-center" style={{ color: 'var(--risk-low)' }}>
                    {savedNotice}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function InvestigationsPage({ mineOnly = false }: { mineOnly?: boolean }) {
  const { user } = useAuth();
  const [items, setItems] = useState<Investigation[]>([]);
  const [statusFilter, setStatusFilter] = useState('All');
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [corridor, setCorridor] = useState('PK-GULF');
  const [priority, setPriority] = useState('High');
  const [noteById, setNoteById] = useState<Record<string, string>>({});
  const [err, setErr] = useState('');

  const load = () => {
    api
      .investigations(statusFilter)
      .then((r) => {
        const list = mineOnly && user ? r.items.filter((i) => i.owner_id === user.id) : r.items;
        setItems(list);
      })
      .catch((e) => setErr(e instanceof Error ? e.message : 'Failed to load investigations'));
  };

  useEffect(() => {
    load();
  }, [statusFilter, mineOnly]);

  if (err) {
    return (
      <div className="space-y-4">
        <div className="glass-panel rounded-2xl p-5 border border-rose-500/40 bg-rose-500/10">
          <div className="font-mono text-xs font-bold text-rose-300 uppercase">HTTP 503 · Neo4j Entity Graph Offline</div>
          <div className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>{err}</div>
        </div>
        <ServiceOfflineState error={err} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="PRIVATE CASEWORK"
        title={mineOnly ? 'My Investigations' : 'Investigations'}
        subtitle="Your private case records and append-only observation logs, isolated from other users."
      />

      <div className="grid lg:grid-cols-12 gap-6">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await api.createInvestigation({ title, summary, corridor, priority });
            setTitle('');
            setSummary('');
            load();
          }}
          className="lg:col-span-4 glass-panel rounded-3xl p-5 space-y-3 h-fit"
        >
          <div className="font-display text-base font-semibold">Open New Case</div>
          <input
            required
            placeholder="Case title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full aegis-input rounded-xl px-3 py-2 text-sm"
          />
          <textarea
            required
            rows={3}
            placeholder="Investigation summary..."
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            className="w-full aegis-input rounded-xl px-3 py-2 text-sm"
          />
          <div className="grid grid-cols-2 gap-2">
            <select value={corridor} onChange={(e) => setCorridor(e.target.value)} className="aegis-input rounded-xl px-2.5 py-2 text-xs">
              <option value="PK-GULF">PK-GULF</option>
              <option value="PK-EU">PK-EU</option>
              <option value="PK-SEA">PK-SEA</option>
              <option value="PK-DOMESTIC">PK-DOMESTIC</option>
            </select>
            <select value={priority} onChange={(e) => setPriority(e.target.value)} className="aegis-input rounded-xl px-2.5 py-2 text-xs">
              <option value="Low">Low</option>
              <option value="Medium">Medium</option>
              <option value="High">High</option>
              <option value="Critical">Critical</option>
            </select>
          </div>
          <button type="submit" className="w-full aegis-btn-primary rounded-xl py-2.5 text-xs flex items-center justify-center gap-1.5">
            <Plus className="w-3.5 h-3.5" /> Create Case
          </button>
        </form>

        <div className="lg:col-span-8 space-y-4">
          <div className="flex items-center gap-2 flex-wrap">
            {['All', 'Open', 'Under Review', 'Escalated', 'Resolved'].map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStatusFilter(s)}
                className="px-3 py-1.5 rounded-xl text-xs font-mono"
                style={{
                  background: statusFilter === s ? 'var(--accent-soft)' : 'var(--bg-surface)',
                  color: statusFilter === s ? 'var(--accent-strong)' : 'var(--text-secondary)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                {s}
              </button>
            ))}
          </div>

          {items.length === 0 ? (
            <EmptyState title="No Investigations Found" description="Create a new investigation or adjust the status filter." />
          ) : (
            items.map((inv) => (
              <div key={inv.id} className="glass-panel rounded-3xl p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold" style={{ color: 'var(--accent)' }}>
                        {inv.case_code}
                      </span>
                      <span className="text-[11px] font-mono" style={{ color: 'var(--text-muted)' }}>
                        {inv.corridor} · Priority: {inv.priority}
                      </span>
                    </div>
                    <h3 className="font-display text-lg font-semibold mt-0.5">{inv.title}</h3>
                    <div className="text-[11px] font-mono" style={{ color: 'var(--text-muted)' }}>
                      Owner: {inv.owner_name || 'Workspace Analyst'}
                    </div>
                  </div>
                  <select
                    value={inv.status}
                    onChange={async (e) => {
                      await api.updateInvestigation(inv.id, { status: e.target.value, author: user?.full_name });
                      load();
                    }}
                    className="aegis-input rounded-xl px-3 py-1.5 text-xs font-mono"
                  >
                    <option value="Open">Open</option>
                    <option value="Under Review">Under Review</option>
                    <option value="Escalated">Escalated</option>
                    <option value="Resolved">Resolved</option>
                    <option value="Archived">Archived</option>
                  </select>
                </div>

                <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  {inv.summary}
                </p>

                {inv.observations.length > 0 && (
                  <div className="space-y-1.5 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                    {inv.observations.map((o, idx) => (
                      <div key={idx} className="text-xs p-2.5 rounded-xl" style={{ background: 'var(--bg-input)' }}>
                        <span className="font-semibold" style={{ color: 'var(--accent)' }}>{o.author}: </span>
                        <span style={{ color: 'var(--text-secondary)' }}>{o.note}</span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex gap-2">
                  <input
                    placeholder="Append analyst observation..."
                    value={noteById[inv.id] || ''}
                    onChange={(e) => setNoteById((prev) => ({ ...prev, [inv.id]: e.target.value }))}
                    className="flex-1 aegis-input rounded-xl px-3 py-2 text-xs"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      const obs = (noteById[inv.id] || '').trim();
                      if (!obs) return;
                      await api.updateInvestigation(inv.id, { observation: obs, author: user?.full_name });
                      setNoteById((prev) => ({ ...prev, [inv.id]: '' }));
                      load();
                    }}
                    className="aegis-btn-primary px-3.5 py-2 rounded-xl text-xs inline-flex items-center gap-1"
                  >
                    <Send className="w-3.5 h-3.5" /> Log
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export function EntityIntelligencePage() {
  const [entityType, setEntityType] = useState('All');
  const [graph, setGraph] = useState<{
    backend_mode: string;
    node_count: number;
    edge_count: number;
    nodes: GraphNode[];
    edges: GraphEdge[];
  } | null>(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    api
      .graph(entityType)
      .then(setGraph)
      .catch((e) => setErr(e instanceof Error ? e.message : 'Failed to load entity graph'));
  }, [entityType]);

  if (err) {
    return (
      <div className="space-y-4">
        <div className="glass-panel rounded-2xl p-5 border border-rose-500/40 bg-rose-500/10">
          <div className="font-mono text-xs font-bold text-rose-300 uppercase">HTTP 503 · Neo4j Entity Graph Offline</div>
          <div className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>{err}</div>
        </div>
        <ServiceOfflineState error={err} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="NEO4J ENTITY GRAPH"
        title="Entity Network"
        subtitle="3D interactive topology of masked Phones, Handles, PaymentTags, AgencyClaims, Corridors, ListingClusters, and ImageHashes."
        actions={
          <select
            value={entityType}
            onChange={(e) => setEntityType(e.target.value)}
            className="aegis-input rounded-xl px-3 py-2 text-xs font-mono"
          >
            <option value="All">All Entity Types</option>
            <option value="Phone">Phone</option>
            <option value="Handle">Handle</option>
            <option value="PaymentTag">PaymentTag</option>
            <option value="AgencyClaim">AgencyClaim</option>
            <option value="Corridor">Corridor</option>
            <option value="ListingCluster">ListingCluster</option>
            <option value="ImageHash">ImageHash</option>
          </select>
        }
      />

      <div className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 glass-panel rounded-3xl p-4 h-[460px]">
          {graph ? (
            <IntelligenceNetworkScene nodes={graph.nodes} edges={graph.edges} />
          ) : (
            <div className="h-full animate-pulse rounded-2xl" style={{ background: 'var(--bg-elevated)' }} />
          )}
        </div>

        <div className="lg:col-span-4 glass-panel rounded-3xl p-5 space-y-3 max-h-[460px] overflow-y-auto">
          <div className="flex items-center justify-between">
            <span className="font-display text-base font-semibold flex items-center gap-2">
              <Network className="w-4 h-4" style={{ color: 'var(--accent)' }} /> Masked Nodes
            </span>
            <span className="text-[11px] font-mono" style={{ color: 'var(--text-muted)' }}>
              {graph?.node_count ?? 0} nodes · {graph?.edge_count ?? 0} edges
            </span>
          </div>
          {graph?.nodes.slice(0, 30).map((n) => (
            <div key={n.id} className="p-3 rounded-xl flex items-center justify-between gap-2 text-xs" style={{ background: 'var(--bg-input)' }}>
              <div className="min-w-0">
                <div className="font-mono font-semibold truncate">{n.label}</div>
                <div className="text-[10px] font-mono" style={{ color: 'var(--text-muted)' }}>{n.type}</div>
              </div>
              <RiskBadge category={n.risk_category} score={n.risk_score} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function RiskClustersPage() {
  const [clusters, setClusters] = useState<RiskCluster[]>([]);
  const [note, setNote] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    api
      .clusters()
      .then((r) => {
        setClusters(r.items);
        setNote(r.note);
      })
      .catch((e) => setErr(e instanceof Error ? e.message : 'Failed to load clusters'));
  }, []);

  if (err) {
    return (
      <div className="space-y-4">
        <div className="glass-panel rounded-2xl p-5 border border-rose-500/40 bg-rose-500/10">
          <div className="font-mono text-xs font-bold text-rose-300 uppercase">HTTP 503 · Neo4j Entity Graph Offline</div>
          <div className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>{err}</div>
        </div>
        <ServiceOfflineState error={err} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="PATTERN & REUSE DETECTION"
        title="Risk Clusters"
        subtitle={note || 'Correlated templates, recycled perceptual hashes, and shared masked identifiers.'}
      />

      {clusters.length === 0 ? (
        <EmptyState title="No Risk Clusters" description="No correlated clusters detected yet." />
      ) : (
        <div className="grid md:grid-cols-2 gap-5">
          {clusters.map((c) => (
            <div key={c.id} className="glass-panel rounded-3xl p-6 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-mono text-xs flex items-center gap-1.5" style={{ color: 'var(--accent)' }}>
                    <Layers className="w-3.5 h-3.5" /> {c.cluster_code} · {c.corridor}
                  </div>
                  <h3 className="font-display text-lg font-semibold mt-1">{c.title}</h3>
                </div>
                <RiskBadge category={c.risk_category} />
              </div>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                {c.provenance_summary}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {c.shared_identifiers.map((id) => (
                  <span key={id} className="px-2.5 py-1 rounded-full text-[11px] font-mono" style={{ background: 'var(--bg-input)', color: 'var(--accent-strong)' }}>
                    {id}
                  </span>
                ))}
              </div>
              <div className="text-[11px] font-mono pt-2 border-t flex justify-between" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
                <span>Members: {c.member_count}</span>
                <span>Confidence: {(c.confidence * 100).toFixed(0)}%</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function AccommodationIntelPage() {
  const [data, setData] = useState<{
    items: IntelligenceRecord[];
    similarity_pairs: { source: string; target: string; similarity: number }[];
  } | null>(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    api
      .accommodation()
      .then(setData)
      .catch((e) => setErr(e instanceof Error ? e.message : 'Failed to load accommodation intel'));
  }, []);

  if (err) {
    return (
      <div className="space-y-4">
        <div className="glass-panel rounded-2xl p-5 border border-rose-500/40 bg-rose-500/10">
          <div className="font-mono text-xs font-bold text-rose-300 uppercase">HTTP 503 · Neo4j Entity Graph Offline</div>
          <div className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>{err}</div>
        </div>
        <ServiceOfflineState error={err} />
      </div>
    );
  }
  if (!data) return <div className="h-64 rounded-3xl glass-panel animate-pulse" />;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="PERCEPTUAL IMAGE MATCHING"
        title="Accommodation Intelligence"
        subtitle="Detects recycled hostel/room flyers, blind deposit lures, and CLIP/dHash visual duplicates across domestic hubs."
      />

      <div className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 space-y-3">
          {data.items.length === 0 ? (
            <EmptyState title="No Accommodation Records" description="Submit an accommodation listing in Pre-Check to screen it." />
          ) : (
            data.items.map((rec) => (
              <div key={rec.id} className="glass-panel rounded-2xl p-5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Building2 className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                    <span className="font-mono text-xs font-semibold">{rec.record_code}</span>
                    <span className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>{rec.city_hub}</span>
                  </div>
                  <RiskBadge category={rec.risk_category} score={rec.risk_score} />
                </div>
                <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>{rec.redacted_text}</p>
                {rec.perceptual_hash && (
                  <div className="text-[11px] font-mono" style={{ color: 'var(--text-muted)' }}>
                    dHash: {rec.perceptual_hash}
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        <div className="lg:col-span-5 glass-panel rounded-3xl p-5 space-y-3 h-fit">
          <div className="font-display text-base font-semibold">Perceptual Hash Similarity Pairs</div>
          {data.similarity_pairs.length === 0 ? (
            <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Insufficient hashed accommodation images to compute pairs.
            </div>
          ) : (
            data.similarity_pairs.map((p, idx) => (
              <div key={idx} className="p-3 rounded-xl flex items-center justify-between text-xs" style={{ background: 'var(--bg-input)' }}>
                <span className="font-mono">{p.source} ↔ {p.target}</span>
                <span className="font-mono font-semibold" style={{ color: p.similarity >= 0.85 ? 'var(--risk-high)' : 'var(--accent)' }}>
                  {(p.similarity * 100).toFixed(1)}% match
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
