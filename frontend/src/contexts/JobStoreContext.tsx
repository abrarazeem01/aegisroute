import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useAuth } from './AuthContext';
import { isSupabaseConfigured, supabase } from '../services/supabase';

export type JobModule = 'forgery' | 'privacy-blur' | 'nlp-coercion' | 'rooms' | 'ocr-triage' | 'fusion';
export type JobStatus = 'queued' | 'running' | 'done' | 'failed';

export interface BackgroundJob<T = Record<string, unknown>> {
  id: string;
  module: JobModule;
  title: string;
  route: string;
  status: JobStatus;
  createdAt: string;
  completedAt?: string;
  result?: T;
  error?: string;
}

interface JobStoreContextValue {
  jobs: BackgroundJob[];
  activeJobIdByModule: Partial<Record<JobModule, string>>;
  setActiveJobForModule: (module: JobModule, jobId: string) => void;
  enqueueJob: <T>(opts: {
    module: JobModule;
    title: string;
    route: string;
    runner: () => Promise<T>;
  }) => Promise<BackgroundJob<T>>;
  clearCompleted: () => void;
}

const JobStoreContext = createContext<JobStoreContextValue | null>(null);

export function JobStoreProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const storageKey = `aegis_jobs_v1_${user?.id || 'anon'}`;

  const [jobs, setJobs] = useState<BackgroundJob[]>(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      return raw ? (JSON.parse(raw) as BackgroundJob[]) : [];
    } catch {
      return [];
    }
  });

  const [activeJobIdByModule, setActiveJobIdByModule] = useState<Partial<Record<JobModule, string>>>({});

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      setJobs(raw ? (JSON.parse(raw) as BackgroundJob[]) : []);
    } catch {
      setJobs([]);
    }
  }, [storageKey]);

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(jobs.slice(0, 40)));
    } catch {
      /* ignore quota errors */
    }
  }, [jobs, storageKey]);

  const setActiveJobForModule = useCallback((module: JobModule, jobId: string) => {
    setActiveJobIdByModule((prev) => ({ ...prev, [module]: jobId }));
  }, []);

  const enqueueJob = useCallback(
    async <T,>({
      module,
      title,
      route,
      runner,
    }: {
      module: JobModule;
      title: string;
      route: string;
      runner: () => Promise<T>;
    }): Promise<BackgroundJob<T>> => {
      const id = `job-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
      const initial: BackgroundJob<T> = {
        id,
        module,
        title,
        route,
        status: 'queued',
        createdAt: new Date().toISOString(),
      };
      setJobs((prev) => [initial as BackgroundJob, ...prev]);
      setActiveJobIdByModule((prev) => ({ ...prev, [module]: id }));

      // Transition to running and execute outside component lifecycle so route changes never abort it
      setJobs((prev) => prev.map((j) => (j.id === id ? { ...j, status: 'running' } : j)));

      try {
        const result = await runner();
        const completedAt = new Date().toISOString();
        const finished: BackgroundJob<T> = {
          ...initial,
          status: 'done',
          completedAt,
          result,
        };
        setJobs((prev) => prev.map((j) => (j.id === id ? (finished as BackgroundJob) : j)));

        // Optional Supabase submissions sync when signed in
        if (isSupabaseConfigured && supabase && user?.id) {
          void supabase
            .from('submissions')
            .insert({
              user_id: user.id,
              module,
              title,
              status: 'done',
              payload: result,
            })
            .then(() => {});
        }
        return finished;
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Job execution failed';
        const failed: BackgroundJob<T> = {
          ...initial,
          status: 'failed',
          completedAt: new Date().toISOString(),
          error: message,
        };
        setJobs((prev) => prev.map((j) => (j.id === id ? (failed as BackgroundJob) : j)));
        return failed;
      }
    },
    [user?.id]
  );

  const clearCompleted = useCallback(() => {
    setJobs((prev) => prev.filter((j) => j.status === 'queued' || j.status === 'running'));
  }, []);

  return (
    <JobStoreContext.Provider
      value={{
        jobs,
        activeJobIdByModule,
        setActiveJobForModule,
        enqueueJob,
        clearCompleted,
      }}
    >
      {children}
    </JobStoreContext.Provider>
  );
}

export function useJobStore() {
  const ctx = useContext(JobStoreContext);
  if (!ctx) throw new Error('useJobStore must be used inside JobStoreProvider');
  return ctx;
}
