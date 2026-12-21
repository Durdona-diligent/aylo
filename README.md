<img src="public/brand/aylo-full-light-bg.png" alt="Aylo" width="160">

# AYLO — Smart Inventory Cash Recovery (Team Fynora)

**AYLO** helps local apparel shops (e.g., Xonqa, Urganch) unlock frozen working capital tied up in slow-moving stock through group-buy pickup deals—with **zero upfront ad spend** and **in-store cash checkout** (no online payments).

## Architecture: Deterministic Math vs. ML

| Layer | Responsibility | Source |
| --- | --- | --- |
| **Deterministic financial math** | Frozen cash, profit-floor guard (`Foyda rejimi`: `tannarx * (1 + minMargin%)`), cash-unlock floor (`Naqd pul ochish`: `tannarx * 95%`), tier projections, and KPI totals. Never delegated to ML. | `src/utils/finance.ts` |
| **ML freeze-risk prediction** | Estimates 30-day slow-moving risk (`freeze_risk_pct`, 0–100) and suggests a mode (`keep_price` `< 40`, `profit_mode` `40–70`, `cash_unlock` `>= 70`) using a `RandomForestClassifier`. | `ml/train_aylo.py`, `ml/main.py` |
| **Offline fallback** | If the FastAPI server is unreachable, the UI never crashes and falls back to days-sitting rules (`0–20` green, `21–44` yellow, `45+` red) with note: *"ML API ulanmagan — kunlar bo'yicha qoida rejimi"*. | `src/services/freezeRiskApi.ts` |

## Dataset Audit (3 CSVs)

- **`retail_store_inventory.csv` — Rejected:** high synthetic noise and leakage risks; unsuitable for forward slow-moving prediction.
- **`Fashion_Retail_Sales.csv` — Rejected:** missing unit sales volume required to measure stock velocity.
- **`Retail_sales.csv` — Selected (with cleanup):**
  - Dropped **`Discount Percentage`** and **`Marketing Spend (USD)`** from model features (random noise in this dataset).
  - Dropped truncated product `50239115` (only 29 days of history).
  - Recovered base unit price per product (`implied_base_price` median) and used strictly backward-looking 14-day inputs (`Sold_Past_14d`, `Low_Sales_Days_14d`) plus seasonality (`Month_sin`, `Month_cos`), `Category`, and `Base_Price`.
  - Uzbek apparel categories (`kurtka`, `koylak`, `ko'ylak`, `xudi`, `etik`, `shim`, `bolalar`, `kiyim`, etc.) are mapped to `"Clothing"` at inference time.

## 2023 Unseen-Test Metrics

Strict time-based split (no future leakage):
- **Train:** Jan 14 – Nov 30, 2022 (forward 30-day targets stay inside 2022)
- **Slow-moving threshold (2022 only, 30th percentile):** `<= 161.0` units in next 30 days
- **Test (unseen 2023):**
  - **Overall ROC-AUC:** `0.876`
  - **Clothing-only ROC-AUC:** `0.934`

> **DEMO note:** Frontend prices are in UZS while `Retail_sales.csv` uses USD, and 14-day sales velocity fields are approximated from `yotganKun` until live POS history is connected.

## Setup

### 1. ML API (`ml/`)

```bash
cd ml
python -m venv .venv
# Windows PowerShell:
.venv\Scripts\Activate.ps1
# macOS/Linux:
# source .venv/bin/activate

pip install -r requirements.txt
python train_aylo.py          # generates ml/aylo_slow_risk.joblib
fastapi dev main.py --port 8000
```

Endpoints:
- `GET /health` → `{"status": "ok"}`
- `POST /predict` → accepts `{category, month, base_price, sold_past_14d, low_sales_days_14d}` and returns `{freeze_risk_pct, recommended_mode, model_note}`

### 2. Frontend

```bash
npm install
# Optional: override API URL (defaults to http://127.0.0.1:8000)
# VITE_API_URL=http://127.0.0.1:8000
npm run dev
```

Production build:

```bash
npm run build
```

*Built by Team Fynora.*


## Yangilanishlar (hackathon oldi)

- **Terminologiya:** «Sof foyda» → **Yalpi foyda** (sotuv tushumi − tannarx; ijara/soliq ayirilmagan). Ustama foizi va yalpi foyda marjasi ajratildi (`calcMarkupPct`, `calcGrossMarginPct`).
- **Muzlash xavfi bahosi:** model natijasi kalibrlangan ehtimollik emas, 0–100 baho sifatida ko‘rsatiladi; DEMO modeli mahalliy do‘kon ma'lumotida tekshirilmagani aytiladi.
- **Zarar ogohlantirishi:** tannarxdan past narx (Naqd pul ochish, 95%) uchun birlikka va jami zarar ko‘rsatiladi; saqlashdan oldin tasdiqlash oynasi (`calcLiquidationLoss`).
- **AI tahlil sahifasi** (`src/pages/AiAnalysisPage.tsx`) va Bosh sahifada **AYLO tavsiyasi** (`src/utils/aiAnalysis.ts`).
- **Hisobotlar sahifasi** (`src/pages/ReportsPage.tsx`, `src/utils/reports.ts`): savdo natijalari, aksiya funnel’i, xavf/toifa bo‘yicha muzlagan mablag‘, aksiyalar samaradorligi, band kodlari CSV eksporti.
- **Testlar:** `npm test` (16 ta hisob-kitob testi, `tests/finance.test.ts`).

## Yakuniy bosqich

Ishga tushirish: `npm ci`, `npm run dev`. Test: `npm test`. Build: `npm run build`.
Qo‘shildi: do‘kon sozlamalari, reklama matni, Excel/PDF hisobot.
Cheklovlar: ma’lumot brauzerda saqlanadi, Telegram bot integratsiyasi yo‘q, hisobot yalpi foydani ko‘rsatadi.
