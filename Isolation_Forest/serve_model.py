from pathlib import Path
from typing import Optional

import joblib
import numpy as np
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field


BASE_DIR = Path(__file__).resolve().parent
MODEL_PATH = BASE_DIR / "insider_threat_model.pkl"
SCALER_PATH = BASE_DIR / "feature_scaler.pkl"

app = FastAPI(title="Insider Threat ML API", version="1.0.0")

model = None
scaler = None


class PredictRequest(BaseModel):
    login_hour: int = Field(..., ge=0, le=23)
    session_duration: float = Field(..., ge=0)
    file_access_count: int = Field(..., ge=0)
    files_copied: int = Field(..., ge=0)
    sensitive_interactions: int = Field(..., ge=0)


class PredictResponse(BaseModel):
    anomaly: int
    score: float
    raw_decision: float
    model_loaded: bool
    message: Optional[str] = None


def load_artifacts() -> None:
    global model, scaler
    if not MODEL_PATH.exists() or not SCALER_PATH.exists():
        model = None
        scaler = None
        return
    model = joblib.load(MODEL_PATH)
    scaler = joblib.load(SCALER_PATH)


@app.on_event("startup")
def startup_event() -> None:
    load_artifacts()


import subprocess

@app.get("/health")
def health():
    return {
        "status": "ok",
        "model_loaded": model is not None and scaler is not None,
        "model_path": str(MODEL_PATH),
        "scaler_path": str(SCALER_PATH),
    }

@app.post("/retrain")
def retrain():
    try:
        # Run the training script as a subprocess
        result = subprocess.run(
            ["python", str(BASE_DIR / "train_model.py")],
            capture_output=True,
            text=True,
            check=True
        )
        # Reload the model and scaler
        load_artifacts()
        return {"message": "Model retrained and reloaded successfully", "logs": result.stdout}
    except subprocess.CalledProcessError as e:
        raise HTTPException(status_code=500, detail=f"Retraining failed: {e.stderr}")


@app.post("/predict", response_model=PredictResponse)
def predict(payload: PredictRequest):
    if model is None or scaler is None:
        raise HTTPException(
            status_code=503,
            detail="Model artifacts are missing. Run train_model.py first.",
        )

    features = np.array(
        [
            [
                payload.login_hour,
                payload.session_duration,
                payload.file_access_count,
                payload.files_copied,
                payload.sensitive_interactions,
            ]
        ]
    )
    scaled = scaler.transform(features)

    pred = int(model.predict(scaled)[0])  # 1 normal, -1 anomaly
    decision = float(model.decision_function(scaled)[0])

    # Convert to anomaly risk score in [0, 1], higher means riskier.
    score = float(1.0 / (1.0 + np.exp(decision)))

    return PredictResponse(
        anomaly=pred,
        score=score,
        raw_decision=decision,
        model_loaded=True,
        message="1=normal, -1=anomaly",
    )
