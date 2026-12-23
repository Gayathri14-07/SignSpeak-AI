"""Shared project paths and prediction settings."""
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
MODEL_PATH = BASE_DIR / "models" / "sign_model.keras"
LABELS_PATH = BASE_DIR / "models" / "labels.json"
DATASET_DIR = BASE_DIR / "dataset"
RESULTS_DIR = BASE_DIR / "results"
IMG_SIZE = 64
CONFIDENCE_THRESHOLD = 0.80
MAX_UPLOAD_BYTES = 10 * 1024 * 1024
API_URL = "http://127.0.0.1:8000"
