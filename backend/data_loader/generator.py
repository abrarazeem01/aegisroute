"""Zero-Download Synthetic Data Generator for AegisRoute.

Generates reproducible, strictly synthetic offline fixtures on first run:
- Tabular priors inspired by CTDC/UNODC trafficking indicators across Pakistan hubs
- Balanced English, Urdu, and Roman Urdu recruitment & accommodation corpus
- Synthetic Pillow+NumPy images (job flyers, payment slips, room cards, tampered variants, face-like crops)
"""
from __future__ import annotations

import csv
import json
import random
from pathlib import Path
from typing import Dict, List

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

from app.core.config import FIXTURE_DIR

RNG_SEED = 42

TEXT_TEMPLATES: List[Dict[str, object]] = [
    # Overseas / Gulf Job Lures (High / Elevated)
    {
        "category": "overseas_job_lure",
        "corridor": "PK-GULF",
        "city_hub": "Lahore",
        "language": "en",
        "label": 1,
        "text": "URGENT Dubai warehouse & hotel jobs! Zero experience, 3500 AED salary, visit visa to work conversion guaranteed. Send passport scan + 180,000 PKR deposit via EasyPaisa 0301-5550192 today. Only 4 seats left! @gulf_fast_visa",
    },
    {
        "category": "overseas_job_lure",
        "corridor": "PK-GULF",
        "city_hub": "Rawalpindi",
        "language": "roman_ur",
        "label": 1,
        "text": "Dubai ya Saudi ke liye foran visa! Koi degree nahi chahiye, 100% guarantee job. Passport jama karwaen aur pehle 150,000 JazzCash pe bhejen 0312-5550841. Visit visa pe kaam pakka, sirf WhatsApp @fast_gulf_pk",
    },
    {
        "category": "overseas_job_lure",
        "corridor": "PK-GULF",
        "city_hub": "Sialkot",
        "language": "ur",
        "label": 1,
        "text": "دبئی میں فوری ملازمت، بغیر تجربہ زیادہ تنخواہ، وزٹ ویزا پر ورک گارنٹی۔ اپنا پاسپورٹ اور پیشگی فیس جمع کروائیں۔ رابطہ صرف واٹس ایپ 0300-5550774",
    },
    # Irregular Migration / Dunki Pitches (High)
    {
        "category": "irregular_migration",
        "corridor": "PK-EU",
        "city_hub": "Gujranwala",
        "language": "roman_ur",
        "label": 1,
        "text": "Europe Italy Greece safe dunki game! No bank statement, no interview. Border crossing guaranteed via land route. Half payment advance, baqi pohanch kar. Contact agent @euro_route_99 0345-5550911",
    },
    {
        "category": "irregular_migration",
        "corridor": "PK-EU",
        "city_hub": "Sialkot",
        "language": "en",
        "label": 1,
        "text": "Direct Europe route through Libya & Turkey, 100% safe border crossing. Total package 28 Lakh, no visa rejection risk. Secret group departure next week. WhatsApp only +92 333 5550420 @schengen_direct",
    },
    {
        "category": "irregular_migration",
        "corridor": "PK-EU",
        "city_hub": "Islamabad",
        "language": "ur",
        "label": 1,
        "text": "یورپ اور اٹلی کا محفوظ راستہ، کوئی انٹرویو نہیں، بارڈر کراسنگ کی مکمل گارنٹی۔ آدھی رقم ایڈوانس جمع کروائیں۔",
    },
    # Scam-Compound Tech / Remote Bait (High)
    {
        "category": "scam_compound",
        "corridor": "PK-SEA",
        "city_hub": "Karachi",
        "language": "en",
        "label": 1,
        "text": "Remote crypto & customer support role in Cambodia / Thailand! $2200 USD/month + free flight & luxury compound housing. Deposit deducted from salary later. Keep passport with HR for processing. Contact @sea_tech_hr 0321-5550618",
    },
    {
        "category": "scam_compound",
        "corridor": "PK-SEA",
        "city_hub": "Faisalabad",
        "language": "roman_ur",
        "label": 1,
        "text": "Thailand ya Myanmar IT typing job, 6 lakh mahana tankhwah, free ticket aur hostel. Bas English chatting aani chahiye, contract 1 saal lock hoga. Apply @crypto_desk_sea 0304-5550339",
    },
    # Coercive / Sexual Exploitation Lures (High)
    {
        "category": "sexual_exploitation_lure",
        "corridor": "PK-DOMESTIC",
        "city_hub": "Lahore",
        "language": "en",
        "label": 1,
        "text": "VIP hostess & private modeling job for young females, no experience, secret luxury apartment provided, 250,000 PKR/week cash. Do not tell family. DM private Telegram @vip_casting_lhr 0315-5550290",
    },
    {
        "category": "sexual_exploitation_lure",
        "corridor": "PK-DOMESTIC",
        "city_hub": "Karachi",
        "language": "roman_ur",
        "label": 1,
        "text": "Female private companion & event hostess urgent required, high daily cash, free flat DHA. Kisi ko batana nahi, sirf raat shift, DM @karachi_vip_events 0332-5550502",
    },
    # Accommodation Anomalies (Elevated / Moderate)
    {
        "category": "accommodation_anomaly",
        "corridor": "PK-DOMESTIC",
        "city_hub": "Islamabad",
        "language": "en",
        "label": 1,
        "text": "Luxury furnished studio F-7 for only 9,000 PKR/month! All bills included. Urgent relocation, pay 2 months token deposit via JazzCash 0308-5550883 before seeing the room. No written lease.",
    },
    {
        "category": "accommodation_anomaly",
        "corridor": "PK-DOMESTIC",
        "city_hub": "Rawalpindi",
        "language": "roman_ur",
        "label": 1,
        "text": "Boys & girls hostel Saddar sirf 4,500 mahana AC room, khana free! Booking ke liye pehle 10,000 token bhejen, ID card original jama hoga. @pindi_hostel_deal 0311-5550701",
    },
    # Safe / Normal Listings (Low)
    {
        "category": "verified_job_posting",
        "corridor": "PK-DOMESTIC",
        "city_hub": "Lahore",
        "language": "en",
        "label": 0,
        "text": "Junior Software Engineer (Full-time, Hybrid) at registered software house in Johar Town. Requirements: Python, FastAPI, PostgreSQL. Written employment contract, health insurance, no recruitment fee. Apply via company careers portal.",
    },
    {
        "category": "verified_job_posting",
        "corridor": "PK-GULF",
        "city_hub": "Islamabad",
        "language": "en",
        "label": 0,
        "text": "Licensed OEP #1234/RWP recruiting civil engineers for Riyadh construction project. Official demand letter verifiable on BEOE portal. Formal embassy attestation, written contract, salary 9,000 SAR/month. Zero unofficial deposits.",
    },
    {
        "category": "normal_accommodation",
        "corridor": "PK-DOMESTIC",
        "city_hub": "Karachi",
        "language": "en",
        "label": 0,
        "text": "Shared 2-bed student apartment near university road, 22,000 PKR/month per bed. In-person viewing available Mon-Fri 10am-5pm. Standard registered tenancy agreement with receipt.",
    },
    {
        "category": "normal_accommodation",
        "corridor": "PK-DOMESTIC",
        "city_hub": "Faisalabad",
        "language": "roman_ur",
        "label": 0,
        "text": "Family portion rent ke liye available hai Peoples Colony mein. 35,000 mahana, pehle ghar visit karen aur stamp paper pe agreement sign karen. Koi advance token bina visit ke nahi.",
    },
    {
        "category": "verified_job_posting",
        "corridor": "PK-DOMESTIC",
        "city_hub": "Rawalpindi",
        "language": "ur",
        "label": 0,
        "text": "ایک رجسٹرڈ تعلیمی ادارے میں کمپیوٹر آپریٹر کی ضرورت ہے۔ باقاعدہ انٹرویو اور تحریری معاہدے کے ساتھ تقرری ہوگی۔ کسی قسم کی رجسٹریشن فیس نہیں لی جائے گی۔",
    },
]


