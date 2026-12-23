import React, { useEffect, useState } from 'react';
import { Lock, ShieldCheck, UploadCloud } from 'lucide-react';
import { api } from '../../services/api';
import { useJobStore } from '../../contexts/JobStoreContext';
import { PageHeader } from '../../components/shared/Primitives';

export function PrivacyBlurPage() {
  const { jobs, activeJobIdByModule, enqueueJob } = useJobStore();
  const [file, setFile] = useState<File | null>(null);
  const [beforeUrl, setBeforeUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!file) {
      setBeforeUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setBeforeUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const moduleJobs = jobs.filter((j) => j.module === 'privacy-blur');
  const activeJob =
    moduleJobs.find((j) => j.id === activeJobIdByModule['privacy-blur']) || moduleJobs[0] || null;
  const result = activeJob?.result as Awaited<ReturnType<typeof api.runPrivacyBlur>> | undefined;

  const handleRun = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    const fd = new FormData();
    fd.append('file', file);
    await enqueueJob({
      module: 'privacy-blur',
      title: `Privacy Blur: ${file.name}`,
      route: '/privacy-blur',
      runner: () => api.runPrivacyBlur(fd),
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="MODULE 02 · CRYPTOGRAPHIC PRIVACY GATE"
        title="YOLO Face Redaction & EXIF Gate"
        subtitle="Automatically strips EXIF metadata, blurs detected faces, and computes SHA-256 hashes prior to storage."
      />

      <div className="grid lg:grid-cols-12 gap-6">
        <form onSubmit={handleRun} className="lg:col-span-5 glass-panel rounded-3xl p-6 space-y-4 h-fit">
          <label className="flex flex-col items-center justify-center gap-2 p-8 rounded-2xl border border-dashed cursor-pointer hover:border-[#02d2e3]" style={{ borderColor: 'var(--border-strong)', background: 'var(--bg-input)' }}>
            <UploadCloud className="w-7 h-7 text-[#02d2e3]" />
            <div className="text-xs font-semibold text-center">{file ? file.name : 'Select portrait or flyer image'}</div>
            <input type="file" accept="image/*" required className="hidden" onChange={(e) => setFile(e.target.files?.[0] || null)} />
          </label>
          <button type="submit" disabled={!file || activeJob?.status === 'running'} className="w-full aegis-btn-primary rounded-xl py-3 text-xs flex items-center justify-center gap-2">
            <Lock className="w-4 h-4" />
            {activeJob?.status === 'running' ? 'Redacting...' : 'Run Privacy Redaction'}
          </button>
        </form>

        <div className="lg:col-span-7 glass-panel-elevated rounded-3xl p-6 space-y-4">
          {!result ? (
            <div className="text-xs py-16 text-center" style={{ color: 'var(--text-muted)' }}>
              Upload an image to inspect before/after face redaction and SHA-256 / EXIF badges.
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-3 py-1 rounded-full text-xs font-mono bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5" /> EXIF Stripped: {result.exif_stripped ? 'TRUE' : 'FALSE'}
                </span>
                <span className="px-3 py-1 rounded-full text-xs font-mono bg-[#02d2e3]/15 text-[#02d2e3] border border-[#02d2e3]/35">
                  Faces Redacted: {result.faces_redacted_count}
                </span>
              </div>

              <div className="text-[11px] font-mono break-all p-3 rounded-xl" style={{ background: 'var(--bg-input)', color: 'var(--text-secondary)' }}>
                SHA-256: {result.artifact_sha256}
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                {beforeUrl && (
                  <div className="space-y-1.5">
                    <div className="text-[10px] font-mono uppercase" style={{ color: 'var(--text-muted)' }}>Before (Local Preview)</div>
                    <img src={beforeUrl} alt="Before redaction" className="w-full h-56 object-contain rounded-xl border border-white/10 bg-black/30" />
                  </div>
                )}
                <div className="space-y-1.5">
                  <div className="text-[10px] font-mono uppercase text-[#02d2e3]">After (Redacted & Persisted)</div>
                  <img src={result.redacted_image_url} alt="After redaction" className="w-full h-56 object-contain rounded-xl border border-[#02d2e3]/40 bg-black/30" />
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
