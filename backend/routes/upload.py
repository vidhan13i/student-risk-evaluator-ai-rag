"""
Upload API — accept new students.csv or historical_interventions.csv
"""
import shutil
from pathlib import Path

from fastapi import APIRouter, File, UploadFile, HTTPException
from core.cache import cache
from core.config import settings

router = APIRouter()

ALLOWED_FILES = {"students.csv", "historical_interventions.csv"}


@router.post("/upload", summary="Upload a new students.csv or historical_interventions.csv")
async def upload_csv(file: UploadFile = File(...)):
    if file.filename not in ALLOWED_FILES:
        raise HTTPException(
            status_code=400,
            detail=f"Only these files are accepted: {ALLOWED_FILES}",
        )

    if not file.filename.endswith(".csv"):
        raise HTTPException(status_code=400, detail="Only .csv files are accepted")

    dest = Path(settings.DATA_DIR) / file.filename
    dest.parent.mkdir(parents=True, exist_ok=True)

    try:
        with dest.open("wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"File save failed: {e}")
    finally:
        file.file.close()

    # Invalidate cache so next request re-processes the new data
    cache.clear()

    return {
        "status": "ok",
        "filename": file.filename,
        "path": str(dest),
        "message": "Cache cleared. Next request will process the new file.",
    }
