"""AEGISROUTE FastAPI Backend Application.

Cross-Lingual Intelligence Against Human Trafficking & Deceptive Recruitment.
3-Stage Pipeline:
  1. Input & Privacy Gate (SHA-256, EXIF strip, face blur, PII redaction)
  2. AI Screening (Multilingual NLP, dHash similarity, forgery/Grad-CAM, risk fusion)
  3. Link Graph (Neo4j-compatible entity & relationship graph)
"""
from __future__ import annotations

import base64
import csv
import hashlib
import hmac
import io
import json
import time
import urllib.error
import urllib.request
import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from fastapi import FastAPI, File, Form, HTTPException, Query, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse, StreamingResponse
from pydantic import BaseModel, Field

from app.core.config import (
    ALLOW_DEMO_AUTH,
    CORRIDORS,
    CORS_ORIGINS,
    JWT_SECRET,
    LANGUAGE_CONFIGS,
    MODEL_VERSION,
    PAKISTAN_HUBS,
    SAFE_REFERRALS,
    STORAGE_DIR,
    SUPABASE_SERVICE_ROLE_KEY,
    SUPABASE_URL,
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
    supabase_access_token: Optional[str] = None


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
    d.pop("totp_secret", None)
    d["mfa_enabled"] = bool(d.get("mfa_enabled", 0))
    try:
        d["notification_preferences"] = json.loads(d.get("notification_preferences") or "{}")
    except Exception:
        d["notification_preferences"] = {}
    return d


def _sign_session_token(user_id: str, email: str) -> str:
    payload = json.dumps({"uid": user_id, "email": email, "jti": uuid.uuid4().hex[:12]}, separators=(",", ":")).encode("utf-8")
    b64 = base64.urlsafe_b64encode(payload).decode("ascii").rstrip("=")
    sig = hmac.new(JWT_SECRET.encode("utf-8"), b64.encode("ascii"), hashlib.sha256).hexdigest()
    return f"aegis-v1.{b64}.{sig}"


def _verify_session_token(token: str) -> Optional[Dict[str, str]]:
    if not token or not token.startswith("aegis-v1."):
        return None
    parts = token.split(".", 2)
    if len(parts) != 3:
        return None
    _, b64, sig = parts
    expected = hmac.new(JWT_SECRET.encode("utf-8"), b64.encode("ascii"), hashlib.sha256).hexdigest()
    if not hmac.compare_digest(sig, expected):
        return None
    try:
        padded = b64 + "=" * (-len(b64) % 4)
        data = json.loads(base64.urlsafe_b64decode(padded.encode("ascii")).decode("utf-8"))
        if isinstance(data, dict) and data.get("uid"):
            return data
    except Exception:
        return None
    return None


def _resolve_actor(request: Optional[Request] = None, email_hint: Optional[str] = None) -> Optional[Dict[str, Any]]:
    """Resolve authenticated user from Bearer token (stateless HMAC or DB user_sessions) or optional email hint."""
    token = None
    if request is not None:
        auth = request.headers.get("authorization") or ""
        if auth.lower().startswith("bearer "):
            token = auth.split(" ", 1)[1].strip()
    with get_conn() as conn:
        if token:
            sess = conn.execute(
                "SELECT user_id, revoked FROM user_sessions WHERE token=?",
                (token,),
            ).fetchone()
            if sess:
                if sess["revoked"]:
                    return None
                conn.execute(
                    "UPDATE user_sessions SET last_active_at=? WHERE token=?",
                    (datetime.now(timezone.utc).isoformat(), token),
                )
                row = conn.execute("SELECT * FROM profiles WHERE id=?", (sess["user_id"],)).fetchone()
                if row:
                    return _safe_profile(row)
            # Stateless HMAC verification for cross-instance serverless requests
            verified = _verify_session_token(token)
            if verified:
                row = conn.execute(
                    "SELECT * FROM profiles WHERE id=? OR lower(email)=lower(?)",
                    (verified["uid"], verified.get("email", "")),
                ).fetchone()
                if row:
                    return _safe_profile(row)
        if email_hint:
            row = conn.execute("SELECT * FROM profiles WHERE lower(email)=lower(?)", (email_hint.strip(),)).fetchone()
            if row:
                return _safe_profile(row)
    return None


def _require_actor(request: Request) -> Dict[str, Any]:
    actor = _resolve_actor(request)
    if not actor:
        raise HTTPException(status_code=401, detail="Authentication required.")
    return actor


def _require_admin(request: Request) -> Dict[str, Any]:
    actor = _resolve_actor(request)
    if not actor or actor.get("role") != "Admin":
        raise HTTPException(status_code=403, detail="Admin oversight clearance required.")
    return actor


@app.get("/")
def root() -> Dict[str, str]:
    return {
        "service": "aegisroute-api",
        "status": "operational",
        "docs": "/docs",
        "health": "/api/v1/health",
    }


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


def _verify_supabase_token(token: str, expected_email: str) -> Optional[Dict[str, Any]]:
    """Verify a Supabase Auth access token via Supabase Auth API or JWT claims fallback."""
    token = (token or "").strip()
    if not token:
        return None
    expected = expected_email.strip().lower()

    if SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY:
        url = f"{SUPABASE_URL.rstrip('/')}/auth/v1/user"
        req = urllib.request.Request(
            url,
            headers={
                "Authorization": f"Bearer {token}",
                "apikey": SUPABASE_SERVICE_ROLE_KEY,
            },
        )
        try:
            with urllib.request.urlopen(req, timeout=8) as resp:
                if resp.status == 200:
                    data = json.loads(resp.read().decode("utf-8"))
                    if (data.get("email") or "").strip().lower() == expected:
                        return data
        except Exception:
            return None
        return None

    # Fallback when backend env lacks SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY
    if not ALLOW_DEMO_AUTH:
        return None
    parts = token.split(".")
    if len(parts) != 3:
        return None
    try:
        padded = parts[1] + "=" * (-len(parts[1]) % 4)
        claims = json.loads(base64.urlsafe_b64decode(padded.encode("ascii")).decode("utf-8"))
        if (
            isinstance(claims, dict)
            and claims.get("aud") == "authenticated"
            and (claims.get("email") or "").strip().lower() == expected
            and str(claims.get("iss") or "").endswith(".supabase.co/auth/v1")
            and float(claims.get("exp") or 0) > time.time()
        ):
            return claims
    except Exception:
        return None
    return None


# --- Auth & Profile ---
@app.post("/api/v1/auth/login")
def login(payload: LoginRequest, request: Request) -> Dict[str, Any]:
    try:
        email_clean = payload.email.strip()
        sb_token = getattr(payload, "supabase_access_token", None)
        sb_user = _verify_supabase_token(sb_token, email_clean) if sb_token else None

        with get_conn() as conn:
            user = conn.execute("SELECT * FROM profiles WHERE lower(email)=lower(?)", (email_clean,)).fetchone()
            if sb_user is not None:
                new_hash = hash_password(payload.password)
                if user:
                    if user["password_hash"] != new_hash:
                        conn.execute("UPDATE profiles SET password_hash=? WHERE id=?", (new_hash, user["id"]))
                        user = conn.execute("SELECT * FROM profiles WHERE id=?", (user["id"],)).fetchone()
                else:
                    meta = sb_user.get("user_metadata") or {}
                    uid = f"usr-{uuid.uuid4().hex[:10]}"
                    now_iso = datetime.now(timezone.utc).isoformat()
                    full_name = str(meta.get("full_name") or email_clean.split("@")[0]).strip()
                    req_role = meta.get("role")
                    safe_role = req_role if req_role in ("Investigator", "Lead Analyst") else "Investigator"
                    conn.execute(
                        """INSERT INTO profiles (id, full_name, email, password_hash, role, organization, created_at)
                           VALUES (?, ?, ?, ?, ?, ?, ?)""",
                        (uid, full_name, email_clean.lower(), new_hash, safe_role, "AegisRoute Research Unit", now_iso),
                    )
                    user = conn.execute("SELECT * FROM profiles WHERE id=?", (uid,)).fetchone()
            elif not user or user["password_hash"] != hash_password(payload.password):
                raise HTTPException(status_code=401, detail="Invalid email or password.")
            token = _sign_session_token(user["id"], user["email"])
            now = datetime.now(timezone.utc).isoformat()
            ua = (request.headers.get("user-agent") or "Web Client")[:120]
            device_label = "Desktop Browser" if "Windows" in ua or "Macintosh" in ua or "Linux" in ua else "Mobile / Client"
            conn.execute(
                """INSERT INTO user_sessions (id, user_id, token, device_label, user_agent, created_at, last_active_at, revoked)
                   VALUES (?, ?, ?, ?, ?, ?, ?, 0)""",
                (f"sess-{uuid.uuid4().hex[:10]}", user["id"], token, device_label, ua, now, now),
            )
        log_audit(user["email"], user["role"], "AUTH_LOGIN", "profile", user["id"])
        return {
            "access_token": token,
            "token_type": "bearer",
            "mfa_required": bool(user["mfa_enabled"]),
            "user": _safe_profile(user),
        }
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Login failed: {type(exc).__name__}: {exc}")


@app.post("/api/v1/auth/register")
def register(payload: RegisterRequest, request: Request) -> Dict[str, Any]:
    uid = f"usr-{uuid.uuid4().hex[:10]}"
    now = datetime.now(timezone.utc).isoformat()
    safe_role = payload.role if payload.role in ("Investigator", "Lead Analyst") else "Investigator"
    token = _sign_session_token(uid, payload.email.strip().lower())
    ua = (request.headers.get("user-agent") or "Web Client")[:120]
    try:
        with get_conn() as conn:
            conn.execute(
                """INSERT INTO profiles (id, full_name, email, password_hash, role, organization, created_at)
                   VALUES (?, ?, ?, ?, ?, ?, ?)""",
                (uid, payload.full_name.strip(), payload.email.strip().lower(), hash_password(payload.password), safe_role, payload.organization, now),
            )
            conn.execute(
                """INSERT INTO user_sessions (id, user_id, token, device_label, user_agent, created_at, last_active_at, revoked)
                   VALUES (?, ?, ?, ?, ?, ?, ?, 0)""",
                (f"sess-{uuid.uuid4().hex[:10]}", uid, token, "New Registration Session", ua, now, now),
            )
            user = conn.execute("SELECT * FROM profiles WHERE id=?", (uid,)).fetchone()
    except Exception:
        raise HTTPException(status_code=409, detail="An account with this email already exists.")
    log_audit(user["email"], user["role"], "AUTH_REGISTER", "profile", uid)
    return {
        "access_token": token,
        "verification_sent": True,
        "user": _safe_profile(user),
    }


@app.post("/api/v1/auth/logout")
def logout(request: Request) -> Dict[str, Any]:
    auth = request.headers.get("authorization") or ""
    if auth.lower().startswith("bearer "):
        token = auth.split(" ", 1)[1].strip()
        with get_conn() as conn:
            conn.execute("UPDATE user_sessions SET revoked=1 WHERE token=?", (token,))
    return {"ok": True}


@app.get("/api/v1/auth/me")
def get_me(request: Request, email: Optional[str] = Query(default=None)) -> Dict[str, Any]:
    actor = _resolve_actor(request, email_hint=email)
    if not actor:
        raise HTTPException(status_code=401, detail="Not authenticated.")
    return actor


@app.get("/api/v1/auth/sessions")
def list_sessions(request: Request) -> Dict[str, Any]:
    actor = _resolve_actor(request)
    if not actor:
        raise HTTPException(status_code=401, detail="Not authenticated.")
    with get_conn() as conn:
        rows = [
            dict(r)
            for r in conn.execute(
                "SELECT id, device_label, user_agent, created_at, last_active_at, revoked FROM user_sessions WHERE user_id=? ORDER BY last_active_at DESC LIMIT 20",
                (actor["id"],),
            ).fetchall()
        ]
    return {"items": rows}


@app.delete("/api/v1/auth/sessions/{session_id}")
def revoke_session(session_id: str, request: Request) -> Dict[str, Any]:
    actor = _resolve_actor(request)
    if not actor:
        raise HTTPException(status_code=401, detail="Not authenticated.")
    with get_conn() as conn:
        conn.execute("UPDATE user_sessions SET revoked=1 WHERE id=? AND user_id=?", (session_id, actor["id"]))
    log_audit(actor["email"], actor["role"], "REVOKE_SESSION", "session", session_id)
    return {"ok": True}


@app.post("/api/v1/auth/mfa/enroll")
def mfa_enroll(request: Request) -> Dict[str, Any]:
    import pyotp
    actor = _resolve_actor(request)
    if not actor:
        raise HTTPException(status_code=401, detail="Not authenticated.")
    secret = pyotp.random_base32()
    uri = pyotp.totp.TOTP(secret).provisioning_uri(name=actor["email"], issuer_name="AegisRoute")
    with get_conn() as conn:
        conn.execute("UPDATE profiles SET totp_secret=? WHERE id=?", (secret, actor["id"]))
    return {"provisioning_uri": uri, "issuer": "AegisRoute", "account": actor["email"]}


@app.post("/api/v1/auth/mfa/verify")
def mfa_verify(payload: Dict[str, str], request: Request) -> Dict[str, Any]:
    import pyotp
    actor = _resolve_actor(request)
    if not actor:
        raise HTTPException(status_code=401, detail="Not authenticated.")
    code = (payload.get("code") or "").strip()
    with get_conn() as conn:
        row = conn.execute("SELECT totp_secret FROM profiles WHERE id=?", (actor["id"],)).fetchone()
        secret = row["totp_secret"] if row else ""
        if not secret or not pyotp.TOTP(secret).verify(code, valid_window=1):
            raise HTTPException(status_code=400, detail="Invalid TOTP verification code.")
        conn.execute("UPDATE profiles SET mfa_enabled=1 WHERE id=?", (actor["id"],))
    log_audit(actor["email"], actor["role"], "MFA_ENROLLED", "profile", actor["id"])
    return {"mfa_enabled": True}


@app.patch("/api/v1/settings/profile")
def update_profile(payload: ProfileUpdateRequest, request: Request, email: Optional[str] = Query(default=None)) -> Dict[str, Any]:
    actor = _resolve_actor(request, email_hint=email)
    if not actor:
        raise HTTPException(status_code=401, detail="Not authenticated.")
    updates = {k: v for k, v in payload.model_dump(exclude_unset=True).items() if v is not None}
    if not updates:
        return actor
    if "mfa_enabled" in updates:
        updates["mfa_enabled"] = 1 if updates["mfa_enabled"] else 0
    if "notification_preferences" in updates:
        updates["notification_preferences"] = json.dumps(updates["notification_preferences"])
    set_clause = ", ".join(f"{k}=?" for k in updates.keys())
    with get_conn() as conn:
        conn.execute(f"UPDATE profiles SET {set_clause} WHERE id=?", (*updates.values(), actor["id"]))
        user = conn.execute("SELECT * FROM profiles WHERE id=?", (actor["id"],)).fetchone()
    if not user:
        raise HTTPException(status_code=404, detail="Profile not found.")
    log_audit(user["email"], user["role"], "UPDATE_PROFILE", "profile", user["id"], {"fields": list(updates.keys())})
    return _safe_profile(user)


# --- Single-Admin Oversight Endpoints ---
@app.get("/api/v1/admin/users")
def admin_list_users(request: Request) -> Dict[str, Any]:
    _require_admin(request)
    with get_conn() as conn:
        rows = [_safe_profile(r) for r in conn.execute("SELECT * FROM profiles ORDER BY created_at ASC").fetchall()]
    return {"items": rows}


@app.patch("/api/v1/admin/users/{user_id}/role")
def admin_update_user_role(user_id: str, payload: Dict[str, str], request: Request) -> Dict[str, Any]:
    admin = _require_admin(request)
    new_role = payload.get("role", "")
    if new_role not in ("Lead Analyst", "Investigator"):
        raise HTTPException(status_code=400, detail="Only Lead Analyst or Investigator roles may be assigned. Single-Admin invariant enforced.")
    if user_id == admin["id"]:
        raise HTTPException(status_code=400, detail="Primary Admin role cannot be reassigned.")
    with get_conn() as conn:
        conn.execute("UPDATE profiles SET role=? WHERE id=?", (new_role, user_id))
        updated = conn.execute("SELECT * FROM profiles WHERE id=?", (user_id,)).fetchone()
    if not updated:
        raise HTTPException(status_code=404, detail="User not found.")
    log_audit(admin["email"], admin["role"], "ADMIN_UPDATE_ROLE", "profile", user_id, {"new_role": new_role})
    return _safe_profile(updated)


# --- Dashboard Overview (Strictly scoped to current user) ---
@app.get("/api/v1/dashboard/overview")
def dashboard_overview(request: Request) -> Dict[str, Any]:
    actor = _require_actor(request)
    uid = actor["id"]
    with get_conn() as conn:
        records = [
            _row_to_record(r)
            for r in conn.execute(
                """SELECT r.*, COALESCE(p.full_name, '') AS submitted_by_name,
                          COALESCE(p.email, '') AS submitted_by_email
                   FROM intelligence_records r
                   LEFT JOIN profiles p ON r.submitted_by = p.id
                   WHERE r.submitted_by=?
                   ORDER BY r.created_at DESC""",
                (uid,),
            ).fetchall()
        ]
        investigations = [
            dict(r)
            for r in conn.execute(
                "SELECT * FROM investigations WHERE owner_id=? ORDER BY updated_at DESC",
                (uid,),
            ).fetchall()
        ]
        clusters = [
            dict(r)
            for r in conn.execute(
                "SELECT * FROM risk_clusters WHERE owner_id=?",
                (uid,),
            ).fetchall()
        ]
        audit = [
            dict(r)
            for r in conn.execute(
                "SELECT * FROM audit_logs WHERE actor_email=? ORDER BY id DESC LIMIT 10",
                (actor["email"],),
            ).fetchall()
        ]

    dist = {"High": 0, "Elevated": 0, "Moderate": 0, "Low": 0}
    corridor_counts: Dict[str, int] = {}
    lang_counts: Dict[str, int] = {}
    hub_counts: Dict[str, int] = {}
    for r in records:
        dist[r["risk_category"]] = dist.get(r["risk_category"], 0) + 1
        corridor_counts[r["corridor"]] = corridor_counts.get(r["corridor"], 0) + 1
        lang_counts[r["language"]] = lang_counts.get(r["language"], 0) + 1
        hub_counts[r["city_hub"]] = hub_counts.get(r["city_hub"], 0) + 1

    graph = graph_service.get_graph(limit=40, owner_id=uid)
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
    actor: Optional[Dict[str, Any]] = None,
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
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)
            """,
            (
                rec_id, rec_code, source_type, result["language"], category, corridor, city_hub,
                gate.redacted_text, gate.sha256, result["perceptual_hash"], red_img_name,
                faces_count, result["risk_score"], result["risk_category"],
                MODEL_VERSION, result["confidence"], json.dumps(result["triggered_indicators"]),
                json.dumps(result["missing_verification"]), json.dumps(result["suggested_questions"]),
                json.dumps(result["safe_next_steps"]), result["forgery_score"], result["gradcam_artifact_path"],
                actor["id"] if actor else "public-precheck", now,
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
        owner_id=actor["id"] if actor else "",
    )
    log_audit(
        actor["email"] if actor else "public-precheck@aegisroute.org",
        actor["role"] if actor else "Public/Analyst",
        "PRECHECK_SCREENING",
        "intelligence_record",
        rec_code,
        {"risk_category": result["risk_category"], "pii_redacted": gate.pii_count},
    )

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
def precheck_json(payload: PreCheckRequest, request: Request) -> Dict[str, Any]:
    actor = _resolve_actor(request)
    return _execute_precheck(
        text=payload.text,
        corridor=payload.corridor,
        source_type=payload.source_type,
        city_hub=payload.city_hub,
        category=payload.category,
        actor=actor,
    )


@app.post("/api/v1/precheck/upload")
async def precheck_upload(
    request: Request,
    text: str = Form(default="Uploaded flyer or accommodation listing for passive screening."),
    corridor: str = Form(default="PK-GULF"),
    source_type: str = Form(default="flyer_image"),
    city_hub: str = Form(default="Lahore"),
    category: str = Form(default="overseas_job_lure"),
    file: Optional[UploadFile] = File(default=None),
) -> Dict[str, Any]:
    actor = _resolve_actor(request)
    img_bytes = None
    if file is not None:
        if not (file.content_type or "").startswith("image/"):
            raise HTTPException(status_code=400, detail="Only image uploads are permitted for visual screening.")
        img_bytes = await file.read()
        if len(img_bytes) > 8 * 1024 * 1024:
            raise HTTPException(status_code=413, detail="Image exceeds 8MB safety upload limit.")
    return _execute_precheck(text, corridor, source_type, city_hub, category, img_bytes, actor=actor)


# --- Intelligence Center (Strictly scoped to current user) ---
@app.get("/api/v1/intelligence")
def list_intelligence(
    request: Request,
    search: str = Query(default=""),
    risk_category: str = Query(default="All"),
    corridor: str = Query(default="All"),
    language: str = Query(default="All"),
    source_type: str = Query(default="All"),
    limit: int = Query(default=100, ge=1, le=200),
) -> Dict[str, Any]:
    actor = _require_actor(request)
    sql = """SELECT r.*, COALESCE(p.full_name, '') AS submitted_by_name,
                    COALESCE(p.email, '') AS submitted_by_email
             FROM intelligence_records r
             LEFT JOIN profiles p ON r.submitted_by = p.id
             WHERE r.submitted_by=?"""
    params: List[Any] = [actor["id"]]
    if risk_category != "All":
        sql += " AND r.risk_category=?"
        params.append(risk_category)
    if corridor != "All":
        sql += " AND r.corridor=?"
        params.append(corridor)
    if language != "All":
        sql += " AND r.language=?"
        params.append(language)
    if source_type != "All":
        sql += " AND r.source_type=?"
        params.append(source_type)
    if search.strip():
        sql += " AND (r.redacted_text LIKE ? OR r.record_code LIKE ? OR r.category LIKE ? OR r.city_hub LIKE ?)"
        like = f"%{search.strip()}%"
        params.extend([like, like, like, like])
    sql += " ORDER BY r.created_at DESC LIMIT ?"
    params.append(limit)
    with get_conn() as conn:
        rows = [_row_to_record(r) for r in conn.execute(sql, tuple(params)).fetchall()]
    return {"count": len(rows), "items": rows}


@app.get("/api/v1/intelligence/{record_id}")
def get_intelligence_detail(record_id: str, request: Request) -> Dict[str, Any]:
    actor = _require_actor(request)
    with get_conn() as conn:
        row = conn.execute(
            "SELECT * FROM intelligence_records WHERE (id=? OR record_code=?) AND submitted_by=?",
            (record_id, record_id, actor["id"]),
        ).fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Intelligence record not found.")
    return _row_to_record(row)


@app.post("/api/v1/intelligence/{record_id}/save")
def save_intelligence_record(record_id: str, payload: SaveRecordRequest, request: Request) -> Dict[str, Any]:
    actor = _require_actor(request)
    sid = str(uuid.uuid4())
    now = datetime.now(timezone.utc).isoformat()
    with get_conn() as conn:
        conn.execute(
            """INSERT INTO saved_records (id, user_id, record_id, private_note, collection_name, created_at)
               VALUES (?, ?, ?, ?, ?, ?)
               ON CONFLICT(user_id, record_id) DO UPDATE SET private_note=excluded.private_note, collection_name=excluded.collection_name""",
            (sid, actor["id"], record_id, payload.private_note, payload.collection_name, now),
        )
    return {"saved": True, "record_id": record_id, "collection_name": payload.collection_name}


@app.get("/api/v1/saved")
def list_saved_records(request: Request) -> Dict[str, Any]:
    actor = _require_actor(request)
    with get_conn() as conn:
        rows = conn.execute(
            """SELECT s.id AS saved_id, s.private_note, s.collection_name, s.created_at AS saved_at, r.*
               FROM saved_records s JOIN intelligence_records r ON s.record_id = r.id
               WHERE s.user_id=? AND r.submitted_by=? ORDER BY s.created_at DESC""",
            (actor["id"], actor["id"]),
        ).fetchall()
    return {"items": [_row_to_record(r) for r in rows]}


# --- Investigations (Strictly scoped to current user) ---
@app.get("/api/v1/investigations")
def list_investigations(request: Request, status: str = Query(default="All")) -> Dict[str, Any]:
    actor = _require_actor(request)
    sql = """SELECT i.*, COALESCE(p.full_name, '') AS owner_name,
                    COALESCE(p.email, '') AS owner_email
             FROM investigations i
             LEFT JOIN profiles p ON i.owner_id = p.id
             WHERE i.owner_id=?"""
    params: List[Any] = [actor["id"]]
    if status != "All":
        sql += " AND i.status=?"
        params.append(status)
    sql += " ORDER BY i.updated_at DESC"
    with get_conn() as conn:
        rows = [dict(r) for r in conn.execute(sql, tuple(params)).fetchall()]
    for r in rows:
        r["linked_record_ids"] = json.loads(r.get("linked_record_ids") or "[]")
        r["observations"] = json.loads(r.get("observations") or "[]")
    return {"items": rows}


@app.post("/api/v1/investigations")
def create_investigation(payload: InvestigationCreateRequest, request: Request) -> Dict[str, Any]:
    actor = _require_actor(request)
    owner_id = actor["id"]
    actor_email = actor["email"]
    actor_role = actor["role"]
    iid = str(uuid.uuid4())
    code = f"INV-2026-{uuid.uuid4().int % 900 + 100}"
    now = datetime.now(timezone.utc).isoformat()
    with get_conn() as conn:
        conn.execute(
            """INSERT INTO investigations (id, case_code, title, summary, status, priority, corridor, owner_id, linked_record_ids, observations, created_at, updated_at)
               VALUES (?, ?, ?, ?, 'Open', ?, ?, ?, ?, '[]', ?, ?)""",
            (iid, code, payload.title, payload.summary, payload.priority, payload.corridor, owner_id, json.dumps(payload.linked_record_ids), now, now),
        )
        row = conn.execute(
            """SELECT i.*, COALESCE(p.full_name, '') AS owner_name,
                      COALESCE(p.email, '') AS owner_email
               FROM investigations i LEFT JOIN profiles p ON i.owner_id = p.id WHERE i.id=?""",
            (iid,),
        ).fetchone()
    log_audit(actor_email, actor_role, "CREATE_INVESTIGATION", "investigation", code)
    d = dict(row)
    d["linked_record_ids"] = json.loads(d["linked_record_ids"])
    d["observations"] = []
    return d


@app.patch("/api/v1/investigations/{inv_id}")
def update_investigation(inv_id: str, payload: InvestigationUpdateRequest, request: Request) -> Dict[str, Any]:
    actor = _require_actor(request)
    actor_name = actor["full_name"]
    actor_email = actor["email"]
    actor_role = actor["role"]
    with get_conn() as conn:
        row = conn.execute(
            "SELECT * FROM investigations WHERE (id=? OR case_code=?) AND owner_id=?",
            (inv_id, inv_id, actor["id"]),
        ).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Investigation not found.")
        obs = json.loads(row["observations"] or "[]")
        if payload.observation:
            obs.append({"author": actor_name, "note": payload.observation, "ts": datetime.now(timezone.utc).isoformat()})
        new_status = payload.status or row["status"]
        new_prio = payload.priority or row["priority"]
        now = datetime.now(timezone.utc).isoformat()
        conn.execute(
            "UPDATE investigations SET status=?, priority=?, observations=?, updated_at=? WHERE id=?",
            (new_status, new_prio, json.dumps(obs), now, row["id"]),
        )
        updated = conn.execute(
            """SELECT i.*, COALESCE(p.full_name, 'Workspace Analyst') AS owner_name,
                      COALESCE(p.email, 'system@aegisroute.org') AS owner_email
               FROM investigations i LEFT JOIN profiles p ON i.owner_id = p.id WHERE i.id=?""",
            (row["id"],),
        ).fetchone()
    log_audit(actor_email, actor_role, "UPDATE_INVESTIGATION", "investigation", row["case_code"], {"status": new_status})
    d = dict(updated)
    d["linked_record_ids"] = json.loads(d["linked_record_ids"])
    d["observations"] = json.loads(d["observations"])
    return d


# --- Graph, Clusters, Accommodation, Analytics (Strictly scoped to current user) ---
@app.get("/api/v1/graph")
def get_entity_graph(request: Request, entity_type: str = Query(default="All"), limit: int = Query(default=100)) -> Dict[str, Any]:
    actor = _require_actor(request)
    try:
        graph_service.check_neo4j_connectivity()
    except Exception as exc:
        raise HTTPException(status_code=503, detail=f"Neo4j AuraDB unavailable: {exc}")
    return graph_service.get_graph(entity_type=entity_type, limit=limit, owner_id=actor["id"])


@app.get("/api/v1/graph/expand/{node_id:path}")
def expand_entity_node(node_id: str, request: Request) -> Dict[str, Any]:
    actor = _require_actor(request)
    try:
        graph_service.check_neo4j_connectivity()
    except Exception as exc:
        raise HTTPException(status_code=503, detail=f"Neo4j AuraDB unavailable: {exc}")
    return graph_service.expand_node(node_id, owner_id=actor["id"])


@app.get("/api/v1/precheck/{record_code}/gradcam")
def get_gradcam_for_record(record_code: str) -> FileResponse:
    with get_conn() as conn:
        row = conn.execute(
            "SELECT gradcam_artifact_path FROM intelligence_records WHERE record_code=? OR id=?",
            (record_code, record_code),
        ).fetchone()
    if not row or not row["gradcam_artifact_path"]:
        raise HTTPException(status_code=404, detail="Grad-CAM artifact not found for this record.")
    safe_name = str(row["gradcam_artifact_path"]).replace("..", "").replace("/", "")
    path = STORAGE_DIR / safe_name
    if not path.exists():
        raise HTTPException(status_code=404, detail="Grad-CAM image file missing.")
    return FileResponse(path, media_type="image/png")


@app.get("/api/v1/datasets/status")
def datasets_status() -> Dict[str, Any]:
    from app.core.config import DATA_DIR
    from scripts.prepare_datasets import MANIFEST_PATH, prepare_all

    if not MANIFEST_PATH.exists():
        return prepare_all()
    try:
        return json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    except Exception:
        return prepare_all()


# --- Dedicated Modular ML Endpoints ---
@app.post("/api/v1/forgery")
async def analyze_forgery(
    request: Request,
    file: UploadFile = File(...),
    sensitivity: str = Form(default="standard"),
) -> Dict[str, Any]:
    actor = _require_actor(request)
    if not (file.content_type or "").startswith("image/"):
        raise HTTPException(status_code=400, detail="Only image uploads are permitted.")
    raw_bytes = await file.read()
    if len(raw_bytes) > 8 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="Image exceeds 8MB safety limit.")

    proc_bytes, img_meta = strip_exif_and_redact_faces(raw_bytes)
    job_code = f"FRG-{uuid.uuid4().hex[:8].upper()}"
    red_name = f"forgery_red_{job_code}.png"
    (STORAGE_DIR / red_name).write_bytes(proc_bytes)

    res = run_screening_pipeline(
        text="Document forgery & tamper analysis",
        corridor="PK-GULF",
        source_type="flyer_image",
        image_bytes=proc_bytes,
        artifact_id=job_code,
    )
    import hashlib
    sha = hashlib.sha256(proc_bytes).hexdigest()
    log_audit(actor["email"], actor["role"], "RUN_FORGERY_SCAN", "forgery_job", job_code, {"forgery_score": res["forgery_score"]})
    return {
        "job_code": job_code,
        "sensitivity": sensitivity,
        "forgery_score": res["forgery_score"],
        "verdict": "Tamper Anomaly Detected" if res["forgery_score"] >= 0.55 else "Consistent Structure",
        "exif_stripped": img_meta["exif_stripped"],
        "faces_redacted_count": img_meta["faces_redacted_count"],
        "artifact_sha256": sha,
        "redacted_image_url": f"/api/v1/artifacts/{red_name}",
        "gradcam_image_url": f"/api/v1/artifacts/{res['gradcam_artifact_path']}" if res["gradcam_artifact_path"] else None,
        "model_version": MODEL_VERSION,
    }


@app.post("/api/v1/privacy-blur")
async def run_privacy_blur(
    request: Request,
    file: UploadFile = File(...),
) -> Dict[str, Any]:
    actor = _require_actor(request)
    if not (file.content_type or "").startswith("image/"):
        raise HTTPException(status_code=400, detail="Only image uploads are permitted.")
    raw_bytes = await file.read()
    if len(raw_bytes) > 8 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="Image exceeds 8MB safety limit.")

    proc_bytes, img_meta = strip_exif_and_redact_faces(raw_bytes)
    job_code = f"PRV-{uuid.uuid4().hex[:8].upper()}"
    red_name = f"blur_{job_code}.png"
    (STORAGE_DIR / red_name).write_bytes(proc_bytes)

    import hashlib
    sha = hashlib.sha256(proc_bytes).hexdigest()
    log_audit(actor["email"], actor["role"], "RUN_PRIVACY_BLUR", "privacy_job", job_code, {"faces": img_meta["faces_redacted_count"]})
    return {
        "job_code": job_code,
        "exif_stripped": img_meta["exif_stripped"],
        "faces_redacted_count": img_meta["faces_redacted_count"],
        "artifact_sha256": sha,
        "redacted_image_url": f"/api/v1/artifacts/{red_name}",
        "privacy_gate": "PASS_ZERO_EXIF_REDACTION_APPLIED",
    }


class NlpCoercionRequest(BaseModel):
    text: str = Field(..., min_length=5, max_length=12000)
    corridor: str = "PK-GULF"
    language_hint: str = "auto"


@app.post("/api/v1/nlp-coercion")
def run_nlp_coercion(payload: NlpCoercionRequest, request: Request) -> Dict[str, Any]:
    actor = _require_actor(request)
    gate = apply_text_privacy_gate(payload.text)
    if gate.blocked:
        raise HTTPException(status_code=400, detail=gate.block_reason)

    res = run_screening_pipeline(
        text=payload.text,
        corridor=payload.corridor,
        source_type="job_ad",
    )
    job_code = f"NLP-{uuid.uuid4().hex[:8].upper()}"
    log_audit(actor["email"], actor["role"], "RUN_NLP_COERCION", "nlp_job", job_code, {"language": res["language"]})
    return {
        "job_code": job_code,
        "language": res["language"],
        "corridor": payload.corridor,
        "nlp_coercion_score": res["nlp_coercion_score"],
        "pii_redacted_count": gate.pii_count,
        "redacted_text": gate.redacted_text,
        "artifact_sha256": gate.sha256,
        "triggered_indicators": res["triggered_indicators"],
        "model_version": MODEL_VERSION,
    }


@app.post("/api/v1/rooms/match")
async def match_room_listing(
    request: Request,
    city_hub: str = Form(default="Lahore"),
    listed_rent_pkr: float = Form(default=18000),
    deposit_pkr: float = Form(default=15000),
    description: str = Form(default="Furnished room listing"),
    hostel_type: str = Form(default="girls_hostel"),
    curfew_policy: str = Form(default=""),
    door_window_secure: bool = Form(default=True),
    file: Optional[UploadFile] = File(default=None),
) -> Dict[str, Any]:
    actor = _require_actor(request)
    from app.core.config import DATA_DIR
    from app.ml.pipeline import analyze_room_condition, compute_dhash

    proc_bytes = None
    phash = None
    red_name = None
    if file is not None:
        if not (file.content_type or "").startswith("image/"):
            raise HTTPException(status_code=400, detail="Only image uploads are permitted.")
        raw_bytes = await file.read()
        proc_bytes, _ = strip_exif_and_redact_faces(raw_bytes)
        phash = compute_dhash(proc_bytes)
        red_name = f"room_{uuid.uuid4().hex[:8]}.png"
        (STORAGE_DIR / red_name).write_bytes(proc_bytes)

    acc_csv = DATA_DIR / "processed" / "accommodation_listings.csv"
    rents: List[float] = []
    if acc_csv.exists():
        with open(acc_csv, "r", encoding="utf-8") as f:
            for row in csv.DictReader(f):
                if row.get("city_hub", "").lower() == city_hub.lower():
                    rents.append(float(row.get("market_median_pkr") or 30000))
    if not rents:
        rents = [30000.0, 34000.0, 28000.0]
    mean_rent = sum(rents) / len(rents)
    std_rent = max(2500.0, (sum((x - mean_rent) ** 2 for x in rents) / len(rents)) ** 0.5)
    rent_z_score = round((listed_rent_pkr - mean_rent) / std_rent, 2)
    deposit_to_rent_ratio = round(deposit_pkr / max(listed_rent_pkr, 1.0), 2)

    matches: List[Dict[str, Any]] = []
    if phash:
        with get_conn() as conn:
            prior = conn.execute(
                "SELECT record_code, city_hub, perceptual_hash FROM intelligence_records WHERE submitted_by=? AND perceptual_hash IS NOT NULL",
                (actor["id"],),
            ).fetchall()
        for r in prior:
            sim = hamming_similarity(phash, r["perceptual_hash"])
            if sim >= 0.72:
                matches.append({"record_code": r["record_code"], "city_hub": r["city_hub"], "similarity": sim})
        matches.sort(key=lambda x: -x["similarity"])

    room_condition = analyze_room_condition(proc_bytes)
    safety_flags: List[str] = list(room_condition["condition_flags"])
    if rent_z_score <= -2.0:
        safety_flags.append("UNDERPRICED_BAIT_RENT_Z_LE_MINUS_2")
    if deposit_to_rent_ratio >= 2.0:
        safety_flags.append("EXCESSIVE_DEPOSIT_RATIO_GE_2X")
    if not door_window_secure:
        safety_flags.append("DOOR_OR_WINDOW_SECURITY_UNVERIFIED")
    if hostel_type == "girls_hostel" and curfew_policy.strip() and any(
        w in curfew_policy.lower() for w in ("no visitors", "lock phones", "surrender id", "no exit")
    ):
        safety_flags.append("RESTRICTIVE_CURFEW_OR_ISOLATION_POLICY")

    price_ratio = round(mean_rent / max(listed_rent_pkr, 1000.0), 2)
    combined_text = f"{description} {curfew_policy}".strip()
    res = run_screening_pipeline(
        text=combined_text,
        corridor="PK-DOMESTIC",
        source_type="accommodation",
        image_bytes=proc_bytes,
        reuse_count=len(matches),
        price_anomaly_ratio=price_ratio,
        rent_z_score=rent_z_score,
        deposit_to_rent_ratio=deposit_to_rent_ratio,
    )
    extra_risk = 0.0
    if not door_window_secure:
        extra_risk += 14.0
    if len(room_condition["condition_flags"]) > 0:
        extra_risk += 10.0 * len(room_condition["condition_flags"])
    final_score = round(min(99.0, float(res["risk_score"]) + extra_risk), 1)
    if rent_z_score <= -2.0 or deposit_to_rent_ratio >= 2.0:
        final_score = max(final_score, 62.0)
    final_tier = "High" if final_score >= 75 else ("Elevated" if final_score >= 52 else ("Moderate" if final_score >= 28 else "Low"))

    victim_protection_steps = [
        "Verify property & room in person with a trusted companion before paying any token.",
        "Confirm landlord/warden CNIC ownership & written tenancy agreement.",
        "Run reverse-image check on room photos to confirm they are not recycled from other cities.",
    ]

    job_code = f"ROM-{uuid.uuid4().hex[:8].upper()}"
    log_audit(actor["email"], actor["role"], "RUN_ROOM_MATCH", "room_job", job_code, {"city_hub": city_hub, "rent_z": rent_z_score, "deposit_ratio": deposit_to_rent_ratio})
    return {
        "job_code": job_code,
        "city_hub": city_hub,
        "hostel_type": hostel_type,
        "listed_rent_pkr": listed_rent_pkr,
        "deposit_pkr": deposit_pkr,
        "deposit_to_rent_ratio": deposit_to_rent_ratio,
        "hub_median_pkr": round(mean_rent, 0),
        "rent_z_score": rent_z_score,
        "perceptual_hash": phash,
        "similar_listings": matches[:5],
        "room_condition": room_condition,
        "flags": safety_flags,
        "room_risk_score": final_score,
        "risk_category": final_tier,
        "victim_protection_steps": victim_protection_steps,
        "redacted_image_url": f"/api/v1/artifacts/{red_name}" if red_name else None,
    }


@app.post("/api/v1/ocr-triage")
async def run_ocr_triage(
    request: Request,
    file: UploadFile = File(...),
) -> Dict[str, Any]:
    actor = _require_actor(request)
    if not (file.content_type or "").startswith("image/"):
        raise HTTPException(status_code=400, detail="Only image uploads are permitted.")
    raw_bytes = await file.read()
    proc_bytes, img_meta = strip_exif_and_redact_faces(raw_bytes)
    job_code = f"OCR-{uuid.uuid4().hex[:8].upper()}"
    red_name = f"ocr_{job_code}.png"
    (STORAGE_DIR / red_name).write_bytes(proc_bytes)

    blocks: List[str] = []
    engine = "pil-layout-fallback"
    try:
        from paddleocr import PaddleOCR  # type: ignore
        import numpy as np
        from PIL import Image

        ocr = PaddleOCR(use_angle_cls=True, lang="en", show_log=False)
        img = Image.open(io.BytesIO(proc_bytes)).convert("RGB")
        out = ocr.ocr(np.array(img), cls=True)
        for line in (out or []):
            for item in (line or []):
                if item and len(item) >= 2 and item[1]:
                    blocks.append(str(item[1][0]))
        if blocks:
            engine = "paddleocr"
    except Exception:
        pass

    if not blocks:
        from PIL import Image
        img = Image.open(io.BytesIO(proc_bytes))
        blocks = [f"Image dimensions: {img.width}x{img.height}px", "No high-contrast text blocks extracted offline; heuristic layout classification applied."]

    joined = " ".join(blocks).lower()
    if any(k in joined for k in ("easypaisa", "jazzcash", "receipt", "transfer", "pkr")):
        doc_class = "invoice / payment_slip"
    elif any(k in joined for k in ("visa", "salary", "dubai", "urgent", "job")):
        doc_class = "recruitment_flyer"
    elif any(k in joined for k in ("hostel", "room", "rent", "deposit")):
        doc_class = "accommodation_card"
    else:
        doc_class = "advertisement / letter"

    res = run_screening_pipeline(text=" ".join(blocks), corridor="PK-GULF", source_type="flyer_image", image_bytes=proc_bytes)
    log_audit(actor["email"], actor["role"], "RUN_OCR_TRIAGE", "ocr_job", job_code, {"doc_class": doc_class})
    return {
        "job_code": job_code,
        "engine": engine,
        "rvl_cdip_class": doc_class,
        "extracted_blocks": blocks,
        "ocr_risk_score": res["risk_score"],
        "exif_stripped": img_meta["exif_stripped"],
        "redacted_image_url": f"/api/v1/artifacts/{red_name}",
    }


class FusionRequest(BaseModel):
    corridor: str = "PK-GULF"
    forgery_score: float = 0.0
    faces_redacted_count: int = 0
    nlp_coercion_score: float = 0.0
    room_risk_score: float = 0.0
    ocr_risk_score: float = 0.0
    rent_z_score: float = 0.0
    deposit_to_rent_ratio: float = 1.0
    fusion_engine: str = "lightgbm"
    source_job_ids: List[str] = []
    summary_text: str = "Multi-module Risk Fusion assessment"


@app.post("/api/v1/fusion")
def run_risk_fusion(payload: FusionRequest, request: Request) -> Dict[str, Any]:
    actor = _require_actor(request)
    base = run_screening_pipeline(
        text=payload.summary_text,
        corridor=payload.corridor,
        source_type="job_ad",
        rent_z_score=payload.rent_z_score,
        deposit_to_rent_ratio=payload.deposit_to_rent_ratio,
        fusion_engine=payload.fusion_engine,
    )
    bait_penalty = 0.0
    if payload.rent_z_score <= -2.0:
        bait_penalty += 22.0
    if payload.deposit_to_rent_ratio >= 2.0:
        bait_penalty += 18.0

    fused_score = round(
        min(
            100.0,
            max(
                0.0,
                payload.forgery_score * 26.0
                + payload.nlp_coercion_score * 34.0
                + (payload.room_risk_score / 100.0) * 20.0
                + (payload.ocr_risk_score / 100.0) * 12.0
                + min(6.0, payload.faces_redacted_count * 2.0)
                + float(base["ml_fusion_probability"]) * 12.0
                + bait_penalty,
            ),
        ),
        2,
    )
    if payload.rent_z_score <= -2.0 or payload.deposit_to_rent_ratio >= 2.0:
        fused_score = max(fused_score, 58.0)

    risk_category = "High" if fused_score >= 70 else ("Elevated" if fused_score >= 50 else ("Moderate" if fused_score >= 30 else "Low"))
    shap_factors = [
        {"feature": "Multilingual Coercion NLP", "contribution": round(payload.nlp_coercion_score * 34.0, 2)},
        {"feature": "ConvNeXt / CNN Forgery", "contribution": round(payload.forgery_score * 26.0, 2)},
        {"feature": "Accommodation & Bait Anomaly", "contribution": round((payload.room_risk_score / 100.0) * 20.0 + bait_penalty, 2)},
        {"feature": "OCR Document Triage", "contribution": round((payload.ocr_risk_score / 100.0) * 12.0, 2)},
        {"feature": f"{payload.fusion_engine.upper()} Tabular Fusion", "contribution": round(float(base["ml_fusion_probability"]) * 12.0 + min(6.0, payload.faces_redacted_count * 2.0), 2)},
    ]
    shap_factors.sort(key=lambda x: -x["contribution"])

    rec_id = str(uuid.uuid4())
    rec_code = f"AR-FUS-{uuid.uuid4().hex[:6].upper()}"
    now = datetime.now(timezone.utc).isoformat()
    gate = apply_text_privacy_gate(payload.summary_text)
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
            ) VALUES (?, ?, 'job_ad', ?, 'fusion_assessment', ?, 'Lahore', ?, ?, NULL, NULL, 1, ?, ?, ?, ?, ?, ?, '[]', '[]', '[]', ?, NULL, NULL, ?, ?)
            """,
            (
                rec_id, rec_code, base["language"], payload.corridor, gate.redacted_text, gate.sha256,
                payload.faces_redacted_count, fused_score, risk_category, MODEL_VERSION, base["confidence"],
                json.dumps(base["triggered_indicators"]), payload.forgery_score, actor["id"], now,
            ),
        )
    log_audit(actor["email"], actor["role"], "RUN_RISK_FUSION", "intelligence_record", rec_code, {"fused_score": fused_score, "engine": payload.fusion_engine, "jobs": payload.source_job_ids})
    return {
        "record_code": rec_code,
        "fusion_engine": payload.fusion_engine,
        "fused_risk_score": fused_score,
        "risk_category": risk_category,
        "shap_factors": shap_factors,
        "source_job_ids": payload.source_job_ids,
        "model_version": MODEL_VERSION,
    }


