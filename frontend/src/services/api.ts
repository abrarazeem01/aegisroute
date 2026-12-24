import type {
  AuditLogItem,
  GraphEdge,
  GraphNode,
  IntelligenceRecord,
  Investigation,
  NotificationItem,
  PreCheckResult,
  RiskCluster,
  UserProfile,
  UserSessionItem,
} from '../types';

const RAW_API_BASE = ((import.meta.env.VITE_API_BASE_URL as string | undefined) || '/api/v1').replace(/\/+$/, '');
const API_BASE = RAW_API_BASE.endsWith('/api/v1') ? RAW_API_BASE : `${RAW_API_BASE}/api/v1`;

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const token = localStorage.getItem('aegis_token');
  const headers: Record<string, string> = {
    ...(init?.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...((init?.headers as Record<string, string>) || {}),
  };
  const res = await fetch(`${API_BASE}${path}`, { ...init, headers });
  if (!res.ok) {
    const errText = await res.text().catch(() => 'Request failed');
    let msg = errText;
    try {
      const parsed = JSON.parse(errText);
      msg = parsed.detail || errText;
    } catch {
      /* keep raw */
    }
    throw new Error(msg || `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  health: () =>
    request<{
      status: string;
      model_version: string;
      model_metrics: Record<string, number | string>;
      pipeline_stages: string[];
    }>('/health'),

  login: (email: string, password: string, supabaseAccessToken?: string) => {
    const payload: { email: string; password: string; supabase_access_token?: string } = {
      email,
      password,
      ...(supabaseAccessToken ? { supabase_access_token: supabaseAccessToken } : {}),
    };
    return request<{ access_token: string; mfa_required: boolean; user: UserProfile }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  register: (payload: { full_name: string; email: string; password: string; role: string; organization: string }) =>
    request<{ access_token: string; verification_sent: boolean; user: UserProfile }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  logout: () => request<{ ok: boolean }>('/auth/logout', { method: 'POST' }),

  me: () => request<UserProfile>('/auth/me'),

  sessions: () => request<{ items: UserSessionItem[] }>('/auth/sessions'),

  revokeSession: (sessionId: string) => request<{ ok: boolean }>(`/auth/sessions/${sessionId}`, { method: 'DELETE' }),

  mfaEnroll: () => request<{ provisioning_uri: string; issuer: string; account: string }>('/auth/mfa/enroll', { method: 'POST' }),

  mfaVerify: (code: string) =>
    request<{ mfa_enabled: boolean }>('/auth/mfa/verify', {
      method: 'POST',
      body: JSON.stringify({ code }),
    }),

  updateProfile: (payload: Partial<UserProfile>) =>
    request<UserProfile>('/settings/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  adminUsers: () => request<{ items: UserProfile[] }>('/admin/users'),

  adminUpdateRole: (userId: string, role: 'Lead Analyst' | 'Investigator') =>
    request<UserProfile>(`/admin/users/${userId}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    }),

  overview: () =>
    request<{
      totals: Record<string, number>;
      risk_distribution: { name: string; value: number }[];
      corridor_distribution: { corridor: string; count: number }[];
      language_distribution: { language: string; code: string; count: number }[];
      hub_distribution: { hub: string; count: number }[];
      recent_records: IntelligenceRecord[];
      recent_activity: AuditLogItem[];
      intelligence_status: string;
    }>('/dashboard/overview'),

  precheck: (payload: { text: string; corridor: string; source_type: string; city_hub: string; category: string }) =>
    request<PreCheckResult>('/precheck', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  precheckUpload: (formData: FormData) =>
    request<PreCheckResult>('/precheck/upload', {
      method: 'POST',
      body: formData,
    }),

  intelligence: (params: { search?: string; risk_category?: string; corridor?: string; language?: string; source_type?: string }) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v && v !== 'All') qs.set(k, v);
    });
    return request<{ count: number; items: IntelligenceRecord[] }>(`/intelligence?${qs.toString()}`);
  },

  saveRecord: (id: string, payload: { user_id?: string; private_note?: string; collection_name?: string }) =>
    request<{ saved: boolean }>(`/intelligence/${id}/save`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  savedRecords: (userId: string) => request<{ items: IntelligenceRecord[] }>(`/saved?user_id=${encodeURIComponent(userId)}`),

  investigations: (status = 'All') => request<{ items: Investigation[] }>(`/investigations?status=${encodeURIComponent(status)}`),

  createInvestigation: (payload: { title: string; summary: string; corridor: string; priority: string }) =>
    request<Investigation>('/investigations', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateInvestigation: (id: string, payload: { status?: string; priority?: string; observation?: string; author?: string }) =>
    request<Investigation>(`/investigations/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  graph: (entityType = 'All') =>
    request<{ backend_mode: string; node_count: number; edge_count: number; nodes: GraphNode[]; edges: GraphEdge[] }>(
      `/graph?entity_type=${encodeURIComponent(entityType)}`
    ),

  clusters: () => request<{ items: RiskCluster[]; note: string }>('/clusters'),

  accommodation: () =>
    request<{ items: IntelligenceRecord[]; similarity_pairs: { source: string; target: string; similarity: number }[] }>('/accommodation'),

  analytics: () =>
    request<{
      totals: Record<string, number>;
      risk_distribution: { name: string; value: number }[];
      corridor_distribution: { corridor: string; count: number }[];
      language_distribution: { language: string; code: string; count: number }[];
      hub_distribution: { hub: string; count: number }[];
      timeline: { period: string; high: number; elevated: number; moderate: number; low: number }[];
      model_metrics: Record<string, number | string>;
    }>('/analytics'),

  notifications: () => request<{ items: NotificationItem[] }>('/notifications'),

  markNotificationRead: (id: string) => request<{ ok: boolean }>(`/notifications/${id}/read`, { method: 'POST' }),

  audit: () => request<{ items: AuditLogItem[] }>('/audit'),

  datasetsStatus: () =>
    request<{
      generated_at: string;
      seed: number;
      datasets: Record<string, { exists: boolean; rows: number; sha256: string }>;
      splits: { ratio: string; train: number; val: number; test: number };
      processed_images_count: number;
      processed_images: string[];
    }>('/datasets/status'),

  runForgery: (formData: FormData) =>
    request<{
      job_code: string;
      sensitivity: string;
      forgery_score: number;
      verdict: string;
      exif_stripped: boolean;
      faces_redacted_count: number;
      artifact_sha256: string;
      redacted_image_url: string;
      gradcam_image_url: string | null;
      model_version: string;
    }>('/forgery', { method: 'POST', body: formData }),

  runPrivacyBlur: (formData: FormData) =>
    request<{
      job_code: string;
      exif_stripped: boolean;
      faces_redacted_count: number;
      artifact_sha256: string;
      redacted_image_url: string;
      privacy_gate: string;
    }>('/privacy-blur', { method: 'POST', body: formData }),

  runNlpCoercion: (payload: { text: string; corridor: string; language_hint?: string }) =>
    request<{
      job_code: string;
      language: string;
      corridor: string;
      nlp_coercion_score: number;
      pii_redacted_count: number;
      redacted_text: string;
      artifact_sha256: string;
      triggered_indicators: { code: string; label: string; severity: string; matched_terms: string[]; explanation: string }[];
      model_version: string;
    }>('/nlp-coercion', { method: 'POST', body: JSON.stringify(payload) }),

  runRoomsMatch: (formData: FormData) =>
    request<{
      job_code: string;
      city_hub: string;
      hostel_type: string;
      listed_rent_pkr: number;
      deposit_pkr: number;
      deposit_to_rent_ratio: number;
      hub_median_pkr: number;
      rent_z_score: number;
      perceptual_hash: string | null;
      similar_listings: { record_code: string; city_hub: string; similarity: number }[];
      room_condition: {
        lighting_score: number;
        structure_edge_score: number;
        clutter_variance: number;
        condition_flags: string[];
      };
      flags: string[];
      room_risk_score: number;
      risk_category: string;
      victim_protection_steps: string[];
      redacted_image_url: string | null;
    }>('/rooms/match', { method: 'POST', body: formData }),

  runOcrTriage: (formData: FormData) =>
    request<{
      job_code: string;
      engine: string;
      rvl_cdip_class: string;
      extracted_blocks: string[];
      ocr_risk_score: number;
      exif_stripped: boolean;
      redacted_image_url: string;
    }>('/ocr-triage', { method: 'POST', body: formData }),

  runFusion: (payload: {
    corridor: string;
    forgery_score: number;
    faces_redacted_count: number;
    nlp_coercion_score: number;
    room_risk_score: number;
    ocr_risk_score: number;
    rent_z_score?: number;
    deposit_to_rent_ratio?: number;
    fusion_engine?: 'lightgbm' | 'ann_mlp';
    source_job_ids: string[];
    summary_text: string;
  }) =>
    request<{
      record_code: string;
      fusion_engine: string;
      fused_risk_score: number;
      risk_category: string;
      shap_factors: { feature: string; contribution: number }[];
      source_job_ids: string[];
      model_version: string;
    }>('/fusion', { method: 'POST', body: JSON.stringify(payload) }),

  exportUrl: (format: 'pdf' | 'csv' | 'json') => `${API_BASE}/reports/export?format=${format}`,
};
