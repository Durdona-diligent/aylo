import math
from pathlib import Path
from typing import Literal

import joblib
import pandas as pd
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

BASE_DIR = Path(__file__).resolve().parent
MODEL_PATH = BASE_DIR / "aylo_slow_risk.joblib"

MODEL_NOTE = "DEMO: Retail_sales.csv 2022->2023 RandomForest, 0.934 Clothing ROC-AUC"

UZBEK_CLOTHING_KEYWORDS = (
    "kurtka",
    "koylak",
    "ko'ylak",
    "ko‘ylak",
    "ko`ylak",
    "xudi",
    "etik",
    "shim",
    "bolalar",
    "kiyim",
    "ustki",
    "trikotaj",
    "palto",
    "sviter",
    "jinsi",
    "futbolka",
    "kofta",
    "poyabzal",
    "oyoq",
    "krossovka",
    "jaket",
    "pidjak",
    "dress",
    "jacket",
    "shirt",
    "hoodie",
    "shoes",
    "apparel",
    "fashion",
    "clothing",
)

KNOWN_CATEGORIES = {
    "clothing": "Clothing",
    "electronics": "Electronics",
    "furniture": "Furniture",
    "groceries": "Groceries",
}


def map_category(raw_category: str) -> str:
    """Map Uzbek apparel/clothing category names to the model's 'Clothing' label."""
    normalized = (raw_category or "").strip().lower()
    if normalized in KNOWN_CATEGORIES:
        return KNOWN_CATEGORIES[normalized]
    if any(keyword in normalized for keyword in UZBEK_CLOTHING_KEYWORDS):
        return "Clothing"
    return raw_category.strip() or "Clothing"


class PredictRequest(BaseModel):
    category: str = Field(..., min_length=1, examples=["Ustki kiyim"])
    month: int = Field(..., ge=1, le=12, examples=[12])
    base_price: float = Field(..., gt=0, examples=[23.4])
    sold_past_14d: int = Field(..., ge=0, examples=[18])
    low_sales_days_14d: int = Field(..., ge=0, le=14, examples=[10])


class PredictResponse(BaseModel):
    freeze_risk_pct: float
    recommended_mode: Literal["keep_price", "profit_mode", "cash_unlock"]
    model_note: str


artifact = joblib.load(MODEL_PATH)
model = artifact["model"]
features: list[str] = list(artifact["features"])

app = FastAPI(title="AYLO Freeze Risk API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origin_regex=r"^https?://(localhost|127\.0\.0\.1)(:\d+)?$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/predict", response_model=PredictResponse)
def predict(payload: PredictRequest) -> PredictResponse:
    try:
        mapped_category = map_category(payload.category)
        month_sin = math.sin(2 * math.pi * payload.month / 12)
        month_cos = math.cos(2 * math.pi * payload.month / 12)

        row = {
            "Category": mapped_category,
            "Month_sin": month_sin,
            "Month_cos": month_cos,
            "Base_Price": float(payload.base_price),
            "Sold_Past_14d": int(payload.sold_past_14d),
            "Low_Sales_Days_14d": int(payload.low_sales_days_14d),
        }
        input_df = pd.DataFrame([row])[features]

        prob = float(model.predict_proba(input_df)[0][1])
        freeze_risk_pct = round(max(0.0, min(100.0, prob * 100.0)), 1)

        if freeze_risk_pct < 40.0:
            recommended_mode: Literal["keep_price", "profit_mode", "cash_unlock"] = "keep_price"
        elif freeze_risk_pct < 70.0:
            recommended_mode = "profit_mode"
        else:
            recommended_mode = "cash_unlock"

        return PredictResponse(
            freeze_risk_pct=freeze_risk_pct,
            recommended_mode=recommended_mode,
            model_note=MODEL_NOTE,
        )
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Prediction error: {exc}") from exc