@app.get("/api/v1/clusters")
def list_clusters(request: Request) -> Dict[str, Any]:
    actor = _require_actor(request)
    with get_conn() as conn:
        rows = [
            dict(r)
            for r in conn.execute(
                "SELECT * FROM risk_clusters WHERE owner_id=? ORDER BY last_seen_at DESC",
                (actor["id"],),
            ).fetchall()
        ]
    for r in rows:
        r["shared_identifiers"] = json.loads(r["shared_identifiers"])
    return {"items": rows, "note": "Shared identifiers or perceptual matches represent investigative leads, not proof of criminal conduct."}


@app.get("/api/v1/accommodation")
def list_accommodation(request: Request) -> Dict[str, Any]:
    actor = _require_actor(request)
    with get_conn() as conn:
        rows = [
            _row_to_record(r)
            for r in conn.execute(
                "SELECT * FROM intelligence_records WHERE submitted_by=? AND (source_type='accommodation' OR category='accommodation_anomaly') ORDER BY risk_score DESC",
                (actor["id"],),
            ).fetchall()
        ]
    comparisons = []
    hashes = [(r["record_code"], r["perceptual_hash"]) for r in rows if r.get("perceptual_hash")]
    for i in range(len(hashes)):
        for j in range(i + 1, len(hashes)):
            sim = hamming_similarity(hashes[i][1], hashes[j][1])
            comparisons.append({"source": hashes[i][0], "target": hashes[j][0], "similarity": sim})
    return {"items": rows, "similarity_pairs": comparisons}


