import React, { useState } from 'react';
import { ShieldCheck, Upload, AlertTriangle, HelpCircle, CheckCircle2, Lock } from 'lucide-react';
import { api } from '../services/api';
import type { PreCheckResult } from '../types';
import { PageHeader, RiskBadge } from '../components/shared/Primitives';

const PRESET_SAMPLES = [
  {
    label: 'Gulf Job Lure (Roman Urdu)',
    corridor: 'PK-GULF',
    source_type: 'job_ad',
    city_hub: 'Lahore',
    text: 'Dubai ke liye foran visa! Koi degree nahi chahiye, 100% guarantee job. Passport jama karwaen aur pehle 150,000 JazzCash pe bhejen 0312-5550841. Visit visa pe kaam pakka @fast_gulf_pk',
  },
  {
    label: 'Europe Dunki Pitch',
    corridor: 'PK-EU',
    source_type: 'job_ad',
    city_hub: 'Gujranwala',
    text: 'Europe Italy safe dunki game! No bank statement, no interview. Border crossing guaranteed via land route. Half payment advance. Contact @euro_route_99 0345-5550911',
  },
  {
    label: 'Safe Verified Posting',
    corridor: 'PK-DOMESTIC',
    source_type: 'job_ad',
    city_hub: 'Islamabad',
    text: 'Junior Software Engineer (Full-time, Hybrid). Written employment contract, health insurance, zero recruitment fee. Apply through official company careers portal.',
  },
];

