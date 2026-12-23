import React, { useState } from 'react';
import { FileSearch, UploadCloud } from 'lucide-react';
import { api } from '../../services/api';
import { useJobStore } from '../../contexts/JobStoreContext';
import { PageHeader } from '../../components/shared/Primitives';

export function OcrTriagePage() {
  const { jobs, activeJobIdByModule, enqueueJob } = useJobStore();
  const [file, setFile] = useState<File | null>(null);

  const moduleJobs = jobs.filter((j) => j.module === 'ocr-triage');
  const activeJob =
    moduleJobs.find((j) => j.id === activeJobIdByModule['ocr-triage']) || moduleJobs[0] || null;
  const result = activeJob?.result as Awaited<ReturnType<typeof api.runOcrTriage>> | undefined;

  const handleRun = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    const fd = new FormData();
    fd.append('file', file);
    await enqueueJob({
      module: 'ocr-triage',
      title: `OCR Triage: ${file.name}`,
      route: '/ocr-triage',
      runner: () => api.runOcrTriage(fd),
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="MODULE 05 · DOCUMENT TRIAGE"
        title="OCR & Doc Triage"
        subtitle="Extract text blocks from flyers, contracts, or slips and classify into RVL-CDIP document categories."
      />

      <div className="grid lg:grid-cols-12 gap-6">
        <form onSubmit={handleRun} className="lg:col-span-5 glass-panel rounded-3xl p-6 space-y-4 h-fit">
          <label className="flex flex-col items-center justify-center gap-2 p-8 rounded-2xl border border-dashed cursor-pointer hover:border-[#02d2e3]" style={{ borderColor: 'var(--border-strong)', background: 'var(--bg-input)' }}>
            <UploadCloud className="w-7 h-7 text-[#02d2e3]" />
            <div className="text-xs font-semibold text-center">{file ? file.name : 'Select document or flyer image'}</div>
            <input type="file" accept="image/*" required className="hidden" onChange={(e) => setFile(e.target.files?.[0] || null)} />
          </label>
          <button type="submit" disabled={!file || activeJob?.status === 'running'} className="w-full aegis-btn-primary rounded-xl py-3 text-xs flex items-center justify-center gap-2">
            <FileSearch className="w-4 h-4" />
            {activeJob?.status === 'running' ? 'Extracting...' : 'Run OCR & Doc Triage'}
          </button>
        </form>

        <div className="lg:col-span-7 glass-panel-elevated rounded-3xl p-6 space-y-4">
          {!result ? (
            <div className="text-xs py-16 text-center" style={{ color: 'var(--text-muted)' }}>
              Upload a document image to extract OCR blocks and classify its RVL-CDIP category.
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <div className="font-mono text-xs text-[#02d2e3]">{result.job_code} · Engine: {result.engine}</div>
                  <div className="font-display text-xl font-bold uppercase">{result.rvl_cdip_class}</div>
                </div>
                <span className="px-3 py-1 rounded-full text-xs font-mono bg-[#02d2e3]/15 text-[#02d2e3]">
                  OCR Risk: {result.ocr_risk_score.toFixed(1)}
                </span>
              </div>

              <div className="space-y-1.5">
                <div className="text-[10px] font-mono uppercase" style={{ color: 'var(--text-muted)' }}>Extracted Blocks</div>
                <div className="space-y-1.5 max-h-48 overflow-y-auto">
                  {result.extracted_blocks.map((blk, i) => (
                    <div key={i} className="p-2.5 rounded-xl text-xs font-mono" style={{ background: 'var(--bg-input)', color: 'var(--text-secondary)' }}>
                      {blk}
                    </div>
                  ))}
                </div>
              </div>

              <img src={result.redacted_image_url} alt="OCR preview" className="w-full max-h-56 object-contain rounded-2xl border border-white/10 bg-black/30" />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
