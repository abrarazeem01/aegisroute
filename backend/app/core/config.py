"""Swappable configuration and Pakistan-first corridor priors for AegisRoute."""
from __future__ import annotations

import os
from pathlib import Path
from typing import Dict, List

BASE_DIR = Path(__file__).resolve().parents[2]
DATA_DIR = Path(os.getenv("AEGIS_DATA_DIR", str(BASE_DIR / "data")))
import os, tempfile
_IS_SERVERLESS = bool(os.getenv('VERCEL') or os.getenv('AWS_LAMBDA_FUNCTION_NAME'))
_BASE_TMP = Path(os.getenv('AEGIS_STORAGE_DIR') or (tempfile.gettempdir() + '/aegisroute_storage'))
STORAGE_DIR = _BASE_TMP if _IS_SERVERLESS else Path(os.getenv("AEGIS_STORAGE_DIR") or (Path(__file__).resolve().parents[2] / "storage"))
MODEL_DIR = DATA_DIR / "models"
FIXTURE_DIR = DATA_DIR / "fixtures"

DATA_DIR.mkdir(parents=True, exist_ok=True)
try:
    STORAGE_DIR.mkdir(parents=True, exist_ok=True)
except OSError:
    STORAGE_DIR = Path(tempfile.gettempdir()) / 'aegisroute_storage'
    STORAGE_DIR.mkdir(parents=True, exist_ok=True)
MODEL_DIR.mkdir(parents=True, exist_ok=True)
FIXTURE_DIR.mkdir(parents=True, exist_ok=True)

AEGIS_ENV = os.getenv("AEGIS_ENV", "development")
ALLOW_DEMO_AUTH = os.getenv("AEGIS_ALLOW_DEMO_AUTH", "true").lower() == "true"
JWT_SECRET = os.getenv("AEGIS_JWT_SECRET", "aegisroute-dev-secret-change-in-production")

CORS_ORIGINS: List[str] = [
    o.strip()
    for o in os.getenv(
        "AEGIS_CORS_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000",
    ).split(",")
    if o.strip()
]

SUPABASE_URL = os.getenv("SUPABASE_URL", "")
SUPABASE_SERVICE_ROLE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY", "")
NEO4J_URI = os.getenv("NEO4J_URI", "")
NEO4J_USER = os.getenv("NEO4J_USER", "neo4j")
NEO4J_PASSWORD = os.getenv("NEO4J_PASSWORD", "")

# Swappable Corridor & Language Configs (international portability)
CORRIDORS: Dict[str, Dict[str, object]] = {
    "PK-GULF": {
        "label": "Pakistan -> Gulf (UAE / Saudi / Qatar / Oman)",
        "baseline_risk": 0.48,
        "categories": ["overseas_job_lure", "agency_fee_fraud", "passport_retention"],
        "origin_hubs": ["Lahore", "Karachi", "Rawalpindi", "Islamabad", "Faisalabad", "Sialkot"],
    },
    "PK-EU": {
        "label": "Pakistan -> Europe (Irregular Transit / Dunki)",
        "baseline_risk": 0.72,
        "categories": ["irregular_migration", "smuggling_pitch", "document_forgery"],
        "origin_hubs": ["Gujranwala", "Sialkot", "Lahore", "Islamabad", "Rawalpindi"],
    },
    "PK-SEA": {
        "label": "Pakistan -> Southeast Asia (Scam-Compound Bait)",
        "baseline_risk": 0.68,
        "categories": ["scam_compound", "crypto_tech_bait", "debt_bondage"],
        "origin_hubs": ["Karachi", "Lahore", "Islamabad", "Faisalabad"],
    },
    "PK-DOMESTIC": {
        "label": "Pakistan Domestic Hubs (Hostels / Rooms / Local Ads)",
        "baseline_risk": 0.34,
        "categories": ["accommodation_anomaly", "sexual_exploitation_lure", "forced_labor"],
        "origin_hubs": ["Lahore", "Karachi", "Islamabad", "Rawalpindi", "Faisalabad"],
    },
}

PAKISTAN_HUBS: List[str] = [
    "Lahore",
    "Karachi",
    "Islamabad",
    "Rawalpindi",
    "Faisalabad",
    "Sialkot",
    "Gujranwala",
]

LANGUAGE_CONFIGS: Dict[str, str] = {
    "en": "English",
    "ur": "Urdu (Ø§Ø±Ø¯Ùˆ)",
    "roman_ur": "Roman Urdu",
    "mixed": "Mixed Multilingual",
}

SAFE_REFERRALS = [
    {
        "name": "Bureau of Emigration & Overseas Employment (BEOE) Verification",
        "purpose": "Verify licensed Overseas Employment Promoters (OEPs) and job demand letters.",
        "note": "Always confirm OEP license status independently before paying any deposit.",
    },
    {
        "name": "National / Local Support Helpline",
        "purpose": "Emergency assistance and victim-centered support referrals.",
        "note": "If you or someone else is in immediate danger, contact local emergency services.",
    },
    {
        "name": "Independent Family Verification Protocol",
        "purpose": "Share travel itinerary, written contracts, and verified employer details with trusted family.",
        "note": "Never surrender your original passport or national ID to an unverified intermediary.",
    },
]

MODEL_VERSION = "aegis-fusion-v1.0"