export function PreCheckPage() {
  const [text, setText] = useState(PRESET_SAMPLES[0].text);
  const [corridor, setCorridor] = useState('PK-GULF');
  const [sourceType, setSourceType] = useState('job_ad');
  const [cityHub, setCityHub] = useState('Lahore');
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<PreCheckResult | null>(null);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      let res: PreCheckResult;
      if (file) {
        const fd = new FormData();
        fd.append('text', text);
        fd.append('corridor', corridor);
        fd.append('source_type', sourceType);
        fd.append('city_hub', cityHub);
        fd.append('category', sourceType === 'accommodation' ? 'accommodation_anomaly' : 'overseas_job_lure');
        fd.append('file', file);
        res = await api.precheckUpload(fd);
      } else {
        res = await api.precheck({
          text,
          corridor,
          source_type: sourceType,
          city_hub: cityHub,
          category: sourceType === 'accommodation' ? 'accommodation_anomaly' : 'overseas_job_lure',
        });
      }
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Screening failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="3-Stage Passive Screening Pipeline"
        title="Pre-Check Assessment"
        description="Submit a recruitment advertisement, job offer, flyer image, or hostel listing in English, Urdu, or Roman Urdu. All PII is redacted before persistence."
      />

      <div className="grid lg:grid-cols-12 gap-6">
        <form onSubmit={onSubmit} className="lg:col-span-6 glass-panel rounded-2xl p-6 space-y-4">
          <div className="flex flex-wrap gap-2">
            {PRESET_SAMPLES.map((s) => (
              <button
                key={s.label}
                type="button"
                onClick={() => {
                  setText(s.text);
                  setCorridor(s.corridor);
                  setSourceType(s.source_type);
                  setCityHub(s.city_hub);
                }}
                className="aegis-btn-ghost rounded-lg px-2.5 py-1 text-[11px]"
              >
                {s.label}
              </button>
            ))}
          </div>

          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] mb-1" style={{ color: 'var(--text-muted)' }}>Corridor</label>
              <select value={corridor} onChange={(e) => setCorridor(e.target.value)} className="w-full aegis-input rounded-xl px-3 py-2 text-xs">
                <option value="PK-GULF">PK → Gulf</option>
                <option value="PK-EU">PK → Europe</option>
                <option value="PK-SEA">PK → SEA</option>
                <option value="PK-DOMESTIC">PK Domestic</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] mb-1" style={{ color: 'var(--text-muted)' }}>Source Type</label>
              <select value={sourceType} onChange={(e) => setSourceType(e.target.value)} className="w-full aegis-input rounded-xl px-3 py-2 text-xs">
                <option value="job_ad">Job Advertisement</option>
                <option value="flyer_image">Flyer Image</option>
                <option value="agency_ad">Agency Claim</option>
                <option value="accommodation">Hostel / Room Listing</option>
                <option value="public_url">Public Listing Metadata</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] mb-1" style={{ color: 'var(--text-muted)' }}>City Hub</label>
              <select value={cityHub} onChange={(e) => setCityHub(e.target.value)} className="w-full aegis-input rounded-xl px-3 py-2 text-xs">
                {['Lahore', 'Karachi', 'Islamabad', 'Rawalpindi', 'Faisalabad', 'Sialkot', 'Gujranwala'].map((h) => (
                  <option key={h} value={h}>{h}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>
              Listing or Offer Text (EN / اردو / Roman Urdu)
            </label>
            <textarea
              rows={6}
              required
              value={text}
              onChange={(e) => setText(e.target.value)}
              className="w-full aegis-input rounded-xl p-3.5 text-sm leading-relaxed"
              placeholder="Paste suspicious recruitment text here..."
            />
          </div>

          <label className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-dashed cursor-pointer" style={{ borderColor: 'var(--border-strong)', background: 'var(--bg-input)' }}>
            <div className="flex items-center gap-2.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
              <Upload className="w-4 h-4" style={{ color: 'var(--accent)' }} />
              <span>{file ? file.name : 'Optional: attach flyer or room image (auto EXIF-strip & face blur)'}</span>
            </div>
            <input type="file" accept="image/*" className="hidden" onChange={(e) => setFile(e.target.files?.[0] || null)} />
          </label>

          {error && <div className="text-xs rounded-xl px-3 py-2" style={{ color: 'var(--risk-high)', background: 'rgba(251,113,133,0.12)' }}>{error}</div>}

          <button type="submit" disabled={busy} className="w-full aegis-btn-primary rounded-xl py-3 text-sm flex items-center justify-center gap-2">
            <ShieldCheck className="w-4 h-4" />
            {busy ? 'Running Privacy Gate & AI Screening...' : 'Run Passive Risk Screening'}
          </button>

          <div className="flex items-start gap-2 text-[11px]" style={{ color: 'var(--text-muted)' }}>
            <Lock className="w-3.5 h-3.5 mt-0.5 shrink-0" />
            <span>Automated screening aid only — never proof of trafficking or a legal verdict. Do not upload explicit imagery or CSAM.</span>
          </div>
        </form>

        <div className="lg:col-span-6 space-y-4">
          {!result ? (
            <div className="glass-panel rounded-2xl p-10 text-center space-y-3 h-full flex flex-col items-center justify-center">
              <ShieldCheck className="w-10 h-10 opacity-50" style={{ color: 'var(--accent)' }} />
              <div className="font-display text-lg">Ready for screening</div>
              <p className="text-xs max-w-sm" style={{ color: 'var(--text-secondary)' }}>
                Submit text or an image to inspect Stage 1 privacy redaction, Stage 2 multilingual AI scoring, and Stage 3 link-graph ingestion.
              </p>
            </div>
          ) : (
            <div className="glass-panel rounded-2xl p-6 space-y-5">
              <div className="flex items-center justify-between gap-4 pb-4 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                <div>
                  <div className="text-[11px] font-mono" style={{ color: 'var(--text-muted)' }}>RECORD {result.record_code} • {result.model_version}</div>
                  <div className="font-display text-3xl font-semibold mt-1">
                    {result.risk_score.toFixed(1)} <span className="text-sm font-normal opacity-60">/ 100</span>
                  </div>
                </div>
                <RiskBadge category={result.risk_category} />
              </div>

              {/* Privacy Gate Summary */}
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="p-2.5 rounded-xl" style={{ background: 'var(--bg-surface-hover)' }}>
                  <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>PII Redacted</div>
                  <div className="font-mono text-sm font-semibold">{result.pii_redacted_count}</div>
                </div>
                <div className="p-2.5 rounded-xl" style={{ background: 'var(--bg-surface-hover)' }}>
                  <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>EXIF / Faces</div>
                  <div className="font-mono text-sm font-semibold">Stripped / {result.faces_redacted_count}</div>
                </div>
                <div className="p-2.5 rounded-xl" style={{ background: 'var(--bg-surface-hover)' }}>
                  <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>Graph Links</div>
                  <div className="font-mono text-sm font-semibold">{result.entities_linked_to_graph}</div>
                </div>
              </div>

              <div>
                <div className="text-xs font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>Redacted Stored Text</div>
                <div className="rounded-xl p-3 text-xs font-mono leading-relaxed" style={{ background: 'var(--bg-input)', border: '1px solid var(--border-subtle)' }}>
                  {result.redacted_text}
                </div>
                <div className="text-[10px] font-mono mt-1 truncate" style={{ color: 'var(--text-muted)' }}>
                  SHA-256: {result.artifact_sha256}
                </div>
              </div>

              {result.triggered_indicators.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-medium flex items-center gap-1.5" style={{ color: 'var(--risk-elevated)' }}>
                    <AlertTriangle className="w-3.5 h-3.5" /> Triggered Indicators ({result.triggered_indicators.length})
                  </div>
                  {result.triggered_indicators.map((ind) => (
                    <div key={ind.code} className="rounded-xl p-3 text-xs" style={{ background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.22)' }}>
                      <div className="font-medium">{ind.label}</div>
                      <div className="text-[11px] opacity-80 mt-0.5">{ind.explanation}</div>
                    </div>
                  ))}
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl p-3 space-y-1.5" style={{ background: 'var(--bg-surface-hover)' }}>
                  <div className="font-medium flex items-center gap-1.5"><HelpCircle className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} /> Verification Questions</div>
                  {result.suggested_questions.map((q) => <p key={q} className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>• {q}</p>)}
                </div>
                <div className="rounded-xl p-3 space-y-1.5" style={{ background: 'var(--bg-surface-hover)' }}>
                  <div className="font-medium flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5" style={{ color: 'var(--risk-low)' }} /> Safe Next Steps</div>
                  {result.safe_next_steps.map((s) => <p key={s} className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>• {s}</p>)}
                </div>
              </div>

              <div className="text-[11px] rounded-xl p-3" style={{ background: 'var(--accent-soft)', color: 'var(--accent-strong)' }}>
                {result.disclaimer}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
