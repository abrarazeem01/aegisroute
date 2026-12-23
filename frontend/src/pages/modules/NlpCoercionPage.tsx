import React, { useState } from 'react';
import { Languages, Sparkles } from 'lucide-react';
import { api } from '../../services/api';
import { useJobStore } from '../../contexts/JobStoreContext';
import { PageHeader } from '../../components/shared/Primitives';

export function NlpCoercionPage() {
  const { jobs, activeJobIdByModule, enqueueJob } = useJobStore();
  const [text, setText] = useState('');
  const [corridor, setCorridor] = useState('PK-GULF');
  const [languageHint, setLanguageHint] = useState('auto');

  const moduleJobs = jobs.filter((j) => j.module === 'nlp-coercion');
  const activeJob =
    moduleJobs.find((j) => j.id === activeJobIdByModule['nlp-coercion']) || moduleJobs[0] || null;
  const result = activeJob?.result as Awaited<ReturnType<typeof api.runNlpCoercion>> | undefined;

  const handleRun = async (e: React.FormEvent) => {
    e.preventDefault();
    await enqueueJob({
      module: 'nlp-coercion',
      title: `NLP: ${corridor} (${text.slice(0, 24)}...)`,
      route: '/nlp-coercion',
      runner: () => api.runNlpCoercion({ text, corridor, language_hint: languageHint }),
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="MODULE 03 · MULTILINGUAL NLP"
        title="Multilingual Coercion NLP"
        subtitle="Detects coercion, debt-bondage, passport retention, and advance-fee lures across English, Urdu (اردو), and Roman Urdu."
      />

      <div className="grid lg:grid-cols-12 gap-6">
        <form onSubmit={handleRun} className="lg:col-span-5 glass-panel rounded-3xl p-6 space-y-4 h-fit">
          <div className="grid grid-cols-2 gap-3">
            <select value={corridor} onChange={(e) => setCorridor(e.target.value)} className="aegis-input rounded-xl px-3 py-2.5 text-xs">
              <option value="PK-GULF">PK-GULF</option>
              <option value="PK-EU">PK-EU</option>
              <option value="PK-SEA">PK-SEA</option>
              <option value="PK-DOMESTIC">PK-DOMESTIC</option>
            </select>
            <select value={languageHint} onChange={(e) => setLanguageHint(e.target.value)} className="aegis-input rounded-xl px-3 py-2.5 text-xs">
              <option value="auto">Auto-detect Language</option>
              <option value="en">English</option>
              <option value="ur">Urdu</option>
              <option value="roman_ur">Roman Urdu</option>
            </select>
          </div>

          <textarea
            required
            rows={7}
            placeholder="Paste English, Urdu, or Roman Urdu recruitment message..."
            value={text}
            onChange={(e) => setText(e.target.value)}
            className="w-full aegis-input rounded-2xl p-3.5 text-sm"
          />

          <button type="submit" disabled={!text.trim() || activeJob?.status === 'running'} className="w-full aegis-btn-primary rounded-xl py-3 text-xs flex items-center justify-center gap-2">
            <Languages className="w-4 h-4" />
            {activeJob?.status === 'running' ? 'Scoring Coercion...' : 'Run NLP Coercion Analysis'}
          </button>
        </form>

        <div className="lg:col-span-7 glass-panel-elevated rounded-3xl p-6 space-y-4">
          {!result ? (
            <div className="text-xs py-16 text-center" style={{ color: 'var(--text-muted)' }}>
              Submit text to view coercion score, PII redaction, and highlighted indicators.
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <div className="font-mono text-xs text-[#02d2e3]">{result.job_code} · {result.language.toUpperCase()}</div>
                  <div className="font-display text-xl font-bold">Coercion Score: {(result.nlp_coercion_score * 100).toFixed(1)}%</div>
                </div>
                <span className="px-3 py-1 rounded-full text-xs font-mono bg-[#02d2e3]/15 text-[#02d2e3]">
                  PII Redacted: {result.pii_redacted_count}
                </span>
              </div>

              <div className="p-3.5 rounded-2xl text-xs leading-relaxed" style={{ background: 'var(--bg-input)', color: 'var(--text-secondary)' }}>
                {result.redacted_text}
              </div>

              <div className="space-y-2">
                <div className="text-[11px] font-mono uppercase" style={{ color: 'var(--text-muted)' }}>Triggered Indicators</div>
                {result.triggered_indicators.length === 0 ? (
                  <div className="text-xs" style={{ color: 'var(--text-muted)' }}>No coercion indicators triggered.</div>
                ) : (
                  result.triggered_indicators.map((ind) => (
                    <div key={ind.code} className="p-3 rounded-xl text-xs space-y-1.5" style={{ background: 'var(--bg-input)', border: '1px solid var(--border-subtle)' }}>
                      <div className="flex items-center justify-between">
                        <span className="font-semibold flex items-center gap-1.5"><Sparkles className="w-3.5 h-3.5 text-[#02d2e3]" /> {ind.code} · {ind.label}</span>
                        <span className="font-mono text-[10px] uppercase text-[#02d2e3]">{ind.severity}</span>
                      </div>
                      {ind.matched_terms.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {ind.matched_terms.map((t) => (
                            <span key={t} className="px-2 py-0.5 rounded bg-[#02d2e3]/15 text-[#02d2e3] font-mono text-[10px]">{t}</span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
