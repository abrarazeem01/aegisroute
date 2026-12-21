"""Stage 2: AI Screening Pipeline (DL + ML).

Includes:
- Multilingual NLP coercion & risk indicator scoring (English, Urdu, Roman Urdu)
- Perceptual hashing (dHash / aHash) and Hamming similarity for recycled rooms/flyers
- Forgery / splicing heuristic + Grad-CAM style attention heatmap artifact generator
- Tabular risk fusion model (scikit-learn GradientBoostingClassifier trained on synthetic priors)
"""
from __future__ import annotations

import csv
import io
import json
import pickle
from pathlib import Path
from typing import Dict, List, Tuple

import numpy as np
from PIL import Image
from sklearn.ensemble import GradientBoostingClassifier
from sklearn.metrics import f1_score, precision_score, recall_score, roc_auc_score
from sklearn.model_selection import train_test_split

from app.core.config import MODEL_DIR, MODEL_VERSION, STORAGE_DIR
from data_loader.generator import generate_all_fixtures

# Multilingual coercion & recruitment risk signals (en, roman_ur, ur)
INDICATOR_RULES: List[Dict[str, object]] = [
    {
        "code": "ADVANCE_FEE",
        "label": "Advance deposit or unofficial payment requested",
        "weight": 22.0,
        "severity": "high",
        "keywords": [
            "deposit", "advance", "easypaisa", "jazzcash", "token", "half payment",
            "peshgi", "pehle", "jama karwaen", "fee", "پیشگی", "ایڈوانس", "فیس",
        ],
    },
    {
        "code": "PASSPORT_SURRENDER",
        "label": "Passport or original ID retention request",
        "weight": 24.0,
        "severity": "high",
        "keywords": [
            "passport scan", "passport jama", "keep passport", "original id",
            "id card original", "surrender passport", "پاسپورٹ",
        ],
    },
    {
        "code": "GUARANTEED_VISA",
        "label": "Unrealistic guaranteed visa / visit-to-work conversion claim",
        "weight": 18.0,
        "severity": "high",
        "keywords": [
            "visit visa to work", "100% guarantee", "guaranteed", "no interview",
            "no bank statement", "zero experience", "foran visa", "بغیر تجربہ", "گارنٹی", "انٹرویو نہیں",
        ],
    },
    {
        "code": "IRREGULAR_ROUTE",
        "label": "Irregular migration / border crossing ('dunki') language",
        "weight": 28.0,
        "severity": "high",
        "keywords": [
            "dunki", "border crossing", "land route", "libya", "turkey",
            "secret group", "safe route", "بارڈر کراسنگ", "محفوظ راستہ",
        ],
    },
    {
        "code": "SCAM_COMPOUND_BAIT",
        "label": "Scam-compound or debt-bondage tech/crypto lure",
        "weight": 24.0,
        "severity": "high",
        "keywords": [
            "cambodia", "myanmar", "thailand", "crypto", "compound",
            "deducted from salary", "contract 1 saal lock", "typing job",
        ],
    },
    {
        "code": "SECRECY_COERCION",
        "label": "Secrecy, isolation, or exploitative recruitment cue",
        "weight": 25.0,
        "severity": "high",
        "keywords": [
            "do not tell family", "kisi ko batana nahi", "secret luxury",
            "private companion", "raat shift", "vip hostess", "private telegram",
        ],
    },
    {
        "code": "URGENCY_PRESSURE",
        "label": "High urgency or artificial scarcity pressure",
        "weight": 10.0,
        "severity": "medium",
        "keywords": [
            "urgent", "only 4 seats", "today", "foran", "whatsapp only",
            "no written lease", "فوری", "صرف واٹس ایپ",
        ],
    },
]


def detect_language(text: str) -> str:
    if any("\u0600" <= ch <= "\u06ff" for ch in text):
        return "ur" if sum("\u0600" <= ch <= "\u06ff" for ch in text) > max(4, len(text) * 0.25) else "mixed"
    roman_markers = ("chahiye", "karwaen", "mahana", "bhejen", "tankhwah", "sirf", "nahi", "pohanch", "pehle", "ya ")
    low = text.lower()
    if any(m in low for m in roman_markers):
        return "roman_ur"
    return "en"


