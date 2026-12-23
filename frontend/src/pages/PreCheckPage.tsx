import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { FileImage, ShieldCheck, Sparkles, UploadCloud } from 'lucide-react';
import { api } from '../services/api';
import type { PreCheckResult } from '../types';
import { PageHeader, RiskBadge } from '../components/shared/Primitives';
import { VideoChoreographySlot } from '../components/media/VideoChoreography';

export function PreCheckPage() {
  const [text, setText] = useState('');
  const [corridor, setCorridor] = useState('PK-GULF');
  const [sourceType, setSourceType] = useState('job_ad');
  const [cityHub, setCityHub] = useState('Lahore');
  const [category, setCategory] = useState('overseas_job_lure');
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<PreCheckResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setBusy(true);
    try {
      let res: PreCheckResult;
      if (file) {
        const fd = new FormData();
        fd.append('text', text || 'Uploaded visual artifact for passive screening.');
        fd.append('corridor', corridor);
        fd.append('source_type', sourceType === 'accommodation' ? 'accommodation' : 'flyer_image');
        fd.append('city_hub', cityHub);
        fd.append('category', category);
        fd.append('file', file);
        res = await api.precheckUpload(fd);
      } else {
        res = await api.precheck({ text, corridor, source_type: sourceType, city_hub: cityHub, category });
      }
      setResult(res);
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'Pre-check screening failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="STAGE 1–3 PIPELINE"
        title="Privacy-Gated Pre-Check Screening"
        subtitle="Submit suspicious job flyers, overseas recruitment texts, or hostel listings. All PII, EXIF metadata, and faces are redacted prior to ML fusion & Neo4j linking."
      />

      <div className="grid lg:grid-cols-12 gap-6">
        <form onSubmit={handleSubmit} className="lg:col-span-7 glass-panel rounded-3xl p-6 space-y-4">
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-mono uppercase mb-1.5" style={{ color: 'var(--text-muted)' }}>
                Corridor
              </label>
              <select value={corridor} onChange={(e) => setCorridor(e.target.value)} className="w-full aegis-input rounded-xl px-3 py-2.5 text-sm">
                <option value="PK-GULF">PK-GULF (UAE / Saudi / Qatar)</option>
                <option value="PK-EU">PK-EU (Irregular Transit)</option>
                <option value="PK-SEA">PK-SEA (Scam-Compound Bait)</option>
                <option value="PK-DOMESTIC">PK-DOMESTIC (Local Hubs)</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-mono uppercase mb-1.5" style={{ color: 'var(--text-muted)' }}>
                City Hub
              </label>
              <select value={cityHub} onChange={(e) => setCityHub(e.target.value)} className="w-full aegis-input rounded-xl px-3 py-2.5 text-sm">
                {['Lahore', 'Karachi', 'Islamabad', 'Rawalpindi', 'Faisalabad', 'Sialkot', 'Gujranwala'].map((h) => (
                  <option key={h} value={h}>{h}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-mono uppercase mb-1.5" style={{ color: 'var(--text-muted)' }}>
                Source Type
              </label>
              <select value={sourceType} onChange={(e) => setSourceType(e.target.value)} className="w-full aegis-input rounded-xl px-3 py-2.5 text-sm">
                <option value="job_ad">Job Advertisement</option>
                <option value="flyer_image">Flyer / Receipt Image</option>
                <option value="agency_ad">Agency Pitch</option>
                <option value="accommodation">Accommodation / Hostel Listing</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-mono uppercase mb-1.5" style={{ color: 'var(--text-muted)' }}>
                Category
              </label>
              <select value={category} onChange={(e) => setCategory(e.target.value)} className="w-full aegis-input rounded-xl px-3 py-2.5 text-sm">
                <option value="overseas_job_lure">Overseas Job Lure</option>
                <option value="irregular_migration">Irregular Migration / Smuggling</option>
                <option value="scam_compound">Scam Compound Bait</option>
                <option value="accommodation_anomaly">Accommodation Anomaly</option>
                <option value="sexual_exploitation_lure">Exploitation Lure</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-mono uppercase mb-1.5" style={{ color: 'var(--text-muted)' }}>
              Advertisement / Message Text (English, Urdu, or Roman Urdu)
            </label>
            <textarea
              rows={5}
              required={!file}
              placeholder="Paste the suspicious job offer, WhatsApp pitch, or accommodation description..."
              value={text}
              onChange={(e) => setText(e.target.value)}
              className="w-full aegis-input rounded-2xl p-3.5 text-sm"
            />
          </div>

          <label className="flex items-center justify-between gap-3 p-4 rounded-2xl cursor-pointer glass-panel hover:border-sky-400/40 transition-colors">
            <div className="flex items-center gap-3 min-w-0">
              <UploadCloud className="w-5 h-5 flex-shrink-0" style={{ color: 'var(--accent)' }} />
              <div className="min-w-0">
                <div className="text-xs font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
                  {file ? file.name : 'Optional: Attach Flyer, Payment Slip, or Room Photo'}
                </div>
                <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  EXIF stripped & faces automatically redacted before CNN forgery / dHash check
                </div>
              </div>
            </div>
            <FileImage className="w-4 h-4 flex-shrink-0" style={{ color: 'var(--text-secondary)' }} />
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
            />
          </label>

          {err && (
            <div className="text-xs rounded-xl px-3.5 py-2.5" style={{ color: 'var(--risk-high)', background: 'rgba(251,113,133,0.12)' }}>
              {err}
            </div>
          )}

          <button type="submit" disabled={busy} className="w-full aegis-btn-primary rounded-xl py-3 text-sm flex items-center justify-center gap-2">
            <ShieldCheck className="w-4 h-4" />
            {busy ? 'Running Privacy Gate & ML Fusion...' : 'Run Passive Pre-Check'}
          </button>
        </form>

        <div className="lg:col-span-5 space-y-5">
          <VideoChoreographySlot slot="intel-tech" className="relative overflow-hidden rounded-3xl h-56 glass-panel" />

          {result && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              className="glass-panel-elevated rounded-3xl p-6 space-y-4"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="font-mono text-xs" style={{ color: 'var(--accent)' }}>
                    {result.record_code}
                  </div>
                  <div className="font-display text-lg font-bold" style={{ color: 'var(--text-primary)' }}>
                    Screening Assessment
                  </div>
                </div>
                <RiskBadge category={result.risk_category} score={result.risk_score} />
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="p-3 rounded-xl" style={{ background: 'var(--bg-input)' }}>
                  <div className="text-[10px] font-mono" style={{ color: 'var(--text-muted)' }}>PII REDACTED</div>
                  <div className="font-display text-lg font-bold">{result.pii_redacted_count}</div>
                </div>
                <div className="p-3 rounded-xl" style={{ background: 'var(--bg-input)' }}>
                  <div className="text-[10px] font-mono" style={{ color: 'var(--text-muted)' }}>FACES BLURRED</div>
                  <div className="font-display text-lg font-bold">{result.faces_redacted_count}</div>
                </div>
                <div className="p-3 rounded-xl" style={{ background: 'var(--bg-input)' }}>
                  <div className="text-[10px] font-mono" style={{ color: 'var(--text-muted)' }}>NLP COERCION</div>
                  <div className="font-display text-lg font-bold">{(result.nlp_coercion_score * 100).toFixed(0)}%</div>
                </div>
                <div className="p-3 rounded-xl" style={{ background: 'var(--bg-input)' }}>
                  <div className="text-[10px] font-mono" style={{ color: 'var(--text-muted)' }}>GRAPH ENTITIES</div>
                  <div className="font-display text-lg font-bold">{result.entities_linked_to_graph}</div>
                </div>
              </div>

              <div className="text-xs space-y-1">
                <div className="font-mono uppercase text-[10px]" style={{ color: 'var(--text-muted)' }}>
                  SHA-256 ARTIFACT HASH
                </div>
                <div className="font-mono text-[11px] break-all" style={{ color: 'var(--accent)' }}>
                  {result.artifact_sha256}
                </div>
              </div>

              <div className="text-xs space-y-1.5">
                <div className="font-mono uppercase text-[10px]" style={{ color: 'var(--text-muted)' }}>
                  REDACTED TEXT
                </div>
                <div className="p-3 rounded-xl text-xs" style={{ background: 'var(--bg-input)', color: 'var(--text-secondary)' }}>
                  {result.redacted_text}
                </div>
              </div>

              {result.triggered_indicators.length > 0 && (
                <div className="space-y-1.5">
                  <div className="font-mono uppercase text-[10px]" style={{ color: 'var(--text-muted)' }}>
                    TRIGGERED INDICATORS
                  </div>
                  {result.triggered_indicators.map((ind) => (
                    <div key={ind.code} className="p-2.5 rounded-xl text-xs flex items-start gap-2" style={{ background: 'var(--bg-input)' }}>
                      <Sparkles className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" style={{ color: 'var(--accent)' }} />
                      <div>
                        <div className="font-semibold">{ind.label}</div>
                        <div style={{ color: 'var(--text-secondary)' }}>{ind.explanation}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {(result.redacted_image_url || result.gradcam_image_url) && (
                <div className="grid grid-cols-2 gap-3 pt-2">
                  {result.redacted_image_url && (
                    <div>
                      <div className="text-[10px] font-mono mb-1" style={{ color: 'var(--text-muted)' }}>REDACTED ARTIFACT</div>
                      <img src={result.redacted_image_url} alt="Redacted artifact" className="rounded-xl border border-white/10 w-full h-28 object-cover" />
                    </div>
                  )}
                  {result.gradcam_image_url && (
                    <div>
                      <div className="text-[10px] font-mono mb-1" style={{ color: 'var(--text-muted)' }}>FORGERY GRAD-CAM</div>
                      <img src={result.gradcam_image_url} alt="Grad-CAM heatmap" className="rounded-xl border border-white/10 w-full h-28 object-cover" />
                    </div>
                  )}
                </div>
              )}
            </motion.div>
          )}
        </div>
      </div>
    </div>
  );
}
