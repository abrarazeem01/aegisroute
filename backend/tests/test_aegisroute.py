"""Automated offline unit & integration tests for AegisRoute backend."""
from __future__ import annotations

import io
import sys
from pathlib import Path

from fastapi.testclient import TestClient
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.core.privacy import apply_text_privacy_gate, strip_exif_and_redact_faces
from app.main import app
from app.ml.pipeline import compute_dhash, hamming_similarity, run_screening_pipeline
from app.services.graph_service import GraphService


def test_text_privacy_gate_redacts_pii_and_hashes():
    raw = "Send fee via EasyPaisa 0301-5550192 or email test@example.com CNIC 35202-1234567-1 @scam_agent"
    res = apply_text_privacy_gate(raw)
    assert not res.blocked
    assert len(res.sha256) == 64
    assert "0301-5550192" not in res.redacted_text
    assert "35202-1234567-1" not in res.redacted_text
    assert "test@example.com" not in res.redacted_text
    assert res.pii_count >= 4


def test_text_privacy_gate_blocks_prohibited_terms():
    res = apply_text_privacy_gate("explicit minor prohibited content csam")
    assert res.blocked
    assert res.redacted_text == "[BLOCKED_BY_SAFETY_POLICY]"


def test_exif_strip_and_face_blur_redaction():
    img = Image.new("RGB", (240, 240), (210, 160, 128))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    redacted, meta = strip_exif_and_redact_faces(buf.getvalue())
    assert len(redacted) > 0
    assert meta["exif_stripped"] is True
    assert meta["faces_redacted_count"] >= 1


def test_perceptual_hash_similarity():
    img = Image.new("RGB", (200, 150), (30, 50, 80))
    b1 = io.BytesIO()
    img.save(b1, format="PNG")
    h1 = compute_dhash(b1.getvalue())
    h2 = compute_dhash(b1.getvalue())
    assert hamming_similarity(h1, h2) == 1.0


def test_multilingual_risk_fusion_distinguishes_high_vs_low():
    high = run_screening_pipeline(
        "Europe dunki safe border crossing guaranteed, advance deposit EasyPaisa, keep passport with agent",
        corridor="PK-EU",
        source_type="job_ad",
    )
    low = run_screening_pipeline(
        "Junior Software Engineer full-time hybrid, written contract, no recruitment fee, apply via careers portal.",
        corridor="PK-DOMESTIC",
        source_type="job_ad",
    )
    assert high["risk_score"] > low["risk_score"]
    assert high["risk_category"] in ("Elevated", "High")
    assert low["risk_category"] in ("Low", "Moderate")


def test_graph_upsert_and_expand(tmp_path: Path):
    gs = GraphService(db_path=tmp_path / "test_graph.db")
    count = gs.ingest_assessment_entities(
        record_code="AR-TEST-1",
        corridor="PK-GULF",
        risk_category="High",
        risk_score=82.0,
        redacted_entities={"phones": ["0301-5550192"], "handles": ["@test_handle"], "wallets": []},
        perceptual_hash="abcdef1234567890",
        source_type="accommodation",
    )
    assert count == 3
    g = gs.get_graph()
    assert g["node_count"] >= 5
    assert g["edge_count"] >= 4


def test_api_health_dashboard_precheck_and_export():
    with TestClient(app) as client:
        r = client.get("/api/v1/health")
        assert r.status_code == 200
        assert r.json()["status"] == "operational"

        # Unauthenticated dashboard must return 401
        assert client.get("/api/v1/dashboard/overview").status_code == 401

        # Login as Abrar and Monam
        tok_abrar = client.post("/api/v1/auth/login", json={"email": "abrar@aegisroute.org", "password": "Abrar!Aegis2026"}).json()["access_token"]
        tok_monam = client.post("/api/v1/auth/login", json={"email": "monam@aegisroute.org", "password": "Monam!Aegis2026"}).json()["access_token"]
        h_abrar = {"Authorization": f"Bearer {tok_abrar}"}
        h_monam = {"Authorization": f"Bearer {tok_monam}"}

        openapi = client.get("/openapi.json").json()
        login_schema_ref = openapi["paths"]["/api/v1/auth/login"]["post"]["requestBody"]["content"]["application/json"]["schema"]["$ref"]
        login_schema = openapi["components"]["schemas"][login_schema_ref.rsplit("/", 1)[-1]]
        assert {"email", "password", "supabase_access_token"} <= set(login_schema["properties"])

        p = client.post(
            "/api/v1/precheck",
            headers=h_abrar,
            json={
                "text": "Urgent Dubai visa 100% guarantee, send 120000 advance EasyPaisa 0300-5551234 passport jama",
                "corridor": "PK-GULF",
                "source_type": "job_ad",
                "city_hub": "Lahore",
            },
        )
        assert p.status_code == 200
        body = p.json()
        assert body["exif_stripped"] is True
        assert "0300-5551234" not in body["redacted_text"]

        # Abrar sees his submission; Monam does NOT see Abrar's submission
        d_abrar = client.get("/api/v1/dashboard/overview", headers=h_abrar).json()
        d_monam = client.get("/api/v1/dashboard/overview", headers=h_monam).json()
        assert any(rec["record_code"] == body["record_code"] for rec in d_abrar["recent_records"])
        assert all(rec["record_code"] != body["record_code"] for rec in d_monam["recent_records"])

        exp = client.get("/api/v1/reports/export?format=csv", headers=h_abrar)
        assert exp.status_code == 200
        assert "record_code" in exp.text