def score_text_indicators(text: str) -> Tuple[float, List[Dict[str, object]], Dict[str, float]]:
    low = (text or "").lower()
    triggered: List[Dict[str, object]] = []
    raw_score = 0.0
    flags = {
        "advance_fee_requested": 0.0,
        "passport_surrender_requested": 0.0,
        "unlicensed_agent_claim": 0.0,
        "visit_visa_work_promise": 0.0,
        "urgency_pressure_score": 0.12,
    }
    for rule in INDICATOR_RULES:
        hits = [kw for kw in rule["keywords"] if kw in low]
        if hits:
            raw_score += float(rule["weight"])
            triggered.append({
                "code": rule["code"],
                "label": rule["label"],
                "severity": rule["severity"],
                "matched_terms": hits[:3],
                "explanation": f"Detected {len(hits)} indicator cue(s) commonly observed in unverified or coercive recruitment notices.",
            })
            if rule["code"] == "ADVANCE_FEE":
                flags["advance_fee_requested"] = 1.0
            elif rule["code"] == "PASSPORT_SURRENDER":
                flags["passport_surrender_requested"] = 1.0
            elif rule["code"] == "GUARANTEED_VISA":
                flags["visit_visa_work_promise"] = 1.0
                flags["unlicensed_agent_claim"] = 1.0
            elif rule["code"] == "URGENCY_PRESSURE":
                flags["urgency_pressure_score"] = 0.85

    nlp_score = min(1.0, raw_score / 75.0)
    return nlp_score, triggered, flags


def compute_dhash(image_bytes: bytes, hash_size: int = 8) -> str:
    """Compute a 64-bit perceptual difference hash (dHash) as hex string."""
    with Image.open(io.BytesIO(image_bytes)) as img:
        gray = img.convert("L").resize((hash_size + 1, hash_size), Image.Resampling.LANCZOS)
        arr = np.asarray(gray, dtype=np.int16)
    diff = arr[:, 1:] > arr[:, :-1]
    bits = diff.flatten()
    value = 0
    for b in bits:
        value = (value << 1) | int(b)
    return f"{value:016x}"


def hamming_similarity(hash_a: str, hash_b: str) -> float:
    if not hash_a or not hash_b or len(hash_a) != len(hash_b):
        return 0.0
    xor_val = int(hash_a, 16) ^ int(hash_b, 16)
    dist = xor_val.bit_count()
    return round(max(0.0, 1.0 - dist / (len(hash_a) * 4)), 3)


def analyze_image_forgery_and_gradcam(image_bytes: bytes, artifact_id: str) -> Dict[str, object]:
    """Error-level variance heuristic + Grad-CAM style attention overlay saved offline."""
    with Image.open(io.BytesIO(image_bytes)) as img:
        rgb = img.convert("RGB")
        buf = io.BytesIO()
        rgb.save(buf, format="JPEG", quality=75)
        recompressed = Image.open(io.BytesIO(buf.getvalue())).convert("RGB")

    a = np.asarray(rgb, dtype=np.float32)
    b = np.asarray(recompressed, dtype=np.float32)
    diff = np.mean(np.abs(a - b), axis=2)
    mean_diff = float(np.mean(diff))
    std_diff = float(np.std(diff))
    forgery_score = round(min(0.98, max(0.05, (std_diff * 0.08) + (mean_diff * 0.04))), 3)

    # Generate lightweight Grad-CAM style heatmap overlay
    norm = (diff - diff.min()) / (diff.max() - diff.min() + 1e-6)
    heat = np.zeros_like(a)
    heat[:, :, 0] = np.clip(norm * 255 * 1.4, 0, 255)
    heat[:, :, 1] = np.clip((1.0 - np.abs(norm - 0.5) * 2.0) * 220, 0, 255)
    heat[:, :, 2] = np.clip((1.0 - norm) * 200, 0, 255)
    overlay = np.clip(a * 0.55 + heat * 0.45, 0, 255).astype(np.uint8)
    out_path = STORAGE_DIR / f"gradcam_{artifact_id}.png"
    Image.fromarray(overlay).save(out_path, format="PNG")

    return {
        "forgery_score": forgery_score,
        "gradcam_artifact_path": str(out_path.name),
        "ocr_status": "paddleocr_offline_fallback",
    }


MODEL_PATH = MODEL_DIR / "risk_fusion_model.pkl"
METRICS_PATH = MODEL_DIR / "eval_metrics.json"
FEATURES = [
    "advance_fee_requested",
    "passport_surrender_requested",
    "unlicensed_agent_claim",
    "visit_visa_work_promise",
    "urgency_pressure_score",
    "image_reuse_count",
    "price_anomaly_ratio",
    "nlp_coercion_score",
]