@app.get("/api/v1/analytics")
def get_analytics(request: Request) -> Dict[str, Any]:
    actor = _require_actor(request)
    overview = dashboard_overview(request)
    _, metrics = train_or_load_fusion_model()
    with get_conn() as conn:
        rows = conn.execute(
            "SELECT created_at, risk_category FROM intelligence_records WHERE submitted_by=? ORDER BY created_at ASC",
            (actor["id"],),
        ).fetchall()
    buckets: Dict[str, Dict[str, Any]] = {}
    for r in rows:
        day = (r["created_at"] or "")[:10] or "Unknown"
        if day not in buckets:
            buckets[day] = {"period": day[5:], "high": 0, "elevated": 0, "moderate": 0, "low": 0}
        cat = (r["risk_category"] or "Low").lower()
        if cat in buckets[day]:
            buckets[day][cat] += 1
    timeline = list(buckets.values())[-12:]
    return {
        **overview,
        "timeline": timeline,
        "model_metrics": metrics,
        "corridor_metadata": CORRIDORS,
    }


# --- Reports Export (PDF / CSV / JSON, strictly scoped to current user) ---
@app.get("/api/v1/reports/export")
def export_report(request: Request, format: str = Query(default="json")) -> Any:
    actor = _require_actor(request)
    actor_email = actor["email"]
    actor_role = actor["role"]
    actor_name = actor["full_name"]
    with get_conn() as conn:
        rows = [
            _row_to_record(r)
            for r in conn.execute(
                """SELECT r.*, COALESCE(p.full_name, '') AS submitted_by_name
                   FROM intelligence_records r LEFT JOIN profiles p ON r.submitted_by = p.id
                   WHERE r.submitted_by=?
                   ORDER BY r.created_at DESC""",
                (actor["id"],),
            ).fetchall()
        ]
    log_audit(actor_email, actor_role, "EXPORT_REPORT", "report", format, {"rows": len(rows)})

    fmt = format.lower()
    if fmt == "pdf":
        import matplotlib
        matplotlib.use("Agg")
        import matplotlib.pyplot as plt
        from matplotlib.backends.backend_pdf import PdfPages

        pdf_buf = io.BytesIO()
        ts = datetime.now(timezone.utc).isoformat()
        with PdfPages(pdf_buf) as pdf:
            fig = plt.figure(figsize=(8.27, 11.69))
            fig.patch.set_facecolor("#0b0f17")
            ax = fig.add_axes([0.07, 0.06, 0.86, 0.88])
            ax.set_axis_off()
            ax.text(0.0, 0.97, "AEGISROUTE — REDACTED INTELLIGENCE BRIEF", fontsize=15, fontweight="bold", color="#38bdf8", family="monospace")
            ax.text(0.0, 0.94, f"Generated: {ts}  |  Model: {MODEL_VERSION}  |  Actor: {actor_name} ({actor_email})", fontsize=8.5, color="#cbd5e1", family="monospace")
            ax.text(0.0, 0.915, "Privacy Gate: SHA-256 hashed, EXIF stripped, faces & PII redacted. Screening aid only, not legal proof.", fontsize=8, color="#94a3b8")
            y = 0.87
            ax.text(0.0, y, f"Total Screened Records: {len(rows)}", fontsize=10, fontweight="bold", color="#f8fafc")
            y -= 0.03
            for idx, r in enumerate(rows[:22]):
                line = f"{idx+1:02d}. [{r['record_code']}] {r['risk_category'].upper():8s} ({r['risk_score']:.1f}) | {r['corridor']} | {r['city_hub']} | SHA:{r['artifact_sha256'][:12]} | By:{r.get('submitted_by_name','Analyst')}"
                ax.text(0.0, y, line, fontsize=7.5, color="#e2e8f0", family="monospace")
                y -= 0.034
                if y < 0.06:
                    break
            pdf.savefig(fig, facecolor=fig.get_facecolor())
            plt.close(fig)
        pdf_buf.seek(0)
        return StreamingResponse(
            iter([pdf_buf.getvalue()]),
            media_type="application/pdf",
            headers={"Content-Disposition": "attachment; filename=aegisroute-redacted-report.pdf"},
        )

    if fmt == "csv":
        buf = io.StringIO()
        writer = csv.writer(buf)
        writer.writerow(["record_code", "corridor", "city_hub", "language", "category", "risk_score", "risk_category", "artifact_sha256", "model_version", "submitted_by", "created_at"])
        for r in rows:
            writer.writerow([r["record_code"], r["corridor"], r["city_hub"], r["language"], r["category"], r["risk_score"], r["risk_category"], r["artifact_sha256"], r["model_version"], r.get("submitted_by_name", "Analyst"), r["created_at"]])
        buf.seek(0)
        return StreamingResponse(
            iter([buf.getvalue()]),
            media_type="text/csv",
            headers={"Content-Disposition": "attachment; filename=aegisroute-redacted-report.csv"},
        )

    return JSONResponse(
        content={
            "generated_at": datetime.now(timezone.utc).isoformat(),
            "exported_by": {"name": actor_name, "email": actor_email, "role": actor_role},
            "model_version": MODEL_VERSION,
            "privacy_notice": "Redacted aggregate intelligence only. No raw PII exported.",
            "record_count": len(rows),
            "records": rows,
        }
    )


