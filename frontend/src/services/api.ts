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
} from '../types';

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) || '/api/v1';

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
  health: () => request<{ status: string; model_version: string; model_metrics: Record<string, number | string>; pipeline_stages: string[] }>('/health'),

  login: (email: string, password: string) =>
    request<{ access_token: string; mfa_required: boolean; user: UserProfile }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  register: (payload: { full_name: string; email: string; password: string; role: string; organization: string }) =>
    request<{ access_token: string; verification_sent: boolean; user: UserProfile }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  me: (email?: string) => request<UserProfile>(`/auth/me${email ? `?email=${encodeURIComponent(email)}` : ''}`),

  updateProfile: (payload: Partial<UserProfile>, email?: string) =>
    request<UserProfile>(`/settings/profile${email ? `?email=${encodeURIComponent(email)}` : ''}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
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

  savedRecords: (userId = 'usr-lead-01') => request<{ items: IntelligenceRecord[] }>(`/saved?user_id=${userId}`),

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

  exportUrl: (format: 'csv' | 'json') => `${API_BASE}/reports/export?format=${format}`,
};
