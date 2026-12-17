#!/usr/bin/env python3
"""
Bank soal jalur Data Science (family "data").

Soal original Bahasa Indonesia yang disusun mengikuti skill
.agents/skills/cat-question-authoring dari materi fondasi Python,
statistika, machine learning, deep learning, computer vision,
big data, causal inference, MLOps, BI, dan ML healthcare.

Sumber kebenaran paket adalah file JSON di public/packs/ds-*.json;
modul ini memuatnya kembali agar assemble_packs.py meregenerasi
katalog yang sama (paket tidak hilang dari index.json).
Untuk mengubah soal: sunting JSON paketnya, naikkan "version",
lalu jalankan validator skill + npm run verify.
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PACKS_DIR = ROOT / "public" / "packs"

DS_PACK_IDS = [
    "ds-fondasi-python-statistika",
    "ds-ml-klasik-strategi",
    "ds-deep-learning-cv",
    "ds-big-data-spark-cloud",
    "ds-spesialisasi-causal-mlops",
    "ds-llm-genai",
    "ds-ml-engineering",
    "ds-eksperimentasi-analitik",
]


def bank_data_science():
    packs = []
    for pack_id in DS_PACK_IDS:
        path = PACKS_DIR / f"{pack_id}.json"
        packs.append(json.loads(path.read_text(encoding="utf-8")))
    return packs
