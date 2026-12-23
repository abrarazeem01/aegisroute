"""Dataset Preparation & 70/15/15 Split Pipeline for AegisRoute (seed=42).

Reads any user-supplied files in backend/data/raw/ and generates deterministic
seed=42 synthetic fixtures when missing:
  - coercion_nlp.csv (English, Urdu, Roman Urdu)
  - accommodation_listings.csv (Lahore, Karachi, Islamabad, Rawalpindi, Faisalabad, Sialkot)
  - ctdc_unodc_priors.csv
  - images/ (synthetic clean vs. tampered receipts, flyers, and room cards)

Writes:
  - backend/data/processed/
  - backend/data/processed/splits/{train,val,test}.csv (70/15/15)
  - backend/data/processed/manifest.json
"""
from __future__ import annotations

import csv
import hashlib
import json
import os
import random
import shutil
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List

import numpy as np

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.core.config import DATA_DIR  # noqa: E402
from data_loader.generator import TEXT_TEMPLATES, generate_all_fixtures  # noqa: E402

SEED = 42
RAW_DIR = DATA_DIR / "raw"
PROCESSED_DIR = DATA_DIR / "processed"
PROCESSED_IMG_DIR = PROCESSED_DIR / "images"
SPLITS_DIR = PROCESSED_DIR / "splits"
MANIFEST_PATH = PROCESSED_DIR / "manifest.json"

ACCOMMODATION_HUBS = ["Lahore", "Karachi", "Islamabad", "Rawalpindi", "Faisalabad", "Sialkot"]


def _sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def _maybe_stream_hf_slices(limit: int = 10) -> List[Dict[str, Any]]:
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


def prepare_all() -> Dict[str, Any]:
    random.seed(SEED)
    np.random.seed(SEED)

    RAW_DIR.mkdir(parents=True, exist_ok=True)
    PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
    PROCESSED_IMG_DIR.mkdir(parents=True, exist_ok=True)
    SPLITS_DIR.mkdir(parents=True, exist_ok=True)

    fixtures = generate_all_fixtures()

    # 1. coercion_nlp.csv (prefer raw/coercion_nlp.csv if supplied, else deterministic seed=42)
    raw_nlp = RAW_DIR / "coercion_nlp.csv"
    nlp_path = PROCESSED_DIR / "coercion_nlp.csv"
    nlp_rows: List[Dict[str, Any]] = []
    if raw_nlp.exists():
        with open(raw_nlp, "r", encoding="utf-8") as f:
            nlp_rows = list(csv.DictReader(f))
    else:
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

    # 2. accommodation_listings.csv (prefer raw/accommodation_listings.csv if supplied)
    raw_acc = RAW_DIR / "accommodation_listings.csv"
    acc_path = PROCESSED_DIR / "accommodation_listings.csv"
    acc_rows: List[Dict[str, Any]] = []
    if raw_acc.exists():
        with open(raw_acc, "r", encoding="utf-8") as f:
            acc_rows = list(csv.DictReader(f))
    else:
        for idx in range(24):
            hub = ACCOMMODATION_HUBS[idx % len(ACCOMMODATION_HUBS)]
            is_anomalous = idx % 2 == 0
            market_pkr = random.randint(24000, 42000)
            listed_pkr = int(market_pkr * (0.42 if is_anomalous else 0.96))
            acc_rows.append(
                {
                    "listing_id": f"ACC-2026-{idx+101}",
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
    raw_priors = RAW_DIR / "ctdc_unodc_priors.csv"
    priors_src = raw_priors if raw_priors.exists() else Path(fixtures["tabular_csv"])
    priors_dst = PROCESSED_DIR / "ctdc_unodc_priors.csv"
    if priors_src.exists():
        shutil.copyfile(priors_src, priors_dst)
    with open(priors_dst, "r", encoding="utf-8") as f:
        priors_rows = list(csv.DictReader(f))

    # 4. Synthetic clean vs tampered receipt/flyer/room images + any raw images
    copied_images: List[str] = []
    for src_dir in (Path(fixtures["image_dir"]), RAW_DIR / "images", RAW_DIR):
        if src_dir.exists():
            for img_file in src_dir.glob("*.png"):
                dst = PROCESSED_IMG_DIR / img_file.name
                shutil.copyfile(img_file, dst)
                if img_file.name not in copied_images:
                    copied_images.append(img_file.name)

    # 5. Deterministic 70 / 15 / 15 splits on coercion_nlp.csv
    shuffled = list(nlp_rows)
    random.Random(SEED).shuffle(shuffled)
    n = len(shuffled)
    n_train = max(1, int(n * 0.70))
    n_val = max(1, int(n * 0.15))
    train_rows = shuffled[:n_train]
    val_rows = shuffled[n_train : n_train + n_val]
    test_rows = shuffled[n_train + n_val :]

    for split_name, split_rows in (("train", train_rows), ("val", val_rows), ("test", test_rows)):
        sp = SPLITS_DIR / f"{split_name}.csv"
        with open(sp, "w", newline="", encoding="utf-8") as f:
            writer = csv.DictWriter(f, fieldnames=["id", "language", "corridor", "city_hub", "category", "label", "text"])
            writer.writeheader()
            writer.writerows(split_rows)

    manifest = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "seed": SEED,
        "raw_files_detected": [p.name for p in RAW_DIR.iterdir() if p.is_file()],
        "datasets": {
            "coercion_nlp.csv": {"exists": nlp_path.exists(), "rows": len(nlp_rows), "sha256": _sha256_file(nlp_path)},
            "accommodation_listings.csv": {"exists": acc_path.exists(), "rows": len(acc_rows), "sha256": _sha256_file(acc_path)},
            "ctdc_unodc_priors.csv": {"exists": priors_dst.exists(), "rows": len(priors_rows), "sha256": _sha256_file(priors_dst)},
        },
        "splits": {
            "ratio": "70/15/15",
            "train": len(train_rows),
            "val": len(val_rows),
            "test": len(test_rows),
        },
        "processed_images_count": len(copied_images),
        "processed_images": sorted(copied_images),
        "hf_streaming_enabled": os.getenv("USE_HF_STREAMING", "false").lower() == "true",
    }
    MANIFEST_PATH.write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    return manifest


if __name__ == "__main__":
    print(json.dumps(prepare_all(), indent=2))
