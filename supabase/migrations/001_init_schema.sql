-- =============================================================================
-- AEGISROUTE — Supabase / PostgreSQL Initial Schema & RLS Policies
-- Privacy-first, compartmentalized intelligence schema with RBAC & audit trail
-- Roles: Admin | Investigator | Lead Analyst
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Custom Enums
DO $$ BEGIN
    CREATE TYPE app_role AS ENUM ('Admin', 'Lead Analyst', 'Investigator');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE risk_category AS ENUM ('Low', 'Moderate', 'Elevated', 'High');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE investigation_status AS ENUM ('Open', 'Under Review', 'Escalated', 'Resolved', 'Archived');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 1. Organizations / Workspaces
CREATE TABLE IF NOT EXISTS public.workspaces (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    slug TEXT UNIQUE NOT NULL,
    corridor_focus TEXT[] DEFAULT ARRAY['PK-GULF', 'PK-EU', 'PK-DOMESTIC'],
    default_language TEXT DEFAULT 'en',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. User Profiles (linked to auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    workspace_id UUID REFERENCES public.workspaces(id) ON DELETE SET NULL,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    avatar_url TEXT,
    organization TEXT DEFAULT 'AegisRoute Research Unit',
    designation TEXT DEFAULT 'Intelligence Analyst',
    department TEXT DEFAULT 'Anti-Trafficking & OSINT',
    country TEXT DEFAULT 'Pakistan',
    preferred_language TEXT DEFAULT 'en',
    time_zone TEXT DEFAULT 'Asia/Karachi',
    role app_role NOT NULL DEFAULT 'Investigator',
    theme_preference TEXT DEFAULT 'obsidian',
    mfa_enabled BOOLEAN DEFAULT false,
    notification_preferences JSONB DEFAULT '{"high_risk_alerts": true, "cluster_updates": true, "weekly_digest": false}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. Pre-Check & Intelligence Artifacts (Privacy-gated, redacted only)
CREATE TABLE IF NOT EXISTS public.intelligence_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID REFERENCES public.workspaces(id) ON DELETE CASCADE,
    submitted_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    record_code TEXT UNIQUE NOT NULL,
    source_type TEXT NOT NULL CHECK (source_type IN ('job_ad', 'flyer_image', 'agency_ad', 'accommodation', 'public_url', 'text_submission')),
    language TEXT NOT NULL DEFAULT 'en' CHECK (language IN ('en', 'ur', 'roman_ur', 'mixed')),
    category TEXT NOT NULL,
    corridor TEXT NOT NULL,
    city_hub TEXT,
    redacted_text TEXT NOT NULL,
    artifact_sha256 TEXT NOT NULL,
    perceptual_hash TEXT,
    redacted_image_path TEXT,
    exif_stripped BOOLEAN NOT NULL DEFAULT true,
    faces_redacted_count INTEGER NOT NULL DEFAULT 0,
    risk_score NUMERIC(5,2) NOT NULL CHECK (risk_score >= 0 AND risk_score <= 100),
    risk_category risk_category NOT NULL,
    model_version TEXT NOT NULL DEFAULT 'aegis-fusion-v1.0',
    confidence NUMERIC(4,3) NOT NULL DEFAULT 0.800,
    triggered_indicators JSONB NOT NULL DEFAULT '[]'::jsonb,
    missing_verification JSONB NOT NULL DEFAULT '[]'::jsonb,
    suggested_questions JSONB NOT NULL DEFAULT '[]'::jsonb,
    safe_next_steps JSONB NOT NULL DEFAULT '[]'::jsonb,
    forgery_score NUMERIC(4,3) DEFAULT 0.0,
    gradcam_artifact_path TEXT,
    cluster_id UUID,
    is_compartmentalized BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. Risk & Image Reuse Clusters
CREATE TABLE IF NOT EXISTS public.risk_clusters (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID REFERENCES public.workspaces(id) ON DELETE CASCADE,
    cluster_code TEXT UNIQUE NOT NULL,
    title TEXT NOT NULL,
    cluster_type TEXT NOT NULL CHECK (cluster_type IN ('recycled_image', 'listing_template', 'shared_identifier', 'accommodation_anomaly', 'corridor_spike')),
    corridor TEXT NOT NULL,
    risk_category risk_category NOT NULL,
    confidence NUMERIC(4,3) NOT NULL,
    member_count INTEGER NOT NULL DEFAULT 1,
    shared_identifiers JSONB NOT NULL DEFAULT '[]'::jsonb,
    provenance_summary TEXT NOT NULL,
    first_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    last_seen_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 5. Investigations (Compartmentalized case records)
CREATE TABLE IF NOT EXISTS public.investigations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID REFERENCES public.workspaces(id) ON DELETE CASCADE,
    case_code TEXT UNIQUE NOT NULL,
    title TEXT NOT NULL,
    summary TEXT NOT NULL,
    status investigation_status NOT NULL DEFAULT 'Open',
    priority TEXT NOT NULL DEFAULT 'Medium' CHECK (priority IN ('Low', 'Medium', 'High', 'Critical')),
    corridor TEXT NOT NULL,
    owner_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    assigned_investigators UUID[] DEFAULT '{}',
    linked_record_ids UUID[] DEFAULT '{}',
    observations JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 6. Saved Records & Bookmarks
CREATE TABLE IF NOT EXISTS public.saved_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    record_id UUID NOT NULL REFERENCES public.intelligence_records(id) ON DELETE CASCADE,
    private_note TEXT,
    collection_name TEXT DEFAULT 'General Watchlist',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (user_id, record_id)
);

-- 7. Immutable Audit Logs (append-only)
CREATE TABLE IF NOT EXISTS public.audit_logs (
    id BIGSERIAL PRIMARY KEY,
    workspace_id UUID REFERENCES public.workspaces(id) ON DELETE SET NULL,
    actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    actor_role TEXT,
    action TEXT NOT NULL,
    resource_type TEXT NOT NULL,
    resource_id TEXT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    ip_hash TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Prevent UPDATE/DELETE on immutable audit logs
CREATE OR REPLACE FUNCTION prevent_audit_mutation()
RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'audit_logs is immutable and append-only';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_audit_immutable ON public.audit_logs;
CREATE TRIGGER trg_audit_immutable
    BEFORE UPDATE OR DELETE ON public.audit_logs
    FOR EACH ROW EXECUTE FUNCTION prevent_audit_mutation();

-- 8. Notifications
CREATE TABLE IF NOT EXISTS public.notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    severity TEXT NOT NULL DEFAULT 'info' CHECK (severity IN ('info', 'warning', 'high', 'success')),
    is_read BOOLEAN NOT NULL DEFAULT false,
    link_path TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- =============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- =============================================================================
ALTER TABLE public.workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.intelligence_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.risk_clusters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.investigations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saved_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- Helper function: current user role
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS app_role AS $$
    SELECT role FROM public.profiles WHERE id = auth.uid();
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- Profiles: users read own + same workspace; update own only
CREATE POLICY "profiles_select_own_or_admin" ON public.profiles
    FOR SELECT USING (id = auth.uid() OR public.current_user_role() IN ('Admin', 'Lead Analyst'));
CREATE POLICY "profiles_update_own" ON public.profiles
    FOR UPDATE USING (id = auth.uid()) WITH CHECK (id = auth.uid());

-- Intelligence Records: non-compartmentalized visible to workspace; compartmentalized to Admin/Lead Analyst/submitter
CREATE POLICY "records_select_authorized" ON public.intelligence_records
    FOR SELECT USING (
        (NOT is_compartmentalized AND workspace_id IN (SELECT workspace_id FROM public.profiles WHERE id = auth.uid()))
        OR submitted_by = auth.uid()
        OR public.current_user_role() IN ('Admin', 'Lead Analyst')
    );
CREATE POLICY "records_insert_authenticated" ON public.intelligence_records
    FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

-- Investigations: owner, assigned investigator, Lead Analyst, or Admin
CREATE POLICY "investigations_select_scoped" ON public.investigations
    FOR SELECT USING (
        owner_id = auth.uid()
        OR auth.uid() = ANY(assigned_investigators)
        OR public.current_user_role() IN ('Admin', 'Lead Analyst')
    );
CREATE POLICY "investigations_insert_auth" ON public.investigations
    FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);
CREATE POLICY "investigations_update_scoped" ON public.investigations
    FOR UPDATE USING (
        owner_id = auth.uid()
        OR auth.uid() = ANY(assigned_investigators)
        OR public.current_user_role() IN ('Admin', 'Lead Analyst')
    );

-- Saved records: strictly private to owner
CREATE POLICY "saved_records_owner_only" ON public.saved_records
    FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- Audit logs: append by authenticated users; read by Admin / Lead Analyst only
CREATE POLICY "audit_insert_any_auth" ON public.audit_logs
    FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);
CREATE POLICY "audit_select_privileged" ON public.audit_logs
    FOR SELECT USING (public.current_user_role() IN ('Admin', 'Lead Analyst'));

-- Notifications: strictly private to recipient
CREATE POLICY "notifications_owner_only" ON public.notifications
    FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- Clusters: workspace read
CREATE POLICY "clusters_select_workspace" ON public.risk_clusters
    FOR SELECT USING (workspace_id IN (SELECT workspace_id FROM public.profiles WHERE id = auth.uid()) OR public.current_user_role() = 'Admin');

-- Storage bucket note: create private bucket 'redacted-artifacts' (public = false)
-- Access strictly via signed URLs issued by backend after RBAC verification.
