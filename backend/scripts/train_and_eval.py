"""Training & evaluation script for AegisRoute risk fusion model using synthetic zero-download data."""
from __future__ import annotations

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.core.config import FIXTURE_DIR
from app.ml.pipeline import analyze_image_forgery_and_gradcam, train_or_load_fusion_model
from data_loader.generator import generate_all_fixtures


def main() -> None:
    fixtures = generate_all_fixtures(force=True)
    _, metrics = train_or_load_fusion_model(force_retrain=True)
    sample_img = FIXTURE_DIR / "images" / "flyer_tampered_1.png"
    forgery = analyze_image_forgery_and_gradcam(sample_img.read_bytes(), artifact_id="eval_sample")
    print(json.dumps({"fixtures": fixtures, "metrics": metrics, "gradcam_check": forgery}, indent=2))


if __name__ == "__main__":
    main()
