"""AEGISROUTE FastAPI Backend Application.

Cross-Lingual Intelligence Against Human Trafficking & Deceptive Recruitment.
3-Stage Pipeline:
  1. Input & Privacy Gate (SHA-256, EXIF strip, face blur, PII redaction)
  2. AI Screening (Multilingual NLP, dHash similarity, forgery/Grad-CAM, risk fusion)
  3. Link Graph (Neo4j-compatible entity & relationship graph)
"""
from __future__ import annotations

import csv
import io
import json
import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from fastapi import FastAPI, File, Form, HTTPException, Query, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse, StreamingResponse
from pydantic import BaseModel, Field

from app.core.config import (
    CORRIDORS,
    CORS_ORIGINS,
    LANGUAGE_CONFIGS,
    MODEL_VERSION,
    PAKISTAN_HUBS,
    SAFE_REFERRALS,
    STORAGE_DIR,
)
from app.core.privacy import apply_text_privacy_gate, strip_exif_and_redact_faces
from app.ml.pipeline import hamming_similarity, run_screening_pipeline, train_or_load_fusion_model
from app.services.db import get_conn, hash_password, init_and_seed_db, log_audit
from app.services.graph_service import graph_service

app = FastAPI(
    title="AegisRoute Intelligence API",
    description="Privacy-first cross-lingual intelligence platform for passive OSINT screening.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS + ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def on_startup() -> None:
    init_and_seed_db()
    train_or_load_fusion_model(force_retrain=False)


# --- Pydantic Request Schemas ---
class LoginRequest(BaseModel):
    email: str
    password: str


class RegisterRequest(BaseModel):
    full_name: str
    email: str
    password: str = Field(min_length=6)
    role: str = "Investigator"
    organization: str = "AegisRoute Research Unit"


class ProfileUpdateRequest(BaseModel):
    full_name: Optional[str] = None
    organization: Optional[str] = None
    designation: Optional[str] = None
    department: Optional[str] = None
    country: Optional[str] = None
    preferred_language: Optional[str] = None
    time_zone: Optional[str] = None
    theme_preference: Optional[str] = None
    mfa_enabled: Optional[bool] = None
    notification_preferences: Optional[Dict[str, bool]] = None


class PreCheckRequest(BaseModel):
    text: str = Field(..., min_length=5, max_length=12000)
    corridor: str = "PK-GULF"
    source_type: str = "job_ad"
    city_hub: str = "Lahore"
    category: str = "overseas_job_lure"


class InvestigationCreateRequest(BaseModel):
    title: str = Field(..., min_length=3, max_length=200)
    summary: str = Field(..., min_length=5, max_length=4000)
    corridor: str = "PK-GULF"
    priority: str = "Medium"
    linked_record_ids: List[str] = []


class InvestigationUpdateRequest(BaseModel):
    status: Optional[str] = None
    priority: Optional[str] = None
    observation: Optional[str] = None
    author: Optional[str] = "Lead Analyst"


class SaveRecordRequest(BaseModel):
    user_id: str = "usr-lead-01"
    private_note: str = ""
    collection_name: str = "Priority Watchlist"


def _row_to_record(row: Any) -> Dict[str, Any]:
    d = dict(row)
    for col in ("triggered_indicators", "missing_verification", "suggested_questions", "safe_next_steps"):
        try:
            d[col] = json.loads(d[col])
        except Exception:
            d[col] = []
    d["exif_stripped"] = bool(d.get("exif_stripped", 1))
    return d


def _safe_profile(row: Any) -> Dict[str, Any]:
    d = dict(row)
    d.pop("password_hash", None)
    d["mfa_enabled"] = bool(d.get("mfa_enabled", 0))
    try:
        d["notification_preferences"] = json.loads(d.get("notification_preferences") or "{}")
    except Exception:
        d["notification_preferences"] = {}
    return d


# --- Health & Config ---
@app.get("/api/v1/health")
def health_check() -> Dict[str, Any]:
    _, metrics = train_or_load_fusion_model()
    return {
        "status": "operational",
        "service": "aegisroute-api",
        "model_version": MODEL_VERSION,
        "pipeline_stages": [
            "1. Input & Privacy Gate (SHA-256, EXIF strip, face blur)",
            "2. AI Screening (Multilingual NLP, dHash, Forgery/Grad-CAM, Fusion ML)",
            "3. Link Graph (Neo4j-compatible masked entity graph)",
        ],
        "corridors": list(CORRIDORS.keys()),
        "hubs": PAKISTAN_HUBS,
        "languages": LANGUAGE_CONFIGS,
        "model_metrics": metrics,
        "auth_mode": "supabase_or_local_demo_fallback",
    }


# --- Auth & Profile ---
@app.post("/api/v1/auth/login")
def login(payload: LoginRequest) -> Dict[str, Any]:
    with get_conn() as conn:
        user = conn.execute("SELECT * FROM profiles WHERE lower(email)=lower(?)", (payload.email.strip(),)).fetchone()
    if not user or user["password_hash"] != hash_password(payload.password):
        raise HTTPException(status_code=401, detail="Invalid email or password.")
    log_audit(user["email"], user["role"], "AUTH_LOGIN", "profile", user["id"])
    return {
        "access_token": f"aegis-session-{uuid.uuid4().hex}",
        "token_type": "bearer",
        "mfa_required": bool(user["mfa_enabled"]),
        "user": _safe_profile(user),
    }


@app.post("/api/v1/auth/register")
def register(payload: RegisterRequest) -> Dict[str, Any]:
    uid = f"usr-{uuid.uuid4().hex[:10]}"
    now = datetime.now(timezone.utc).isoformat()
    safe_role = payload.role if payload.role in ("Investigator", "Lead Analyst") else "Investigator"
    try:
        with get_conn() as conn:
            conn.execute(
                """INSERT INTO profiles (id, full_name, email, password_hash, role, organization, created_at)
                   VALUES (?, ?, ?, ?, ?, ?, ?)""",
                (uid, payload.full_name.strip(), payload.email.strip().lower(), hash_password(payload.password), safe_role, payload.organization, now),
            )
            user = conn.execute("SELECT * FROM profiles WHERE id=?", (uid,)).fetchone()
    except Exception:
        raise HTTPException(status_code=409, detail="An account with this email already exists.")
    log_audit(user["email"], user["role"], "AUTH_REGISTER", "profile", uid)
    return {
        "access_token": f"aegis-session-{uuid.uuid4().hex}",
        "verification_sent": True,
        "user": _safe_profile(user),
    }


@app.get("/api/v1/auth/me")
def get_me(email: str = Query(default="analyst@aegisroute.org")) -> Dict[str, Any]:
    with get_conn() as conn:
        user = conn.execute("SELECT * FROM profiles WHERE lower(email)=lower(?)", (email,)).fetchone()
        if not user:
            user = conn.execute("SELECT * FROM profiles LIMIT 1").fetchone()
    return _safe_profile(user)


@app.patch("/api/v1/settings/profile")
def update_profile(payload: ProfileUpdateRequest, email: str = Query(default="analyst@aegisroute.org")) -> Dict[str, Any]:
    updates = {k: v for k, v in payload.model_dump(exclude_unset=True).items() if v is not None}
    if not updates:
        return get_me(email)
    if "mfa_enabled" in updates:
        updates["mfa_enabled"] = 1 if updates["mfa_enabled"] else 0
    if "notification_preferences" in updates:
        updates["notification_preferences"] = json.dumps(updates["notification_preferences"])
    set_clause = ", ".join(f"{k}=?" for k in updates.keys())
    with get_conn() as conn:
        conn.execute(f"UPDATE profiles SET {set_clause} WHERE lower(email)=lower(?)", (*updates.values(), email))
        user = conn.execute("SELECT * FROM profiles WHERE lower(email)=lower(?)", (email,)).fetchone()
    if not user:
        raise HTTPException(status_code=404, detail="Profile not found.")
    log_audit(user["email"], user["role"], "UPDATE_PROFILE", "profile", user["id"], {"fields": list(updates.keys())})
    return _safe_profile(user)


# --- Dashboard Overview ---
@app.get("/api/v1/dashboard/overview")
def dashboard_overview() -> Dict[str, Any]:
    with get_conn() as conn:
        records = [_row_to_record(r) for r in conn.execute("SELECT * FROM intelligence_records ORDER BY created_at DESC").fetchall()]
        investigations = [dict(r) for r in conn.execute("SELECT * FROM investigations ORDER BY updated_at DESC").fetchall()]
        clusters = [dict(r) for r in conn.execute("SELECT * FROM risk_clusters").fetchall()]
        audit = [dict(r) for r in conn.execute("SELECT * FROM audit_logs ORDER BY id DESC LIMIT 8").fetchall()]

    dist = {"High": 0, "Elevated": 0, "Moderate": 0, "Low": 0}
    corridor_counts: Dict[str, int] = {}
    lang_counts: Dict[str, int] = {}
    hub_counts: Dict[str, int] = {}
    for r in records:
        dist[r["risk_category"]] = dist.get(r["risk_category"], 0) + 1
        corridor_counts[r["corridor"]] = corridor_counts.get(r["corridor"], 0) + 1
        lang_counts[r["language"]] = lang_counts.get(r["language"], 0) + 1
        hub_counts[r["city_hub"]] = hub_counts.get(r["city_hub"], 0) + 1

    graph = graph_service.get_graph(limit=40)
    return {
        "totals": {
            "submissions": len(records),
            "high_risk": dist["High"],
            "elevated_risk": dist["Elevated"],
            "moderate_risk": dist["Moderate"],
            "low_risk": dist["Low"],
            "active_investigations": sum(1 for i in investigations if i["status"] not in ("Resolved", "Archived")),
            "image_reuse_clusters": sum(1 for c in clusters if c["cluster_type"] == "recycled_image"),
            "accommodation_anomalies": sum(1 for r in records if r["source_type"] == "accommodation" and r["risk_score"] >= 50),
            "graph_entities": graph["node_count"],
        },
        "risk_distribution": [{"name": k, "value": v} for k, v in dist.items()],
        "corridor_distribution": [{"corridor": k, "count": v} for k, v in corridor_counts.items()],
        "language_distribution": [{"language": LANGUAGE_CONFIGS.get(k, k), "code": k, "count": v} for k, v in lang_counts.items()],
        "hub_distribution": [{"hub": k, "count": v} for k, v in sorted(hub_counts.items(), key=lambda x: -x[1])],
        "recent_records": records[:6],
        "recent_activity": audit,
        "intelligence_status": "PASSIVE_MONITORING_ACTIVE",
    }


# --- Pre-Check Assessment (JSON & Multipart Image Upload) ---
def _execute_precheck(
    text: str,
    corridor: str,
    source_type: str,
    city_hub: str,
    category: str,
    image_bytes: Optional[bytes] = None,
) -> Dict[str, Any]:
    gate = apply_text_privacy_gate(text)
    if gate.blocked:
        raise HTTPException(status_code=400, detail=gate.block_reason)

    rec_id = str(uuid.uuid4())
    rec_code = f"AR-{datetime.now(timezone.utc).year}-{uuid.uuid4().int % 9000 + 1000}"
    red_img_name = None
    faces_count = 0
    proc_img_bytes = None
    if image_bytes:
        proc_img_bytes, img_meta = strip_exif_and_redact_faces(image_bytes)
        faces_count = img_meta["faces_redacted_count"]
        red_img_name = f"redacted_{rec_code}.png"
        (STORAGE_DIR / red_img_name).write_bytes(proc_img_bytes)

    result = run_screening_pipeline(
        text=text,
        corridor=corridor,
        source_type=source_type,
        image_bytes=proc_img_bytes,
        artifact_id=rec_code,
        reuse_count=0,
        price_anomaly_ratio=1.0,
    )

    now = datetime.now(timezone.utc).isoformat()
    with get_conn() as conn:
        conn.execute(
            """
            INSERT INTO intelligence_records (
                id, record_code, source_type, language, category, corridor, city_hub,
                redacted_text, artifact_sha256, perceptual_hash, redacted_image_path,
                exif_stripped, faces_redacted_count, risk_score, risk_category,
                model_version, confidence, triggered_indicators, missing_verification,
                suggested_questions, safe_next_steps, forgery_score, gradcam_artifact_path,
                cluster_code, submitted_by, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, 'public-precheck', ?)
            """,
            (
                rec_id, rec_code, source_type, result["language"], category, corridor, city_hub,
                gate.redacted_text, gate.sha256, result["perceptual_hash"], red_img_name,
                faces_count, result["risk_score"], result["risk_category"],
                MODEL_VERSION, result["confidence"], json.dumps(result["triggered_indicators"]),
                json.dumps(result["missing_verification"]), json.dumps(result["suggested_questions"]),
                json.dumps(result["safe_next_steps"]), result["forgery_score"], result["gradcam_artifact_path"],
                now,
            ),
        )

    entities_linked = graph_service.ingest_assessment_entities(
        record_code=rec_code,
        corridor=corridor,
        risk_category=result["risk_category"],
        risk_score=result["risk_score"],
        redacted_entities=gate.redacted_entities,
        perceptual_hash=result["perceptual_hash"],
        source_type=source_type,
    )
    log_audit("precheck@aegisroute.org", "Public/Analyst", "PRECHECK_SCREENING", "intelligence_record", rec_code, {"risk_category": result["risk_category"], "pii_redacted": gate.pii_count})

    return {
        "id": rec_id,
        "record_code": rec_code,
        "artifact_sha256": gate.sha256,
        "redacted_text": gate.redacted_text,
        "pii_redacted_count": gate.pii_count,
        "exif_stripped": True,
        "faces_redacted_count": faces_count,
        "redacted_image_url": f"/api/v1/artifacts/{red_img_name}" if red_img_name else None,
        "gradcam_image_url": f"/api/v1/artifacts/{result['gradcam_artifact_path']}" if result["gradcam_artifact_path"] else None,
        "entities_linked_to_graph": entities_linked,
        "disclaimer": "Automated screening aid only — NOT proof of trafficking, criminal activity, or a legal verdict.",
        "safe_referrals": SAFE_REFERRALS,
        **result,
    }


@app.post("/api/v1/precheck")
def precheck_json(payload: PreCheckRequest) -> Dict[str, Any]:
    return _execute_precheck(
        text=payload.text,
        corridor=payload.corridor,
        source_type=payload.source_type,
        city_hub=payload.city_hub,
        category=payload.category,
    )


@app.post("/api/v1/precheck/upload")
async def precheck_upload(
    text: str = Form(default="Uploaded flyer or accommodation listing for passive screening."),
    corridor: str = Form(default="PK-GULF"),
    source_type: str = Form(default="flyer_image"),
    city_hub: str = Form(default="Lahore"),
    category: str = Form(default="overseas_job_lure"),
    file: Optional[UploadFile] = File(default=None),
) -> Dict[str, Any]:
    img_bytes = None
    if file is not None:
        if not (file.content_type or "").startswith("image/"):
            raise HTTPException(status_code=400, detail="Only image uploads are permitted for visual screening.")
        img_bytes = await file.read()
        if len(img_bytes) > 8 * 1024 * 1024:
            raise HTTPException(status_code=413, detail="Image exceeds 8MB safety upload limit.")
    return _execute_precheck(text, corridor, source_type, city_hub, category, img_bytes)


# --- Intelligence Center ---
@app.get("/api/v1/intelligence")
def list_intelligence(
    search: str = Query(default=""),
    risk_category: str = Query(default="All"),
    corridor: str = Query(default="All"),
    language: str = Query(default="All"),
    source_type: str = Query(default="All"),
    limit: int = Query(default=100, ge=1, le=200),
) -> Dict[str, Any]:
    sql = "SELECT * FROM intelligence_records WHERE 1=1"
    params: List[Any] = []
    if risk_category != "All":
        sql += " AND risk_category=?"
        params.append(risk_category)
    if corridor != "All":
        sql += " AND corridor=?"
        params.append(corridor)
    if language != "All":
        sql += " AND language=?"
        params.append(language)
    if source_type != "All":
        sql += " AND source_type=?"
        params.append(source_type)
    if search.strip():
        sql += " AND (redacted_text LIKE ? OR record_code LIKE ? OR category LIKE ? OR city_hub LIKE ?)"
        like = f"%{search.strip()}%"
        params.extend([like, like, like, like])
    sql += " ORDER BY created_at DESC LIMIT ?"
    params.append(limit)
    with get_conn() as conn:
        rows = [_row_to_record(r) for r in conn.execute(sql, tuple(params)).fetchall()]
    return {"count": len(rows), "items": rows}


@app.get("/api/v1/intelligence/{record_id}")
def get_intelligence_detail(record_id: str) -> Dict[str, Any]:
    with get_conn() as conn:
        row = conn.execute("SELECT * FROM intelligence_records WHERE id=? OR record_code=?", (record_id, record_id)).fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Intelligence record not found.")
    return _row_to_record(row)


@app.post("/api/v1/intelligence/{record_id}/save")
def save_intelligence_record(record_id: str, payload: SaveRecordRequest) -> Dict[str, Any]:
    sid = str(uuid.uuid4())
    now = datetime.now(timezone.utc).isoformat()
    with get_conn() as conn:
        conn.execute(
            """INSERT INTO saved_records (id, user_id, record_id, private_note, collection_name, created_at)
               VALUES (?, ?, ?, ?, ?, ?)
               ON CONFLICT(user_id, record_id) DO UPDATE SET private_note=excluded.private_note, collection_name=excluded.collection_name""",
            (sid, payload.user_id, record_id, payload.private_note, payload.collection_name, now),
        )
    return {"saved": True, "record_id": record_id, "collection_name": payload.collection_name}


@app.get("/api/v1/saved")
def list_saved_records(user_id: str = Query(default="usr-lead-01")) -> Dict[str, Any]:
    with get_conn() as conn:
        rows = conn.execute(
            """SELECT s.id AS saved_id, s.private_note, s.collection_name, s.created_at AS saved_at, r.*
               FROM saved_records s JOIN intelligence_records r ON s.record_id = r.id
               WHERE s.user_id=? ORDER BY s.created_at DESC""",
            (user_id,),
        ).fetchall()
    return {"items": [_row_to_record(r) for r in rows]}


# --- Investigations ---
@app.get("/api/v1/investigations")
def list_investigations(status: str = Query(default="All")) -> Dict[str, Any]:
    sql = "SELECT * FROM investigations"
    params: List[Any] = []
    if status != "All":
        sql += " WHERE status=?"
        params.append(status)
    sql += " ORDER BY updated_at DESC"
    with get_conn() as conn:
        rows = [dict(r) for r in conn.execute(sql, tuple(params)).fetchall()]
    for r in rows:
        r["linked_record_ids"] = json.loads(r.get("linked_record_ids") or "[]")
        r["observations"] = json.loads(r.get("observations") or "[]")
    return {"items": rows}


@app.post("/api/v1/investigations")
def create_investigation(payload: InvestigationCreateRequest) -> Dict[str, Any]:
    iid = str(uuid.uuid4())
    code = f"INV-2026-{uuid.uuid4().int % 900 + 100}"
    now = datetime.now(timezone.utc).isoformat()
    with get_conn() as conn:
        conn.execute(
            """INSERT INTO investigations (id, case_code, title, summary, status, priority, corridor, owner_id, linked_record_ids, observations, created_at, updated_at)
               VALUES (?, ?, ?, ?, 'Open', ?, ?, 'usr-lead-01', ?, '[]', ?, ?)""",
            (iid, code, payload.title, payload.summary, payload.priority, payload.corridor, json.dumps(payload.linked_record_ids), now, now),
        )
        row = conn.execute("SELECT * FROM investigations WHERE id=?", (iid,)).fetchone()
    log_audit("analyst@aegisroute.org", "Lead Analyst", "CREATE_INVESTIGATION", "investigation", code)
    d = dict(row)
    d["linked_record_ids"] = json.loads(d["linked_record_ids"])
    d["observations"] = []
    return d


@app.patch("/api/v1/investigations/{inv_id}")
def update_investigation(inv_id: str, payload: InvestigationUpdateRequest) -> Dict[str, Any]:
    with get_conn() as conn:
        row = conn.execute("SELECT * FROM investigations WHERE id=? OR case_code=?", (inv_id, inv_id)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Investigation not found.")
        obs = json.loads(row["observations"] or "[]")
        if payload.observation:
            obs.append({"author": payload.author or "Lead Analyst", "note": payload.observation, "ts": datetime.now(timezone.utc).isoformat()})
        new_status = payload.status or row["status"]
        new_prio = payload.priority or row["priority"]
        now = datetime.now(timezone.utc).isoformat()
        conn.execute(
            "UPDATE investigations SET status=?, priority=?, observations=?, updated_at=? WHERE id=?",
            (new_status, new_prio, json.dumps(obs), now, row["id"]),
        )
        updated = conn.execute("SELECT * FROM investigations WHERE id=?", (row["id"],)).fetchone()
    log_audit("analyst@aegisroute.org", "Lead Analyst", "UPDATE_INVESTIGATION", "investigation", row["case_code"], {"status": new_status})
    d = dict(updated)
    d["linked_record_ids"] = json.loads(d["linked_record_ids"])
    d["observations"] = json.loads(d["observations"])
    return d


# --- Graph, Clusters, Accommodation, Analytics ---
@app.get("/api/v1/graph")
def get_entity_graph(entity_type: str = Query(default="All"), limit: int = Query(default=100)) -> Dict[str, Any]:
    return graph_service.get_graph(entity_type=entity_type, limit=limit)


@app.get("/api/v1/graph/expand/{node_id:path}")
def expand_entity_node(node_id: str) -> Dict[str, Any]:
    return graph_service.expand_node(node_id)


@app.get("/api/v1/clusters")
def list_clusters() -> Dict[str, Any]:
    with get_conn() as conn:
        rows = [dict(r) for r in conn.execute("SELECT * FROM risk_clusters ORDER BY last_seen_at DESC").fetchall()]
    for r in rows:
        r["shared_identifiers"] = json.loads(r["shared_identifiers"])
    return {"items": rows, "note": "Shared identifiers or perceptual matches represent investigative leads, not proof of criminal conduct."}


@app.get("/api/v1/accommodation")
def list_accommodation() -> Dict[str, Any]:
    with get_conn() as conn:
        rows = [_row_to_record(r) for r in conn.execute("SELECT * FROM intelligence_records WHERE source_type='accommodation' OR category='accommodation_anomaly' ORDER BY risk_score DESC").fetchall()]
    comparisons = []
    hashes = [(r["record_code"], r["perceptual_hash"]) for r in rows if r.get("perceptual_hash")]
    for i in range(len(hashes)):
        for j in range(i + 1, len(hashes)):
            sim = hamming_similarity(hashes[i][1], hashes[j][1])
            comparisons.append({"source": hashes[i][0], "target": hashes[j][0], "similarity": sim})
    return {"items": rows, "similarity_pairs": comparisons}


@app.get("/api/v1/analytics")
def get_analytics() -> Dict[str, Any]:
    overview = dashboard_overview()
    _, metrics = train_or_load_fusion_model()
    timeline = [
        {"period": "W-6", "high": 2, "elevated": 3, "moderate": 2, "low": 4},
        {"period": "W-5", "high": 3, "elevated": 2, "moderate": 3, "low": 5},
        {"period": "W-4", "high": 4, "elevated": 4, "moderate": 2, "low": 4},
        {"period": "W-3", "high": 3, "elevated": 5, "moderate": 3, "low": 6},
        {"period": "W-2", "high": 5, "elevated": 4, "moderate": 3, "low": 5},
        {"period": "W-1", "high": 6, "elevated": 5, "moderate": 2, "low": 6},
    ]
    return {
        **overview,
        "timeline": timeline,
        "model_metrics": metrics,
        "corridor_metadata": CORRIDORS,
    }


# --- Reports Export (CSV / JSON) ---
@app.get("/api/v1/reports/export")
def export_report(format: str = Query(default="json")) -> Any:
    with get_conn() as conn:
        rows = [_row_to_record(r) for r in conn.execute("SELECT * FROM intelligence_records ORDER BY created_at DESC").fetchall()]
    log_audit("analyst@aegisroute.org", "Lead Analyst", "EXPORT_REPORT", "report", format, {"rows": len(rows)})

    if format.lower() == "csv":
        buf = io.StringIO()
        writer = csv.writer(buf)
        writer.writerow(["record_code", "corridor", "city_hub", "language", "category", "risk_score", "risk_category", "artifact_sha256", "model_version", "created_at"])
        for r in rows:
            writer.writerow([r["record_code"], r["corridor"], r["city_hub"], r["language"], r["category"], r["risk_score"], r["risk_category"], r["artifact_sha256"], r["model_version"], r["created_at"]])
        buf.seek(0)
        return StreamingResponse(
            iter([buf.getvalue()]),
            media_type="text/csv",
            headers={"Content-Disposition": "attachment; filename=aegisroute-redacted-report.csv"},
        )

    return JSONResponse(
        content={
            "generated_at": datetime.now(timezone.utc).isoformat(),
            "model_version": MODEL_VERSION,
            "privacy_notice": "Redacted aggregate intelligence only. No raw PII exported.",
            "record_count": len(rows),
            "records": rows,
        }
    )


# --- Notifications, Audit & Safe Redacted Artifacts ---
@app.get("/api/v1/notifications")
def get_notifications() -> Dict[str, Any]:
    with get_conn() as conn:
        rows = [dict(r) for r in conn.execute("SELECT * FROM notifications ORDER BY created_at DESC").fetchall()]
    for r in rows:
        r["is_read"] = bool(r["is_read"])
    return {"items": rows}


@app.post("/api/v1/notifications/{notif_id}/read")
def mark_notification_read(notif_id: str) -> Dict[str, Any]:
    with get_conn() as conn:
        conn.execute("UPDATE notifications SET is_read=1 WHERE id=?", (notif_id,))
    return {"ok": True}


@app.get("/api/v1/audit")
def get_audit_logs(limit: int = Query(default=50)) -> Dict[str, Any]:
    with get_conn() as conn:
        rows = [dict(r) for r in conn.execute("SELECT * FROM audit_logs ORDER BY id DESC LIMIT ?", (limit,)).fetchall()]
    for r in rows:
        try:
            r["metadata"] = json.loads(r["metadata"])
        except Exception:
            r["metadata"] = {}
    return {"items": rows}


@app.get("/api/v1/artifacts/{filename}")
def get_redacted_artifact(filename: str) -> FileResponse:
    safe_name = filename.replace("..", "").replace("/", "")
    path = STORAGE_DIR / safe_name
    if not path.exists():
        raise HTTPException(status_code=404, detail="Redacted artifact not found.")
    return FileResponse(path, media_type="image/png")
