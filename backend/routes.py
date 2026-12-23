"""HTTP routes: GET returns information, POST receives a gesture image."""
from fastapi import APIRouter, File, HTTPException, UploadFile
from backend.config import MAX_UPLOAD_BYTES, MODEL_PATH, LABELS_PATH
from backend.prediction import predict_image
from backend.schemas import PredictionResponse

router = APIRouter()


@router.get("/")
def home():
    return {
        "message": "SignSpeak AI API",
        "model_files_present": MODEL_PATH.is_file() and LABELS_PATH.is_file(),
    }


@router.post("/predict", response_model=PredictionResponse)
def predict(file: UploadFile = File(...)):
    # Read only up to the configured limit.
    contents = file.file.read(MAX_UPLOAD_BYTES + 1)
    if not contents:
        raise HTTPException(status_code=400, detail="The image is empty.")
    if len(contents) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="Image must be 10 MB or smaller.")
    try:
        return predict_image(contents)
    except FileNotFoundError as error:
        raise HTTPException(status_code=503, detail=str(error)) from error
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error