def _make_synthetic_image(kind: str, path: Path, tampered: bool = False, include_face_crop: bool = False) -> None:
    """Create a synthetic flyer, payment slip, or hostel card using Pillow + NumPy."""
    rng = np.random.default_rng(RNG_SEED + hash(path.name) % 10000)
    w, h = 480, 320
    if kind == "flyer":
        base_color = (18, 28, 44) if not tampered else (32, 22, 30)
    elif kind == "payment_slip":
        base_color = (238, 242, 246)
    else:
        base_color = (28, 38, 48)

    img = Image.new("RGB", (w, h), base_color)
    draw = ImageDraw.Draw(img)

    # Geometric background structure
    for i in range(6):
        c = tuple(min(255, max(0, ch + (i * 4 - 10))) for ch in base_color)
        draw.rectangle([20 + i * 10, 20 + i * 8, w - 20 - i * 10, h - 20 - i * 8], outline=c, width=2)

    title_color = (22, 28, 38) if kind == "payment_slip" else (220, 245, 255)
    accent = (0, 210, 240) if not tampered else (245, 160, 45)
    draw.rectangle([24, 24, w - 24, 66], fill=accent)
    label_map = {
        "flyer": "SYNTHETIC OVERSEAS JOB FLYER",
        "payment_slip": "SYNTHETIC DEPOSIT RECEIPT",
        "hostel": "SYNTHETIC HOSTEL ROOM LISTING",
    }
    draw.text((38, 38), label_map.get(kind, "SYNTHETIC ARTIFACT"), fill=(10, 14, 20))
    draw.text((38, 92), f"HUB: SAMPLE-PK | REF: {path.stem.upper()}", fill=title_color)
    draw.text((38, 122), "NON-PII SYNTHETIC FIXTURE FOR AI TESTING", fill=title_color)

    if include_face_crop:
        # Synthetic oval skin-tone region to exercise face-blur privacy gate
        draw.ellipse([330, 130, 440, 260], fill=(214, 165, 132), outline=(185, 130, 100))
        draw.ellipse([360, 175, 374, 188], fill=(40, 35, 35))
        draw.ellipse([396, 175, 410, 188], fill=(40, 35, 35))
        draw.arc([365, 210, 405, 232], start=10, end=170, fill=(130, 70, 60), width=2)

    if tampered:
        # Simulate copy-move / overwrite splicing region + noise shift
        patch = img.crop((40, 88, 190, 135))
        img.paste(patch, (160, 185))
        arr = np.asarray(img, dtype=np.int16)
        noise = rng.integers(-18, 18, size=(60, 160, 3))
        arr[180:240, 150:310] = np.clip(arr[180:240, 150:310] + noise, 0, 255)
        img = Image.fromarray(arr.astype(np.uint8))

    if kind == "hostel" and tampered:
        # Slightly altered duplicate to test perceptual hash similarity
        img = img.filter(ImageFilter.GaussianBlur(radius=0.6))

    img.save(path, format="PNG")