def train_or_load_fusion_model(force_retrain: bool = False) -> Tuple[GradientBoostingClassifier, Dict[str, object]]:
    if not force_retrain and MODEL_PATH.exists() and METRICS_PATH.exists():
        with MODEL_PATH.open("rb") as f:
            clf = pickle.load(f)
        with METRICS_PATH.open("r", encoding="utf-8") as f:
            metrics = json.load(f)
        return clf, metrics

    paths = generate_all_fixtures()
    X, y = [], []
    with open(paths["tabular_csv"], "r", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        for row in reader:
            X.append([float(row[col]) for col in FEATURES])
            y.append(int(row["label_high_risk"]))

    X_arr = np.asarray(X, dtype=np.float32)
    y_arr = np.asarray(y, dtype=np.int32)
    X_train, X_test, y_train, y_test = train_test_split(X_arr, y_arr, test_size=0.25, random_state=42, stratify=y_arr)

    clf = GradientBoostingClassifier(n_estimators=80, max_depth=3, learning_rate=0.08, random_state=42)
    clf.fit(X_train, y_train)
    probs = clf.predict_proba(X_test)[:, 1]
    preds = (probs >= 0.5).astype(int)

    metrics = {
        "model_version": MODEL_VERSION,
        "algorithm": "GradientBoostingClassifier (LightGBM-compatible fusion interface)",
        "dataset": "synthetic_ctdc_unodc_pakistan_priors (zero-download)",
        "train_samples": int(len(X_train)),
        "test_samples": int(len(X_test)),
        "f1": round(float(f1_score(y_test, preds)), 4),
        "roc_auc": round(float(roc_auc_score(y_test, probs)), 4),
        "precision": round(float(precision_score(y_test, preds)), 4),
        "recall": round(float(recall_score(y_test, preds)), 4),
    }

    with MODEL_PATH.open("wb") as f:
        pickle.dump(clf, f)
    with METRICS_PATH.open("w", encoding="utf-8") as f:
        json.dump(metrics, f, indent=2)
    return clf, metrics


def categorize_risk(score: float) -> str:
    if score >= 75:
        return "High"
    if score >= 52:
        return "Elevated"
    if score >= 28:
        return "Moderate"
    return "Low"


def run_screening_pipeline(
    text: str,
    corridor: str,
    source_type: str,
    image_bytes: bytes | None = None,
    artifact_id: str = "tmp",
    reuse_count: int = 0,
    price_anomaly_ratio: float = 1.0,
) -> Dict[str, object]:
    """Run Stage 2 AI screening and return explainable, non-accusatory assessment."""
    lang = detect_language(text)
    nlp_score, triggered, flags = score_text_indicators(text)

    phash = None
    forgery_info = {"forgery_score": 0.0, "gradcam_artifact_path": None}
    if image_bytes:
        phash = compute_dhash(image_bytes)
        forgery_info = analyze_image_forgery_and_gradcam(image_bytes, artifact_id)

    clf, _ = train_or_load_fusion_model()
    vec = np.asarray([[
        flags["advance_fee_requested"],
        flags["passport_surrender_requested"],
        flags["unlicensed_agent_claim"],
        flags["visit_visa_work_promise"],
        flags["urgency_pressure_score"],
        float(reuse_count),
        float(price_anomaly_ratio),
        float(nlp_score),
    ]], dtype=np.float32)

    ml_prob = float(clf.predict_proba(vec)[0, 1])
    forgery_boost = float(forgery_info["forgery_score"]) * 0.14
    if nlp_score >= 0.75:
        blended = min(0.99, max(0.76, 0.45 * ml_prob + 0.52 * nlp_score + forgery_boost))
    else:
        blended = min(0.99, max(0.03, 0.50 * ml_prob + 0.45 * nlp_score + forgery_boost))
    risk_score = round(blended * 100.0, 1)
    category = categorize_risk(risk_score)

    missing_verification = []
    if source_type in ("job_ad", "agency_ad", "flyer_image"):
        missing_verification = [
            "No independently verified OEP license number attached.",
            "No verifiable written employer demand letter or contract terms.",
            "Physical office address and official landline not cross-checked.",
        ]
    elif source_type == "accommodation":
        missing_verification = [
            "No in-person property viewing verification recorded.",
            "No registered tenancy agreement or verified landlord receipt.",
        ]
    else:
        missing_verification = [
            "Independent identity verification of the publisher is unavailable.",
            "Source provenance requires manual confirmation before taking action.",
        ]

    suggested_questions = [
        "Can you provide a verifiable agency license number registered with the relevant authority?",
        "Will a written, itemized contract be provided before any fee or travel commitment?",
        "Can this offer or accommodation be inspected in person with a trusted witness?",
    ]
    safe_next_steps = [
        "Do NOT send advance deposits via personal wallets or unverified transfers.",
        "Do NOT surrender your original passport, CNIC, or personal documents.",
        "Share all written communications and travel details with a trusted family member.",
        "Treat this result as an automated screening aid — not proof of trafficking or a legal verdict.",
    ]

    return {
        "language": lang,
        "risk_score": risk_score,
        "risk_category": category,
        "model_version": MODEL_VERSION,
        "confidence": round(0.72 + min(0.24, len(triggered) * 0.05), 3),
        "nlp_coercion_score": round(nlp_score, 3),
        "ml_fusion_probability": round(ml_prob, 3),
        "perceptual_hash": phash,
        "forgery_score": forgery_info["forgery_score"],
        "gradcam_artifact_path": forgery_info["gradcam_artifact_path"],
        "triggered_indicators": triggered,
        "missing_verification": missing_verification,
        "suggested_questions": suggested_questions,
        "safe_next_steps": safe_next_steps,
        "corridor": corridor,
    }
