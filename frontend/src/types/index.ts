export type ThemeId = 'obsidian' | 'arctic' | 'emerald' | 'crimson' | 'midnight';

export type RiskCategory = 'Low' | 'Moderate' | 'Elevated' | 'High';

export type AppRole = 'Admin' | 'Lead Analyst' | 'Investigator';

export interface UserProfile {
  id: string;
  full_name: string;
  email: string;
  role: AppRole;
  organization: string;
  designation: string;
  department: string;
  country: string;
  preferred_language: string;
  time_zone: string;
  theme_preference: ThemeId;
  mfa_enabled: boolean;
  notification_preferences: Record<string, boolean>;
  created_at: string;
}

export interface UserSessionItem {
  id: string;
  device_label: string;
  user_agent: string;
  created_at: string;
  last_active_at: string;
  revoked: number;
}

export interface TriggeredIndicator {
  code: string;
  label: string;
  severity: 'high' | 'medium' | 'low';
  matched_terms: string[];
  explanation: string;
}

export interface IntelligenceRecord {
  id: string;
  record_code: string;
  source_type: string;
  language: string;
  category: string;
  corridor: string;
  city_hub: string;
  redacted_text: string;
  artifact_sha256: string;
  perceptual_hash?: string | null;
  redacted_image_path?: string | null;
  exif_stripped: boolean;
  faces_redacted_count: number;
  risk_score: number;
  risk_category: RiskCategory;
  model_version: string;
  confidence: number;
  triggered_indicators: TriggeredIndicator[];
  missing_verification: string[];
  suggested_questions: string[];
  safe_next_steps: string[];
  forgery_score: number;
  gradcam_artifact_path?: string | null;
  cluster_code?: string | null;
  submitted_by?: string;
  submitted_by_name?: string;
  submitted_by_email?: string;
  created_at: string;
  private_note?: string;
  collection_name?: string;
}

export interface PreCheckResult extends IntelligenceRecord {
  pii_redacted_count: number;
  redacted_image_url?: string | null;
  gradcam_image_url?: string | null;
  entities_linked_to_graph: number;
  disclaimer: string;
  safe_referrals: { name: string; purpose: string; note: string }[];
  nlp_coercion_score: number;
  ml_fusion_probability: number;
}

export interface RiskCluster {
  id: string;
  cluster_code: string;
  title: string;
  cluster_type: string;
  corridor: string;
  risk_category: RiskCategory;
  confidence: number;
  member_count: number;
  shared_identifiers: string[];
  provenance_summary: string;
  first_seen_at: string;
  last_seen_at: string;
}

export interface Investigation {
  id: string;
  case_code: string;
  title: string;
  summary: string;
  status: 'Open' | 'Under Review' | 'Escalated' | 'Resolved' | 'Archived';
  priority: 'Low' | 'Medium' | 'High' | 'Critical';
  corridor: string;
  owner_id: string;
  owner_name?: string;
  owner_email?: string;
  linked_record_ids: string[];
  observations: { author: string; note: string; ts: string }[];
  created_at: string;
  updated_at: string;
}

export interface GraphNode {
  id: string;
  type: 'Phone' | 'Handle' | 'PaymentTag' | 'AgencyClaim' | 'Corridor' | 'ListingCluster' | 'ImageHash';
  label: string;
  risk_category: RiskCategory;
  risk_score: number;
  metadata?: Record<string, unknown>;
}

export interface GraphEdge {
  source: string;
  target: string;
  relation: 'SHARED_IN' | 'PROMOTES' | 'CO_OCCURS_WITH' | 'LINKS_TO_HOUSING';
  weight: number;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  severity: 'info' | 'warning' | 'high' | 'success';
  is_read: boolean;
  link_path?: string;
  created_at: string;
}

export interface AuditLogItem {
  id: number;
  actor_email: string;
  actor_role: string;
  action: string;
  resource_type: string;
  resource_id: string;
  metadata: Record<string, unknown>;
  created_at: string;
}
