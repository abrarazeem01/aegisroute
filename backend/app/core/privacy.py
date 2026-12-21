"""Stage 1: Input & Privacy Gate.

Enforces passive-only, privacy-first safeguards before any artifact persistence:
- SHA-256 artifact hashing
- EXIF / metadata stripping
- Face-like region blur/redaction (Pillow + NumPy heuristic / OpenCV hook)
- PII redaction for phone numbers, CNIC, emails, IBAN/wallet handles
- Safety guard rejecting prohibited/explicit terms
"""
from __future__ import annotations

import hashlib
import io
import re
from dataclasses import dataclass
from typing import Dict, List, Tuple

import numpy as np
from PIL import Image, ImageFilter

PHONE_RE = re.compile(r"(?:\+?92|0092|0)?[\s\-]?3\d{2}[\s\-]?\d{7}\b|\+\d{10,14}\b")
CNIC_RE = re.compile(r"\b\d{5}-\d{7}-\d\b")
EMAIL_RE = re.compile(r"\b[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}\b")
HANDLE_RE = re.compile(r"@[A-Za-z0-9_]{3,24}\b")
WALLET_RE = re.compile(r"\b(?:PK\d{2}[A-Z]{4}\d{16}|(?:easypaisa|jazzcash)\s*[:#]?\s*\d{7,11})\b", re.IGNORECASE)

PROHIBITED_TERMS = ("csam", "child sexual abuse", "explicit minor", "non-consensual explicit")


@dataclass
class PrivacyGateResult:
    sha256: str
    redacted_text: str
    redacted_entities: Dict[str, List[str]]
    pii_count: int
    blocked: bool
    block_reason: str | None = None


def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def sha256_text(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8", errors="ignore")).hexdigest()


def mask_identifier(raw: str, prefix: str = "ID") -> Tuple[str, str]:
    """Return (stable_hash_id, safe_masked_label) without exposing raw PII."""
    h = hashlib.sha256(raw.strip().lower().encode("utf-8")).hexdigest()[:12]
    digits = re.sub(r"\D", "", raw)
    if len(digits) >= 4:
        masked = f"{prefix}-***{digits[-4:]}"
    else:
        masked = f"{prefix}-{h[:6]}"
    return f"{prefix.lower()}:{h}", masked


def apply_text_privacy_gate(text: str) -> PrivacyGateResult:
    """Validate safety policy, compute SHA-256 hash, and redact raw PII from text."""
    low = (text or "").lower()
    for term in PROHIBITED_TERMS:
        if term in low:
            return PrivacyGateResult(
                sha256=sha256_text(text),
                redacted_text="[BLOCKED_BY_SAFETY_POLICY]",
                redacted_entities={},
                pii_count=0,
                blocked=True,
                block_reason="Submission rejected by strict zero-tolerance safety policy.",
            )

    entities: Dict[str, List[str]] = {
        "phones": [],
        "cnics": [],
        "emails": [],
        "handles": [],
        "wallets": [],
    }
    redacted = text or ""

    def _sub_factory(bucket: str, tag: str):
        def _repl(match: re.Match[str]) -> str:
            raw = match.group(0)
            _, masked = mask_identifier(raw, prefix=tag)
            entities[bucket].append(raw)
            return f"[{masked}]"
        return _repl

    redacted = CNIC_RE.sub(_sub_factory("cnics", "CNIC"), redacted)
    redacted = WALLET_RE.sub(_sub_factory("wallets", "PAY"), redacted)
    redacted = EMAIL_RE.sub(_sub_factory("emails", "EMAIL"), redacted)
    redacted = PHONE_RE.sub(_sub_factory("phones", "TEL"), redacted)
    redacted = HANDLE_RE.sub(_sub_factory("handles", "HANDLE"), redacted)

    pii_count = sum(len(v) for v in entities.values())
    return PrivacyGateResult(
        sha256=sha256_text(text or ""),
        redacted_text=redacted,
        redacted_entities=entities,
        pii_count=pii_count,
        blocked=False,
    )


def strip_exif_and_redact_faces(image_bytes: bytes) -> Tuple[bytes, dict]:
    """Strip EXIF/metadata and blur detected skin-tone/face-like regions before storage."""
    orig_hash = sha256_bytes(image_bytes)
    with Image.open(io.BytesIO(image_bytes)) as img:
        rgb = img.convert("RGB")
        # Rebuild clean pixel buffer without any EXIF, GPS, or ICC metadata
        clean = Image.new("RGB", rgb.size)
        clean.putdata(list(rgb.getdata()))

    arr = np.asarray(clean, dtype=np.uint8)
    h, w, _ = arr.shape
    r, g, b = arr[:, :, 0].astype(np.int16), arr[:, :, 1].astype(np.int16), arr[:, :, 2].astype(np.int16)

    # Lightweight offline heuristic for skin-tone face-like patches (replaceable with RetinaFace/YuNet)
    skin_mask = (
        (r > 95) & (g > 40) & (b > 20)
        & ((np.maximum(np.maximum(r, g), b) - np.minimum(np.minimum(r, g), b)) > 15)
        & (np.abs(r - g) > 15) & (r > g) & (r > b)
    )

    boxes_redacted = 0
    # Scan coarse grid for concentrated skin-tone regions typical of portrait crops
    step_y, step_x = max(1, h // 6), max(1, w // 6)
    out = clean.copy()
    for y0 in range(0, h, step_y):
        for x0 in range(0, w, step_x):
            y1, x1 = min(h, y0 + step_y), min(w, x0 + step_x)
            patch = skin_mask[y0:y1, x0:x1]
            if patch.size > 0 and float(patch.mean()) > 0.38:
                crop = out.crop((x0, y0, x1, y1)).filter(ImageFilter.GaussianBlur(radius=14))
                out.paste(crop, (x0, y0))
                boxes_redacted += 1

    buf = io.BytesIO()
    out.save(buf, format="PNG", optimize=True)
    redacted_bytes = buf.getvalue()

    meta = {
        "original_sha256": orig_hash,
        "redacted_sha256": sha256_bytes(redacted_bytes),
        "exif_stripped": True,
        "width": w,
        "height": h,
        "faces_redacted_count": boxes_redacted,
        "redaction_method": "grid_skin_blur_v1_offline_hook",
    }
    return redacted_bytes, meta
