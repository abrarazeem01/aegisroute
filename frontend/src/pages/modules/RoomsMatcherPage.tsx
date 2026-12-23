import React, { useState } from 'react';
import { AlertTriangle, Building2, ShieldAlert, UploadCloud } from 'lucide-react';
import { api } from '../../services/api';
import { useJobStore } from '../../contexts/JobStoreContext';
import { PageHeader, RiskBadge } from '../../components/shared/Primitives';

export function RoomsMatcherPage() {
  const { jobs, activeJobIdByModule, enqueueJob } = useJobStore();
  const [file, setFile] = useState<File | null>(null);
  const [cityHub, setCityHub] = useState('Lahore');
  const [hostelType, setHostelType] = useState('girls_hostel');
  const [rent, setRent] = useState('14000');
  const [deposit, setDeposit] = useState('15000');
  const [curfewPolicy, setCurfewPolicy] = useState('');
  const [doorWindowSecure, setDoorWindowSecure] = useState(true);
  const [description, setDescription] = useState('');

  const moduleJobs = jobs.filter((j) => j.module === 'rooms');
  const activeJob =
    moduleJobs.find((j) => j.id === activeJobIdByModule.rooms) || moduleJobs[0] || null;
  const result = activeJob?.result as Awaited<ReturnType<typeof api.runRoomsMatch>> | undefined;

  const handleRun = async (e: React.FormEvent) => {
    e.preventDefault();
    const fd = new FormData();
    fd.append('city_hub', cityHub);
    fd.append('hostel_type', hostelType);
    fd.append('listed_rent_pkr', rent);
    fd.append('deposit_pkr', deposit);
    fd.append('curfew_policy', curfewPolicy);
    fd.append('door_window_secure', String(doorWindowSecure));
    fd.append('description', description || `Room listing in ${cityHub}`);
    if (file) fd.append('file', file);
    await enqueueJob({
      module: 'rooms',
      title: `Room Match: ${cityHub} (${rent} PKR)`,
      route: '/rooms',
      runner: () => api.runRoomsMatch(fd),
    });
  };

  const isBaitFlagged =
    result && (result.rent_z_score <= -2.0 || result.deposit_to_rent_ratio >= 2.0);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="MODULE 04 · ROOM MATCHER & GIRLS' HOSTEL SAFETY"
        title="Hostel & Room Safety Matcher"
        subtitle="Sign-aware rent bait detection (z <= -2.0), deposit ratio checks (>= 2.0x), pHash similarity, and visual room-condition heuristics."
      />

      <div className="grid lg:grid-cols-12 gap-6">
        <form onSubmit={handleRun} className="lg:col-span-5 glass-panel rounded-3xl p-6 space-y-4 h-fit">
          <label className="flex flex-col items-center justify-center gap-2 p-6 rounded-2xl border border-dashed cursor-pointer hover:border-[#02d2e3]" style={{ borderColor: 'var(--border-strong)', background: 'var(--bg-input)' }}>
            <UploadCloud className="w-6 h-6 text-[#02d2e3]" />
            <div className="text-xs font-semibold text-center">{file ? file.name : 'Upload Room / Hostel Condition Photo'}</div>
            <input type="file" accept="image/*" className="hidden" onChange={(e) => setFile(e.target.files?.[0] || null)} />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <select value={cityHub} onChange={(e) => setCityHub(e.target.value)} className="aegis-input rounded-xl px-3 py-2.5 text-sm">
              {['Lahore', 'Karachi', 'Islamabad', 'Rawalpindi', 'Faisalabad', 'Sialkot'].map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <select value={hostelType} onChange={(e) => setHostelType(e.target.value)} className="aegis-input rounded-xl px-3 py-2.5 text-sm">
              <option value="girls_hostel">Girls' Hostel</option>
              <option value="shared_room">Shared Room / Flat</option>
              <option value="boys_hostel">Boys' Hostel</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[10px] font-mono uppercase mb-1" style={{ color: 'var(--text-muted)' }}>Monthly Rent (PKR)</label>
              <input type="number" required value={rent} onChange={(e) => setRent(e.target.value)} className="w-full aegis-input rounded-xl px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-[10px] font-mono uppercase mb-1" style={{ color: 'var(--text-muted)' }}>Advance Deposit (PKR)</label>
              <input type="number" required value={deposit} onChange={(e) => setDeposit(e.target.value)} className="w-full aegis-input rounded-xl px-3 py-2 text-sm" />
            </div>
          </div>

          <input
            placeholder="Curfew / visitor policy notes (optional)"
            value={curfewPolicy}
            onChange={(e) => setCurfewPolicy(e.target.value)}
            className="w-full aegis-input rounded-xl px-3 py-2 text-xs"
          />

          <label className="flex items-center gap-2 text-xs" style={{ color: 'var(--text-secondary)' }}>
            <input
              type="checkbox"
              checked={doorWindowSecure}
              onChange={(e) => setDoorWindowSecure(e.target.checked)}
            />
            Door locks, window latches & entry security verified
          </label>

          <textarea
            rows={2}
            placeholder="Listing description / deposit instructions..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full aegis-input rounded-xl p-3 text-sm"
          />

          <button type="submit" disabled={activeJob?.status === 'running'} className="w-full aegis-btn-primary rounded-xl py-3 text-xs flex items-center justify-center gap-2">
            <Building2 className="w-4 h-4" />
            {activeJob?.status === 'running' ? 'Analyzing Room...' : 'Run Room & Safety Match'}
          </button>
        </form>

        <div className="lg:col-span-7 glass-panel-elevated rounded-3xl p-6 space-y-4">
          {!result ? (
            <div className="text-xs py-16 text-center" style={{ color: 'var(--text-muted)' }}>
              Run Room Match to compute rent z-score, deposit ratio, pHash matches, and visual room-condition heuristics.
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <div className="font-mono text-xs text-[#02d2e3]">{result.job_code} · {result.city_hub}</div>
                  <div className="font-display text-xl font-bold">Hub Median: {result.hub_median_pkr.toLocaleString()} PKR</div>
                </div>
                <RiskBadge category={result.risk_category} score={result.room_risk_score} />
              </div>

              {isBaitFlagged && (
                <div className="p-3.5 rounded-2xl border border-rose-500/40 bg-rose-500/10 flex items-start gap-2.5 text-xs text-rose-200">
                  <ShieldAlert className="w-4 h-4 text-rose-400 mt-0.5 flex-shrink-0" />
                  <div>
                    <div className="font-mono font-bold uppercase">Bait / Advance-Fee Anomaly Triggered</div>
                    <div>Low/safe verdict blocked: rent z-score ({result.rent_z_score}σ) or deposit ratio ({result.deposit_to_rent_ratio}x) exceeds safe threshold.</div>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                <div className="p-3 rounded-xl" style={{ background: 'var(--bg-input)' }}>
                  <div className="text-[10px] font-mono" style={{ color: 'var(--text-muted)' }}>RENT Z-SCORE</div>
                  <div className="font-display text-lg font-bold">{result.rent_z_score}σ</div>
                </div>
                <div className="p-3 rounded-xl" style={{ background: 'var(--bg-input)' }}>
                  <div className="text-[10px] font-mono" style={{ color: 'var(--text-muted)' }}>DEPOSIT RATIO</div>
                  <div className="font-display text-lg font-bold">{result.deposit_to_rent_ratio}x</div>
                </div>
                <div className="p-3 rounded-xl" style={{ background: 'var(--bg-input)' }}>
                  <div className="text-[10px] font-mono" style={{ color: 'var(--text-muted)' }}>LIGHTING</div>
                  <div className="font-display text-lg font-bold">{(result.room_condition.lighting_score * 100).toFixed(0)}%</div>
                </div>
                <div className="p-3 rounded-xl" style={{ background: 'var(--bg-input)' }}>
                  <div className="text-[10px] font-mono" style={{ color: 'var(--text-muted)' }}>PHASH MATCHES</div>
                  <div className="font-display text-lg font-bold">{result.similar_listings.length}</div>
                </div>
              </div>

              {result.flags.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {result.flags.map((f) => (
                    <span key={f} className="px-2.5 py-1 rounded-full text-[10px] font-mono bg-amber-500/15 text-amber-300 border border-amber-500/30">
                      {f}
                    </span>
                  ))}
                </div>
              )}

              <div className="p-3.5 rounded-2xl space-y-1.5" style={{ background: 'var(--bg-input)' }}>
                <div className="text-[10px] font-mono uppercase text-[#02d2e3] flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5" /> Victim-Protection Steps
                </div>
                <ul className="text-xs space-y-1 list-disc list-inside" style={{ color: 'var(--text-secondary)' }}>
                  {result.victim_protection_steps.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ul>
              </div>

              {result.redacted_image_url && (
                <img src={result.redacted_image_url} alt="Redacted room" className="w-full max-h-52 object-contain rounded-2xl border border-white/10 bg-black/30" />
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
