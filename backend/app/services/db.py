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


def get_conn() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def hash_password(pw: str) -> str:
    return hashlib.sha256(f"aegis_salt_v1:{pw}".encode("utf-8")).hexdigest()


def init_and_seed_db() -> None:
    fixtures = generate_all_fixtures()
    with get_conn() as conn:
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
                notification_preferences TEXT DEFAULT '{"high_risk_alerts":true,"cluster_updates":true,"weekly_digest":false}',
                created_at TEXT NOT NULL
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

        # Seed default Lead Analyst account if empty
        existing_user = conn.execute("SELECT id FROM profiles LIMIT 1").fetchone()
        if not existing_user:
            now = datetime.now(timezone.utc).isoformat()
            users = [
                ("usr-admin-01", "Zainab Tariq", "admin@aegisroute.org", hash_password("AegisAdmin!2026"), "Admin", "Director of Counter-Trafficking Intelligence"),
                ("usr-lead-01", "Hamza Siddiqui", "analyst@aegisroute.org", hash_password("AegisAnalyst!2026"), "Lead Analyst", "Lead Corridor Intelligence Analyst"),
                ("usr-inv-01", "Ayesha Khan", "investigator@aegisroute.org", hash_password("AegisInv!2026"), "Investigator", "OSINT Case Investigator"),
            ]
            for uid, name, email, pwh, role, desig in users:
                conn.execute(
                    """INSERT INTO profiles (id, full_name, email, password_hash, role, designation, mfa_enabled, created_at)
                       VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
                    (uid, name, email, pwh, role, desig, 1 if role == "Admin" else 0, now),
                )

        existing_records = conn.execute("SELECT COUNT(*) AS c FROM intelligence_records").fetchone()["c"]
        if existing_records > 0:
            return

        # Seed intelligence records from generated synthetic text corpus
        sample_images = {
            0: FIXTURE_DIR / "images" / "flyer_tampered_1.png",
            1: FIXTURE_DIR / "images" / "flyer_clean_1.png",
            2: FIXTURE_DIR / "images" / "payment_slip_tampered.png",
            3: FIXTURE_DIR / "images" / "hostel_card_a.png",
            4: FIXTURE_DIR / "images" / "hostel_card_dup.png",
        }
        now_dt = datetime.now(timezone.utc)
        records_seeded = 0
        with open(fixtures["text_jsonl"], "r", encoding="utf-8") as f:
            lines = [json.loads(line) for line in f if line.strip()]

        # Seed first 17 distinct synthetic templates + 6 varied entries
        for idx, row in enumerate(lines[:23]):
            rec_id = str(uuid.uuid4())
            rec_code = f"AR-{2026}-{1001 + idx}"
            src_type = "accommodation" if "accommodation" in row["category"] else ("flyer_image" if idx in sample_images else "job_ad")
            img_bytes = None
            red_img_name = None
            faces_count = 0
            if idx in sample_images and sample_images[idx].exists():
                raw_bytes = sample_images[idx].read_bytes()
                red_bytes, img_meta = strip_exif_and_redact_faces(raw_bytes)
                img_bytes = red_bytes
                faces_count = img_meta["faces_redacted_count"]
                red_img_name = f"redacted_{rec_code}.png"
                (DATA_DIR.parent / "storage" / "redacted" / red_img_name).write_bytes(red_bytes)

            gate = apply_text_privacy_gate(row["text"])
            reuse_count = 4 if row["label"] == 1 and idx % 3 == 0 else (2 if row["label"] == 1 else 0)
            price_ratio = 2.6 if src_type == "accommodation" and row["label"] == 1 else 1.1
            result = run_screening_pipeline(
                text=row["text"],
                corridor=row["corridor"],
                source_type=src_type,
                image_bytes=img_bytes,
                artifact_id=rec_code,
                reuse_count=reuse_count,
                price_anomaly_ratio=price_ratio,
            )
            cluster_code = None
            if row["corridor"] == "PK-GULF" and row["label"] == 1:
                cluster_code = "CLU-GULF-01"
            elif row["corridor"] == "PK-EU" and row["label"] == 1:
                cluster_code = "CLU-EU-02"
            elif src_type == "accommodation" and row["label"] == 1:
                cluster_code = "CLU-HOSTEL-03"
            elif row["corridor"] == "PK-SEA" and row["label"] == 1:
                cluster_code = "CLU-SEA-04"

            ts = (now_dt - timedelta(hours=idx * 11 + 3)).isoformat()
            conn.execute(
                """
                INSERT INTO intelligence_records (
                    id, record_code, source_type, language, category, corridor, city_hub,
                    redacted_text, artifact_sha256, perceptual_hash, redacted_image_path,
                    exif_stripped, faces_redacted_count, risk_score, risk_category,
                    model_version, confidence, triggered_indicators, missing_verification,
                    suggested_questions, safe_next_steps, forgery_score, gradcam_artifact_path,
                    cluster_code, submitted_by, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    rec_id, rec_code, src_type, result["language"], row["category"], row["corridor"], row["city_hub"],
                    gate.redacted_text, gate.sha256, result["perceptual_hash"], red_img_name,
                    faces_count, result["risk_score"], result["risk_category"],
                    MODEL_VERSION, result["confidence"], json.dumps(result["triggered_indicators"]),
                    json.dumps(result["missing_verification"]), json.dumps(result["suggested_questions"]),
                    json.dumps(result["safe_next_steps"]), result["forgery_score"], result["gradcam_artifact_path"],
                    cluster_code, "usr-lead-01", ts,
                ),
            )
            graph_service.ingest_assessment_entities(
                record_code=rec_code,
                corridor=row["corridor"],
                risk_category=result["risk_category"],
                risk_score=result["risk_score"],
                redacted_entities=gate.redacted_entities,
                perceptual_hash=result["perceptual_hash"],
                source_type=src_type,
            )
            records_seeded += 1

        # Seed Risk Clusters
        clusters = [
            ("CLU-GULF-01", "Gulf Visit-Visa Fee Template Cluster", "listing_template", "PK-GULF", "High", 0.91, 6, ["TEL-***0192", "HDL-gulf_f", "PAY-***0841"], "Recurring urgent UAE/Saudi warehouse job notices requesting advance wallet transfers before embassy attestation."),
            ("CLU-EU-02", "Gujranwala-Sialkot Irregular Transit Ring", "corridor_spike", "PK-EU", "High", 0.88, 5, ["HDL-euro_r", "TEL-***0911"], "Cross-lingual Roman Urdu and Urdu advertisements referencing overland border crossing without bank statements."),
            ("CLU-HOSTEL-03", "Recycled Hostel & Token Deposit Cluster", "recycled_image", "PK-DOMESTIC", "Elevated", 0.84, 4, ["pHash:hostel_01", "TEL-***0883"], "Perceptually similar room cards reposted across Rawalpindi and Islamabad hubs at below-market rent."),
            ("CLU-SEA-04", "SEA Remote Crypto Bait Network", "shared_identifier", "PK-SEA", "High", 0.89, 3, ["HDL-sea_te", "TEL-***0618"], "High-salary overseas typing/crypto offers pairing free flights with passport retention clauses."),
        ]
        for code, title, ctype, corr, rcat, conf, mcount, ids, prov in clusters:
            conn.execute(
                """INSERT INTO risk_clusters (id, cluster_code, title, cluster_type, corridor, risk_category, confidence, member_count, shared_identifiers, provenance_summary, first_seen_at, last_seen_at)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                (str(uuid.uuid4()), code, title, ctype, corr, rcat, conf, mcount, json.dumps(ids), prov, (now_dt - timedelta(days=14)).isoformat(), now_dt.isoformat()),
            )

        # Seed Investigations
        invs = [
            ("INV-2026-014", "PK-GULF Advance Wallet Pattern Review", "Correlating six redacted flyers referencing visit-to-work conversion fees in Lahore and Rawalpindi.", "Under Review", "High", "PK-GULF", "usr-lead-01",
             [{"author": "Hamza Siddiqui", "note": "Clustered 3 matching payment cues; flagged for passive monitoring only.", "ts": (now_dt - timedelta(days=2)).isoformat()}]),
            ("INV-2026-019", "Recycled Islamabad/Rawalpindi Hostel Card Cluster", "Verifying perceptual hash matches between below-market furnished studio listings requesting blind deposits.", "Open", "Medium", "PK-DOMESTIC", "usr-inv-01",
             [{"author": "Ayesha Khan", "note": "Two images share high dHash similarity after slight Gaussian blur.", "ts": (now_dt - timedelta(days=1)).isoformat()}]),
            ("INV-2026-022", "SEA Scam-Compound Tech Lure Assessment", "Reviewing multilingual Urdu/English remote crypto offers referencing passport retention by HR.", "Escalated", "Critical", "PK-SEA", "usr-admin-01",
             [{"author": "Zainab Tariq", "note": "Escalated internally for executive briefing summary. Zero direct outreach authorized.", "ts": now_dt.isoformat()}]),
        ]
        for code, title, summary, status, prio, corr, owner, obs in invs:
            conn.execute(
                """INSERT INTO investigations (id, case_code, title, summary, status, priority, corridor, owner_id, linked_record_ids, observations, created_at, updated_at)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                (str(uuid.uuid4()), code, title, summary, status, prio, corr, owner, "[]", json.dumps(obs), (now_dt - timedelta(days=5)).isoformat(), now_dt.isoformat()),
            )

        # Seed Notifications
        notifs = [
            ("High-risk corridor spike detected", "PK-EU irregular transit pattern cues rose 18% in synthetic monitoring window.", "high", "/clusters"),
            ("New perceptual image match", "Two hostel cards matched above 85% dHash similarity after privacy redaction.", "warning", "/accommodation"),
            ("Model evaluation completed", "aegis-fusion-v1.0 verified on offline zero-download priors.", "success", "/analytics"),
        ]
        for title, msg, sev, path in notifs:
            conn.execute(
                """INSERT INTO notifications (id, user_id, title, message, severity, is_read, link_path, created_at)
                   VALUES (?, 'usr-lead-01', ?, ?, ?, 0, ?, ?)""",
                (str(uuid.uuid4()), title, msg, sev, path, now_dt.isoformat()),
            )

        # Initial Audit Log
        conn.execute(
            """INSERT INTO audit_logs (actor_email, actor_role, action, resource_type, resource_id, metadata, created_at)
               VALUES ('system@aegisroute.org', 'System', 'SEED_SYNTHETIC_FIXTURES', 'database', 'init', ?, ?)""",
            (json.dumps({"records_seeded": records_seeded, "model_version": MODEL_VERSION}), now_dt.isoformat()),
        )


def log_audit(actor_email: str, actor_role: str, action: str, resource_type: str, resource_id: str = "", metadata: Optional[Dict[str, Any]] = None) -> None:
    with get_conn() as conn:
        conn.execute(
            """INSERT INTO audit_logs (actor_email, actor_role, action, resource_type, resource_id, metadata, created_at)
               VALUES (?, ?, ?, ?, ?, ?, ?)""",
            (actor_email, actor_role, action, resource_type, resource_id, json.dumps(metadata or {}), datetime.now(timezone.utc).isoformat()),
        )
