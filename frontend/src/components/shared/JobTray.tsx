import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Activity, ArrowUpRight, CheckCircle2, ChevronDown, ChevronUp, Loader2, Trash2, XCircle } from 'lucide-react';
import { useJobStore } from '../../contexts/JobStoreContext';

export function JobTray() {
  const { jobs, setActiveJobForModule, clearCompleted } = useJobStore();
  const navigate = useNavigate();
  const [expanded, setExpanded] = useState(false);

  if (jobs.length === 0) return null;

  const runningCount = jobs.filter((j) => j.status === 'running' || j.status === 'queued').length;
  const doneCount = jobs.filter((j) => j.status === 'done').length;

  return (
    <div className="fixed bottom-4 right-4 z-40 w-[340px] max-w-[calc(100vw-2rem)]">
      <div className="glass-panel-elevated rounded-2xl overflow-hidden border" style={{ borderColor: runningCount > 0 ? '#02d2e3' : 'var(--border-strong)' }}>
        <button
          type="button"
          onClick={() => setExpanded((e) => !e)}
          className="w-full px-4 py-2.5 flex items-center justify-between text-xs"
        >
          <div className="flex items-center gap-2 font-mono">
            {runningCount > 0 ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#02d2e3]" />
            ) : (
              <Activity className="w-3.5 h-3.5 text-[#02d2e3]" />
            )}
            <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>
              Active & Completed Jobs
            </span>
            <span className="px-1.5 py-0.5 rounded bg-[#02d2e3]/15 text-[#02d2e3] text-[10px]">
              {runningCount} run · {doneCount} done
            </span>
          </div>
          {expanded ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
        </button>

        {expanded && (
          <div className="border-t max-h-64 overflow-y-auto p-2.5 space-y-2" style={{ borderColor: 'var(--border-subtle)' }}>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={clearCompleted}
                className="text-[10px] font-mono inline-flex items-center gap-1 hover:underline"
                style={{ color: 'var(--text-muted)' }}
              >
                <Trash2 className="w-3 h-3" /> Clear completed
              </button>
            </div>
            {jobs.slice(0, 12).map((job) => (
              <div
                key={job.id}
                className="p-2.5 rounded-xl text-xs flex items-center justify-between gap-2"
                style={{ background: 'var(--bg-input)', border: '1px solid var(--border-subtle)' }}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    {job.status === 'running' || job.status === 'queued' ? (
                      <Loader2 className="w-3 h-3 animate-spin text-[#02d2e3] flex-shrink-0" />
                    ) : job.status === 'done' ? (
                      <CheckCircle2 className="w-3 h-3 text-emerald-400 flex-shrink-0" />
                    ) : (
                      <XCircle className="w-3 h-3 text-rose-400 flex-shrink-0" />
                    )}
                    <span className="font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
                      {job.title}
                    </span>
                  </div>
                  <div className="text-[10px] font-mono uppercase mt-0.5" style={{ color: 'var(--text-muted)' }}>
                    {job.module} · {job.status}
                  </div>
                </div>
                {job.status === 'done' && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveJobForModule(job.module, job.id);
                      navigate(job.route);
                    }}
                    className="px-2 py-1 rounded-lg text-[10px] font-mono inline-flex items-center gap-1 flex-shrink-0 bg-[#02d2e3]/15 text-[#02d2e3] border border-[#02d2e3]/40"
                  >
                    Open Result <ArrowUpRight className="w-3 h-3" />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