# --- Notifications, Audit & Safe Redacted Artifacts (Strictly scoped to current user) ---
@app.get("/api/v1/notifications")
def get_notifications(request: Request) -> Dict[str, Any]:
    actor = _require_actor(request)
    with get_conn() as conn:
        rows = [
            dict(r)
            for r in conn.execute(
                "SELECT * FROM notifications WHERE user_id=? ORDER BY created_at DESC",
                (actor["id"],),
            ).fetchall()
        ]
    for r in rows:
        r["is_read"] = bool(r["is_read"])
    return {"items": rows}


@app.post("/api/v1/notifications/{notif_id}/read")
def mark_notification_read(notif_id: str, request: Request) -> Dict[str, Any]:
    actor = _require_actor(request)
    with get_conn() as conn:
        conn.execute("UPDATE notifications SET is_read=1 WHERE id=? AND user_id=?", (notif_id, actor["id"]))
    return {"ok": True}


@app.get("/api/v1/audit")
def get_audit_logs(request: Request, limit: int = Query(default=50)) -> Dict[str, Any]:
    actor = _require_actor(request)
    with get_conn() as conn:
        rows = [
            dict(r)
            for r in conn.execute(
                "SELECT * FROM audit_logs WHERE actor_email=? ORDER BY id DESC LIMIT ?",
                (actor["email"], limit),
            ).fetchall()
        ]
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
