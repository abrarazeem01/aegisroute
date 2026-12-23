"""Zero-Download Deep Learning & Dataset Pipeline for AegisRoute (seed=42).

Generates reproducible processed fixtures under backend/data/processed/:
  - coercion_nlp.csv (English, Urdu, Roman Urdu)
  - accommodation_listings.csv (Lahore, Karachi, Islamabad, Rawalpindi, Faisalabad, Sialkot)
  - ctdc_unodc_priors.csv
  - images/ (synthetic clean vs. tampered receipts & flyers)

Optional: Set USE_HF_STREAMING=true to stream and slice public Hugging Face text samples
when online, with automatic offline fallback.
"""
from __future__ import annotations

import csv
import os
import random
import shutil
import sys
from pathlib import Path
from typing import Any, Dict, List

import numpy as np

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.core.config import DATA_DIR  # noqa: E402
from data_loader.generator import TEXT_TEMPLATES, generate_all_fixtures  # noqa: E402

SEED = 42
PROCESSED_DIR = DATA_DIR / "processed"
PROCESSED_IMG_DIR = PROCESSED_DIR / "images"

ACCOMMODATION_HUBS = ["Lahore", "Karachi", "Islamabad", "Rawalpindi", "Faisalabad", "Sialkot"]


def _maybe_stream_hf_slices(limit: int = 12) -> List[Dict[str, Any]]:
    if os.getenv("USE_HF_STREAMING", "false").lower() != "true":
        return []
    try:
        from datasets import load_dataset  # type: ignore

        ds = load_dataset("tweet_eval", "offensive", split="train", streaming=True)
        sliced = []
        for idx, row in enumerate(ds):
            if idx >= limit:
                break
            sliced.append(
                {
                    "id": f"HF-{idx+1:03d}",
                    "language": "en",
                    "corridor": "PK-DOMESTIC",
                    "city_hub": ACCOMMODATION_HUBS[idx % len(ACCOMMODATION_HUBS)],
                    "category": "hf_stream_slice",
                    "label": int(row.get("label", 0)),
                    "text": str(row.get("text", ""))[:280],
                }
            )
        return sliced
    except Exception:
        return []


def run_pipeline() -> Dict[str, Any]:
    random.seed(SEED)
    np.random.seed(SEED)

    PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
    PROCESSED_IMG_DIR.mkdir(parents=True, exist_ok=True)

    fixtures = generate_all_fixtures()

    # 1. coercion_nlp.csv (EN / Urdu / Roman Urdu + optional HF stream slices)
    nlp_path = PROCESSED_DIR / "coercion_nlp.csv"
    nlp_rows: List[Dict[str, Any]] = []
    for idx, t in enumerate(TEXT_TEMPLATES):
        nlp_rows.append(
            {
                "id": f"NLP-{idx+1:03d}",
                "language": t["language"],
                "corridor": t["corridor"],
                "city_hub": t["city_hub"],
                "category": t["category"],
                "label": t["label"],
                "text": t["text"],
            }
        )
    nlp_rows.extend(_maybe_stream_hf_slices(limit=10))
    with open(nlp_path, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=["id", "language", "corridor", "city_hub", "category", "label", "text"])
        writer.writeheader()
        writer.writerows(nlp_rows)

    # 2. accommodation_listings.csv across the 6 Pakistan hubs
    acc_path = PROCESSED_DIR / "accommodation_listings.csv"
    acc_rows: List[Dict[str, Any]] = []
    for idx in range(24):
        hub = ACCOMMODATION_HUBS[idx % len(ACCOMMODATION_HUBS)]
        is_anomalous = idx % 2 == 0
        market_pkr = random.randint(24000, 42000)
        listed_pkr = int(market_pkr * (0.42 if is_anomalous else 0.96))
        acc_rows.append(
            {
                "listing_id": f"ACC-{2026}-{idx+101}",
                "city_hub": hub,
                "corridor": "PK-DOMESTIC",
                "listed_rent_pkr": listed_pkr,
                "market_median_pkr": market_pkr,
                "advance_deposit_required": 1 if is_anomalous else 0,
                "reused_image_cluster": f"CLU-HOSTEL-{(idx % 3) + 1:02d}" if is_anomalous else "",
                "label": 1 if is_anomalous else 0,
                "description": (
                    f"Urgent furnished room in {hub}, pay blind advance token today before viewing, no contract."
                    if is_anomalous
                    else f"Verified shared apartment in {hub}, written lease, inspection welcome before deposit."
                ),
            }
        )
    with open(acc_path, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(
            f,
            fieldnames=[
                "listing_id",
                "city_hub",
                "corridor",
                "listed_rent_pkr",
                "market_median_pkr",
                "advance_deposit_required",
                "reused_image_cluster",
                "label",
                "description",
            ],
        )
        writer.writeheader()
        writer.writerows(acc_rows)

    # 3. ctdc_unodc_priors.csv
    priors_src = Path(fixtures["tabular_csv"])
    priors_dst = PROCESSED_DIR / "ctdc_unodc_priors.csv"
    if priors_src.exists():
        shutil.copyfile(priors_src, priors_dst)

    # 4. Synthetic clean vs tampered receipt/flyer images
    copied_images = 0
    for img_file in Path(fixtures["image_dir"]).glob("*.png"):
        shutil.copyfile(img_file, PROCESSED_IMG_DIR / img_file.name)
        copied_images += 1

    summary = {
        "seed": SEED,
        "coercion_nlp_rows": len(nlp_rows),
        "accommodation_rows": len(acc_rows),
        "priors_csv": str(priors_dst),
        "processed_images": copied_images,
        "hf_streaming_enabled": os.getenv("USE_HF_STREAMING", "false").lower() == "true",
    }
    return summary


if __name__ == "__main__":
    print(run_pipeline())
