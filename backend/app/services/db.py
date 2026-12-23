"""Persistent SQLite database mirroring the Supabase PostgreSQL DDL for AegisRoute.

Seeds strictly synthetic, privacy-redacted intelligence records, risk clusters,
investigations, notifications, and entity graph links on first run.
"""
from __future__ import annotations

import hashlib
import json
import sqlite3
import uuid
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional

from app.core.config import DATA_DIR, FIXTURE_DIR, MODEL_VERSION
from app.core.privacy import apply_text_privacy_gate, strip_exif_and_redact_faces
from app.ml.pipeline import run_screening_pipeline
from app.services.graph_service import graph_service
from data_loader.generator import generate_all_fixtures

DB_PATH = DATA_DIR / "aegisroute.db"
_DB_INITIALIZED = False


def _raw_conn() -> sqlite3.Connection:
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def get_conn() -> sqlite3.Connection:
    global _DB_INITIALIZED
    if not _DB_INITIALIZED or not DB_PATH.exists():
        init_and_seed_db()
    return _raw_conn()


def hash_password(pw: str) -> str:
    return hashlib.sha256(f"aegis_salt_v1:{pw}".encode("utf-8")).hexdigest()


def init_and_seed_db() -> None:
    global _DB_INITIALIZED
    with _raw_conn() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS profiles (
                id TEXT PRIMARY KEY,
                full_name TEXT NOT NULL,
                email TEXT UNIQUE NOT NULL,
                password_hash TEXT NOT NULL,
                role TEXT NOT NULL DEFAULT 'Investigator',
                organization TEXT DEFAULT 'AegisRoute Intelligence Lab',
                designation TEXT DEFAULT 'Senior Intelligence Analyst',
                department TEXT DEFAULT 'Anti-Trafficking & OSINT',
                country TEXT DEFAULT 'Pakistan',
                preferred_language TEXT DEFAULT 'en',
                time_zone TEXT DEFAULT 'Asia/Karachi',
                theme_preference TEXT DEFAULT 'obsidian',
                mfa_enabled INTEGER DEFAULT 0,
                totp_secret TEXT DEFAULT '',
                notification_preferences TEXT DEFAULT '{"high_risk_alerts":true,"cluster_updates":true,"weekly_digest":false}',
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS user_sessions (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                token TEXT UNIQUE NOT NULL,
                device_label TEXT NOT NULL,
                user_agent TEXT DEFAULT '',
                created_at TEXT NOT NULL,
                last_active_at TEXT NOT NULL,
                revoked INTEGER DEFAULT 0
            );

            CREATE TABLE IF NOT EXISTS intelligence_records (
                id TEXT PRIMARY KEY,
                record_code TEXT UNIQUE NOT NULL,
                source_type TEXT NOT NULL,
                language TEXT NOT NULL,
                category TEXT NOT NULL,
                corridor TEXT NOT NULL,
                city_hub TEXT NOT NULL,
                redacted_text TEXT NOT NULL,
                artifact_sha256 TEXT NOT NULL,
                perceptual_hash TEXT,
                redacted_image_path TEXT,
                exif_stripped INTEGER DEFAULT 1,
                faces_redacted_count INTEGER DEFAULT 0,
                risk_score REAL NOT NULL,
                risk_category TEXT NOT NULL,
                model_version TEXT NOT NULL,
                confidence REAL NOT NULL,
                triggered_indicators TEXT NOT NULL,
                missing_verification TEXT NOT NULL,
                suggested_questions TEXT NOT NULL,
                safe_next_steps TEXT NOT NULL,
                forgery_score REAL DEFAULT 0.0,
                gradcam_artifact_path TEXT,
                cluster_code TEXT,
                submitted_by TEXT,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS risk_clusters (
                id TEXT PRIMARY KEY,
                owner_id TEXT NOT NULL DEFAULT '',
                cluster_code TEXT UNIQUE NOT NULL,
                title TEXT NOT NULL,
                cluster_type TEXT NOT NULL,
                corridor TEXT NOT NULL,
                risk_category TEXT NOT NULL,
                confidence REAL NOT NULL,
                member_count INTEGER NOT NULL,
                shared_identifiers TEXT NOT NULL,
                provenance_summary TEXT NOT NULL,
                first_seen_at TEXT NOT NULL,
                last_seen_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS investigations (
                id TEXT PRIMARY KEY,
                case_code TEXT UNIQUE NOT NULL,
                title TEXT NOT NULL,
                summary TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'Open',
                priority TEXT NOT NULL DEFAULT 'Medium',
                corridor TEXT NOT NULL,
                owner_id TEXT,
                linked_record_ids TEXT DEFAULT '[]',
                observations TEXT DEFAULT '[]',
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS saved_records (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                record_id TEXT NOT NULL,
                private_note TEXT DEFAULT '',
                collection_name TEXT DEFAULT 'Priority Watchlist',
                created_at TEXT NOT NULL,
                UNIQUE(user_id, record_id)
            );

            CREATE TABLE IF NOT EXISTS audit_logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                actor_email TEXT,
                actor_role TEXT,
                action TEXT NOT NULL,
                resource_type TEXT NOT NULL,
                resource_id TEXT,
                metadata TEXT DEFAULT '{}',
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS notifications (
                id TEXT PRIMARY KEY,
                user_id TEXT,
                title TEXT NOT NULL,
                message TEXT NOT NULL,
                severity TEXT NOT NULL,
                is_read INTEGER DEFAULT 0,
                link_path TEXT,
                created_at TEXT NOT NULL
            );
            """
        )

        # Ensure totp_secret column exists on older DBs
        cols = [r["name"] for r in conn.execute("PRAGMA table_info(profiles)").fetchall()]
        if "totp_secret" not in cols:
            conn.execute("ALTER TABLE profiles ADD COLUMN totp_secret TEXT DEFAULT ''")

        # Remove legacy placeholder accounts if present
        conn.execute(
            "DELETE FROM profiles WHERE email IN ('admin@aegisroute.org', 'analyst@aegisroute.org', 'investigator@aegisroute.org')"
        )

        # Provision workspace accounts strictly for the 7 authorized team members (exactly ONE Admin: Abrar)
        now = datetime.now(timezone.utc).isoformat()
        roster = [
            ("usr-abrar-01", "Abrar", "abrar@aegisroute.org", hash_password("Abrar!Aegis2026"), "Admin", "Director of Counter-Trafficking Intelligence"),
            ("usr-monam-01", "Monam", "monam@aegisroute.org", hash_password("Monam!Aegis2026"), "Lead Analyst", "Lead Corridor Intelligence Analyst"),
            ("usr-sulaman-01", "Sulaman", "sulaman@aegisroute.org", hash_password("Sulaman!Aegis2026"), "Lead Analyst", "Cross-Lingual OSINT Lead"),
            ("usr-umer-01", "Umer Sial", "umer.sial@aegisroute.org", hash_password("Umer!Aegis2026"), "Investigator", "Corridor & Recruitment Investigator"),
            ("usr-abdullah-01", "Abdullah Malik", "abdullah.malik@aegisroute.org", hash_password("Abdullah!Aegis2026"), "Investigator", "Accommodation & Forensics Investigator"),
            ("usr-sharjeel-01", "Sharjeel", "sharjeel@aegisroute.org", hash_password("Sharjeel!Aegis2026"), "Investigator", "Entity Graph & Cluster Investigator"),
            ("usr-saad-01", "Saad Ashraf", "saad.ashraf@aegisroute.org", hash_password("Saad!Aegis2026"), "Investigator", "OSINT Field Intelligence Investigator"),
        ]
        for uid, name, email, pwh, role, desig in roster:
            existing = conn.execute("SELECT id FROM profiles WHERE id=? OR lower(email)=lower(?)", (uid, email)).fetchone()
            if not existing:
                conn.execute(
                    """INSERT INTO profiles (id, full_name, email, password_hash, role, designation, mfa_enabled, created_at)
                       VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
                    (uid, name, email, pwh, role, desig, 0, now),
                )
        # Enforce single-Admin invariant
        conn.execute("UPDATE profiles SET role='Admin' WHERE id='usr-abrar-01'")
        conn.execute("UPDATE profiles SET role='Investigator' WHERE id!='usr-abrar-01' AND role='Admin'")

        # Ensure owner_id column exists on risk_clusters for older DBs
        rc_cols = [r["name"] for r in conn.execute("PRAGMA table_info(risk_clusters)").fetchall()]
        if "owner_id" not in rc_cols:
            conn.execute("ALTER TABLE risk_clusters ADD COLUMN owner_id TEXT NOT NULL DEFAULT ''")

        # Purge any previously seeded synthetic/dummy records so dashboards only show real user-fetched/submitted data
        conn.execute("DELETE FROM intelligence_records WHERE record_code LIKE 'AR-2026-10%' AND submitted_by IN ('usr-lead-01', 'usr-monam-01', 'usr-sulaman-01', 'usr-umer-01', 'usr-abdullah-01', 'usr-sharjeel-01', 'usr-saad-01') AND length(artifact_sha256) = 64 AND id IN (SELECT id FROM intelligence_records WHERE record_code BETWEEN 'AR-2026-1001' AND 'AR-2026-1023')")
        conn.execute("DELETE FROM risk_clusters WHERE owner_id = ''")
        conn.execute("DELETE FROM investigations WHERE case_code IN ('INV-2026-014', 'INV-2026-019', 'INV-2026-022')")
        conn.execute("DELETE FROM notifications WHERE user_id = 'usr-lead-01'")
        conn.execute("DELETE FROM audit_logs WHERE action = 'SEED_SYNTHETIC_FIXTURES'")
    _DB_INITIALIZED = True


def log_audit(actor_email: str, actor_role: str, action: str, resource_type: str, resource_id: str = "", metadata: Optional[Dict[str, Any]] = None) -> None:
    with get_conn() as conn:
        conn.execute(
            """INSERT INTO audit_logs (actor_email, actor_role, action, resource_type, resource_id, metadata, created_at)
               VALUES (?, ?, ?, ?, ?, ?, ?)""",
            (actor_email, actor_role, action, resource_type, resource_id, json.dumps(metadata or {}), datetime.now(timezone.utc).isoformat()),
        )
