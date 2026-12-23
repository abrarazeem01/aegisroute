import React, { useState } from 'react';
import { Eye, FileWarning, Flame, UploadCloud } from 'lucide-react';
import { api } from '../../services/api';
import { useJobStore } from '../../contexts/JobStoreContext';
import { PageHeader } from '../../components/shared/Primitives';

export function ForgeryPage() {
  const { jobs, activeJobIdByModule, enqueueJob } = useJobStore();
  const [file, setFile] = useState<File | null>(null);
  const [sensitivity, setSensitivity] = useState('standard');

  const moduleJobs = jobs.filter((j) => j.module === 'forgery');
  const activeJob =
    moduleJobs.find((j) => j.id === activeJobIdByModule.forgery) || moduleJobs[0] || null;
  const result = activeJob?.result as Awaited<ReturnType<typeof api.runForgery>> | undefined;
  const [showGradcam, setShowGradcam] = useState(true);

  const handleRun = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    const fd = new FormData();
    fd.append('file', file);
    fd.append('sensitivity', sensitivity);
    await enqueueJob({
      module: 'forgery',
      title: `Forgery: ${file.name}`,
      route: '/forgery',
      runner: () => api.runForgery(fd),
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="MODULE 01 · CONVNEXT / CNN FORENSICS"
        title="Document & Receipt Forgery"
        subtitle="Upload a payment slip, visa letter, or recruitment flyer to compute tamper probability and inspect Grad-CAM saliency heatmaps."
      />

      <div className="grid lg:grid-cols-12 gap-6">
        <form onSubmit={handleRun} className="lg:col-span-5 glass-panel rounded-3xl p-6 space-y-4 h-fit">
          <label className="flex flex-col items-center justify-center gap-2 p-8 rounded-2xl border border-dashed cursor-pointer transition-colors hover:border-[#02d2e3]" style={{ borderColor: 'var(--border-strong)', background: 'var(--bg-input)' }}>
            <UploadCloud className="w-7 h-7 text-[#02d2e3]" />
            <div className="text-xs font-semibold text-center">{file ? file.name : 'Drop or select flyer / receipt image'}</div>
            <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>PNG / JPG up to 8MB · EXIF stripped</div>
            <input type="file" accept="image/*" required className="hidden" onChange={(e) => setFile(e.target.files?.[0] || null)} />
          </label>

          <div>
            <label className="block text-[11px] font-mono uppercase mb-1.5" style={{ color: 'var(--text-muted)' }}>Sensitivity Profile</label>
            <select value={sensitivity} onChange={(e) => setSensitivity(e.target.value)} className="w-full aegis-input rounded-xl px-3 py-2.5 text-sm">
              <option value="standard">Standard (Balanced)</option>
              <option value="high">High (Strict Splicing / Font Artifacts)</option>
            </select>
          </div>

          <button type="submit" disabled={!file || activeJob?.status === 'running'} className="w-full aegis-btn-primary rounded-xl py-3 text-xs flex items-center justify-center gap-2">
            <Flame className="w-4 h-4" />
            {activeJob?.status === 'running' ? 'Running Forensics...' : 'Run Forgery Scan'}
          </button>
        </form>

        <div className="lg:col-span-7 glass-panel-elevated rounded-3xl p-6 space-y-4">
          {!result ? (
            <div className="text-xs py-16 text-center" style={{ color: 'var(--text-muted)' }}>
              {activeJob?.status === 'failed' ? `Error: ${activeJob.error}` : 'Upload an image and run Forgery Scan to view ConvNeXt/CNN score and Grad-CAM overlay.'}
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <div className="font-mono text-xs text-[#02d2e3]">{result.job_code}</div>
                  <div className="font-display text-xl font-bold">{result.verdict}</div>
                </div>
                <div className="px-3.5 py-1.5 rounded-full font-mono text-xs font-bold border border-[#02d2e3]/40 bg-[#02d2e3]/10 text-[#02d2e3]">
                  Forgery Score: {(result.forgery_score * 100).toFixed(1)}%
                </div>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>
                  SHA-256: {result.artifact_sha256.slice(0, 24)}...
                </span>
                {result.gradcam_image_url && (
                  <button
                    type="button"
                    onClick={() => setShowGradcam((s) => !s)}
                    className="aegis-btn-ghost px-3 py-1.5 rounded-xl text-xs inline-flex items-center gap-1.5"
                  >
                    <Eye className="w-3.5 h-3.5" /> {showGradcam ? 'Show Redacted Original' : 'Show Grad-CAM Heatmap'}
                  </button>
                )}
              </div>

              <div className="rounded-2xl overflow-hidden border border-white/10 bg-black/40">
                <img
                  src={showGradcam && result.gradcam_image_url ? result.gradcam_image_url : result.redacted_image_url}
                  alt="Forgery analysis preview"
                  className="w-full max-h-80 object-contain mx-auto"
                />
              </div>

              <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--text-secondary)' }}>
                <FileWarning className="w-4 h-4 text-[#02d2e3]" />
                <span>EXIF Stripped: {result.exif_stripped ? 'Yes' : 'No'} · Faces Blurred: {result.faces_redacted_count}</span>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
