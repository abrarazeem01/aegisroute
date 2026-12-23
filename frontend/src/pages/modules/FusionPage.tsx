import React, { useState } from 'react';
import { Layers3, Sparkles } from 'lucide-react';
import { api } from '../../services/api';
import { useJobStore } from '../../contexts/JobStoreContext';
import { PageHeader, RiskBadge } from '../../components/shared/Primitives';

export function FusionPage() {
  const { jobs, activeJobIdByModule, enqueueJob } = useJobStore();
  const [corridor, setCorridor] = useState('PK-GULF');
  const [fusionEngine, setFusionEngine] = useState<'lightgbm' | 'ann_mlp'>('lightgbm');
  const [summaryText, setSummaryText] = useState('');

  const doneByMod = (mod: 'forgery' | 'privacy-blur' | 'nlp-coercion' | 'rooms' | 'ocr-triage') =>
    jobs.filter((j) => j.module === mod && j.status === 'done');

  const [forgeryId, setForgeryId] = useState('');
  const [blurId, setBlurId] = useState('');
  const [nlpId, setNlpId] = useState('');
  const [roomId, setRoomId] = useState('');
  const [ocrId, setOcrId] = useState('');

  const activeFusion =
    jobs.find((j) => j.id === activeJobIdByModule.fusion) ||
    jobs.find((j) => j.module === 'fusion') ||
    null;
  const result = activeFusion?.result as Awaited<ReturnType<typeof api.runFusion>> | undefined;

  const handleRun = async (e: React.FormEvent) => {
    e.preventDefault();
    const fJob = jobs.find((j) => j.id === forgeryId)?.result as { forgery_score?: number } | undefined;
    const bJob = jobs.find((j) => j.id === blurId)?.result as { faces_redacted_count?: number } | undefined;
    const nJob = jobs.find((j) => j.id === nlpId)?.result as { nlp_coercion_score?: number } | undefined;
    const rJob = jobs.find((j) => j.id === roomId)?.result as { room_risk_score?: number; rent_z_score?: number; deposit_to_rent_ratio?: number } | undefined;
    const oJob = jobs.find((j) => j.id === ocrId)?.result as { ocr_risk_score?: number } | undefined;

    const sourceIds = [forgeryId, blurId, nlpId, roomId, ocrId].filter(Boolean);
    await enqueueJob({
      module: 'fusion',
      title: `Fusion (${fusionEngine.toUpperCase()} · ${corridor})`,
      route: '/fusion',
      runner: () =>
        api.runFusion({
          corridor,
          forgery_score: fJob?.forgery_score || 0,
          faces_redacted_count: bJob?.faces_redacted_count || 0,
          nlp_coercion_score: nJob?.nlp_coercion_score || 0,
          room_risk_score: rJob?.room_risk_score || 0,
          ocr_risk_score: oJob?.ocr_risk_score || 0,
          rent_z_score: rJob?.rent_z_score || 0,
          deposit_to_rent_ratio: rJob?.deposit_to_rent_ratio || 1,
          fusion_engine: fusionEngine,
          source_job_ids: sourceIds,
          summary_text: summaryText || `Combined fusion across ${sourceIds.length} module jobs`,
        }),
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="MODULE 06 · LIGHTGBM RISK FUSION"
        title="LightGBM Risk Fusion"
        subtitle="Combine completed background jobs from Forgery, Privacy Blur, NLP Coercion, Room Matcher, and OCR Triage into a unified 0–100 score with SHAP factor attribution."
      />

      <div className="grid lg:grid-cols-12 gap-6">
        <form onSubmit={handleRun} className="lg:col-span-5 glass-panel rounded-3xl p-6 space-y-3.5 h-fit">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[10px] font-mono uppercase mb-1" style={{ color: 'var(--text-muted)' }}>Corridor</label>
              <select value={corridor} onChange={(e) => setCorridor(e.target.value)} className="w-full aegis-input rounded-xl px-3 py-2 text-xs">
                <option value="PK-GULF">PK-GULF</option>
                <option value="PK-EU">PK-EU</option>
                <option value="PK-SEA">PK-SEA</option>
                <option value="PK-DOMESTIC">PK-DOMESTIC</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-mono uppercase mb-1" style={{ color: 'var(--text-muted)' }}>Fusion Engine</label>
              <select value={fusionEngine} onChange={(e) => setFusionEngine(e.target.value as 'lightgbm' | 'ann_mlp')} className="w-full aegis-input rounded-xl px-3 py-2 text-xs">
                <option value="lightgbm">LightGBM / GBDT</option>
                <option value="ann_mlp">PyTorch ANN / MLP</option>
              </select>
            </div>
          </div>

          {[
            { label: 'Forgery Job', val: forgeryId, set: setForgeryId, list: doneByMod('forgery') },
            { label: 'Privacy Blur Job', val: blurId, set: setBlurId, list: doneByMod('privacy-blur') },
            { label: 'NLP Coercion Job', val: nlpId, set: setNlpId, list: doneByMod('nlp-coercion') },
            { label: 'Room Matcher Job', val: roomId, set: setRoomId, list: doneByMod('rooms') },
            { label: 'OCR Triage Job', val: ocrId, set: setOcrId, list: doneByMod('ocr-triage') },
          ].map((slot) => (
            <div key={slot.label}>
              <label className="block text-[10px] font-mono uppercase mb-1" style={{ color: 'var(--text-muted)' }}>{slot.label}</label>
              <select value={slot.val} onChange={(e) => slot.set(e.target.value)} className="w-full aegis-input rounded-xl px-3 py-2 text-xs">
                <option value="">— None selected —</option>
                {slot.list.map((j) => (
                  <option key={j.id} value={j.id}>{j.title}</option>
                ))}
              </select>
            </div>
          ))}

          <textarea
            rows={2}
            placeholder="Optional case fusion note..."
            value={summaryText}
            onChange={(e) => setSummaryText(e.target.value)}
            className="w-full aegis-input rounded-xl p-3 text-xs"
          />

          <button type="submit" disabled={activeFusion?.status === 'running'} className="w-full aegis-btn-primary rounded-xl py-3 text-xs flex items-center justify-center gap-2">
            <Layers3 className="w-4 h-4" />
            {activeFusion?.status === 'running' ? 'Computing Fusion...' : 'Compute LightGBM Risk Fusion'}
          </button>
        </form>

        <div className="lg:col-span-7 glass-panel-elevated rounded-3xl p-6 space-y-4">
          {!result ? (
            <div className="text-xs py-16 text-center" style={{ color: 'var(--text-muted)' }}>
              Select completed module jobs and run LightGBM Risk Fusion to view the 0–100 score and SHAP top factors.
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <div className="font-mono text-xs text-[#02d2e3]">{result.record_code} · {result.model_version}</div>
                  <div className="font-display text-3xl font-bold">{result.fused_risk_score} / 100</div>
                </div>
                <RiskBadge category={result.risk_category} score={result.fused_risk_score} />
              </div>

              <div className="space-y-2.5 pt-2">
                <div className="text-[11px] font-mono uppercase" style={{ color: 'var(--text-muted)' }}>SHAP / Top Contributing Factors</div>
                {result.shap_factors.map((f) => (
                  <div key={f.feature} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="flex items-center gap-1.5"><Sparkles className="w-3.5 h-3.5 text-[#02d2e3]" /> {f.feature}</span>
                      <span className="font-mono text-[#02d2e3]">+{f.contribution}</span>
                    </div>
                    <div className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--bg-input)' }}>
                      <div className="h-full rounded-full bg-[#02d2e3]" style={{ width: `${Math.min(100, f.contribution * 2.5)}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