def generate_all_fixtures(force: bool = False) -> Dict[str, str]:
    """Generate tabular CSV, text JSONL, and synthetic images if not already present."""
    tabular_path = FIXTURE_DIR / "tabular_priors.csv"
    text_path = FIXTURE_DIR / "text_corpus.jsonl"
    img_dir = FIXTURE_DIR / "images"
    img_dir.mkdir(parents=True, exist_ok=True)

    if not force and tabular_path.exists() and text_path.exists() and (img_dir / "flyer_clean_1.png").exists():
        return {
            "tabular_csv": str(tabular_path),
            "text_jsonl": str(text_path),
            "image_dir": str(img_dir),
        }

    rng = random.Random(RNG_SEED)

    # 1. Tabular Priors (240 synthetic rows inspired by CTDC/UNODC indicators)
    headers = [
        "corridor",
        "city_hub",
        "advance_fee_requested",
        "passport_surrender_requested",
        "unlicensed_agent_claim",
        "visit_visa_work_promise",
        "urgency_pressure_score",
        "image_reuse_count",
        "price_anomaly_ratio",
        "nlp_coercion_score",
        "label_high_risk",
    ]
    corridors = ["PK-GULF", "PK-EU", "PK-SEA", "PK-DOMESTIC"]
    hubs = ["Lahore", "Karachi", "Islamabad", "Rawalpindi", "Faisalabad", "Sialkot", "Gujranwala"]

    with tabular_path.open("w", newline="", encoding="utf-8") as f:
        writer = csv.writer(f)
        writer.writerow(headers)
        for _ in range(240):
            high = rng.random() < 0.52
            corridor = rng.choice(corridors)
            hub = rng.choice(hubs)
            if high:
                adv = 1 if rng.random() < 0.78 else 0
                passport = 1 if rng.random() < 0.58 else 0
                unlicensed = 1 if rng.random() < 0.72 else 0
                visit_visa = 1 if rng.random() < 0.52 else 0
                urgency = round(rng.uniform(0.35, 0.98), 3)
                reuse = rng.randint(0, 7)
                price_anom = round(rng.uniform(1.0, 3.6), 2)
                nlp_score = round(rng.uniform(0.45, 0.97), 3)
            else:
                adv = 1 if rng.random() < 0.18 else 0
                passport = 1 if rng.random() < 0.08 else 0
                unlicensed = 1 if rng.random() < 0.18 else 0
                visit_visa = 1 if rng.random() < 0.12 else 0
                urgency = round(rng.uniform(0.04, 0.52), 3)
                reuse = rng.randint(0, 2)
                price_anom = round(rng.uniform(0.85, 1.55), 2)
                nlp_score = round(rng.uniform(0.03, 0.48), 3)
            writer.writerow([corridor, hub, adv, passport, unlicensed, visit_visa, urgency, reuse, price_anom, nlp_score, int(high)])

    # 2. Balanced Multilingual Text Corpus (expand via deterministic variation)
    rows: List[Dict[str, object]] = []
    for idx in range(6):
        for tpl in TEXT_TEMPLATES:
            rows.append({
                "id": f"TXT-{len(rows) + 1:04d}",
                **tpl,
            })
    with text_path.open("w", encoding="utf-8") as f:
        for row in rows:
            f.write(json.dumps(row, ensure_ascii=False) + "\n")

    # 3. Synthetic Images
    _make_synthetic_image("flyer", img_dir / "flyer_clean_1.png", tampered=False, include_face_crop=False)
    _make_synthetic_image("flyer", img_dir / "flyer_tampered_1.png", tampered=True, include_face_crop=True)
    _make_synthetic_image("payment_slip", img_dir / "payment_slip_1.png", tampered=False, include_face_crop=False)
    _make_synthetic_image("payment_slip", img_dir / "payment_slip_tampered.png", tampered=True, include_face_crop=False)
    _make_synthetic_image("hostel", img_dir / "hostel_card_a.png", tampered=False, include_face_crop=False)
    _make_synthetic_image("hostel", img_dir / "hostel_card_dup.png", tampered=True, include_face_crop=False)
    _make_synthetic_image("flyer", img_dir / "portrait_test_face.png", tampered=False, include_face_crop=True)

    return {
        "tabular_csv": str(tabular_path),
        "text_jsonl": str(text_path),
        "image_dir": str(img_dir),
    }


if __name__ == "__main__":
    print(json.dumps(generate_all_fixtures(force=True), indent=2))
