from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import classification_report, roc_auc_score
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

# Resolve paths relative to this script so it works from any folder
BASE_DIR = Path(__file__).resolve().parent
DATA_PATH = BASE_DIR / "Retail_sales.csv"
MODEL_PATH = BASE_DIR / "aylo_slow_risk.joblib"

# 1. Load Retail_sales.csv
df = pd.read_csv(DATA_PATH)
df["Date"] = pd.to_datetime(df["Date"])

# Recover consistent base unit price per product
unit_rev = df["Sales Revenue (USD)"] / df["Units Sold"].replace(0, np.nan)
df["implied_base_price"] = unit_rev / (1 - df["Discount Percentage"] / 100.0)
df["base_price"] = df["Product ID"].map(
    df.groupby("Product ID")["implied_base_price"].median()
)

# Drop truncated product 50239115 (only 29 days of history)
counts = df.groupby("Product ID")["Date"].count()
df = df[df["Product ID"].isin(counts[counts >= 60].index)]
df = df.sort_values(["Product ID", "Date"]).reset_index(drop=True)

# 2. Build weekly snapshots: past 14 days (inputs) -> next 30 days (target)
rows = []
for pid, g in df.groupby("Product ID"):
    g = g.sort_values("Date").reset_index(drop=True)
    units = g["Units Sold"].values
    dates = g["Date"].values
    cat = g["Product Category"].iloc[0]
    price = float(g["base_price"].iloc[0])

    for t in range(13, len(g) - 30, 7):
        past14 = units[t - 13 : t + 1]
        fut30 = units[t + 1 : t + 31]
        d = pd.Timestamp(dates[t])
        rows.append({
            "Date": d,
            "Category": cat,
            "Month_sin": np.sin(2 * np.pi * d.month / 12),
            "Month_cos": np.cos(2 * np.pi * d.month / 12),
            "Base_Price": round(price, 2),
            "Sold_Past_14d": int(past14.sum()),
            "Low_Sales_Days_14d": int((past14 <= 3).sum()),
            "Future_30d_Units": int(fut30.sum()),
        })

snap = pd.DataFrame(rows)

# 3. Strict time-based split (prevents future leakage!)
# Train: Jan 14 - Nov 30, 2022 (keeps 30-day forward targets inside 2022)
# Test:  2023 (completely unseen future year)
train_df = snap[snap["Date"] < "2022-12-01"].copy()
test_df = snap[snap["Date"] >= "2023-01-01"].copy()

# Label slow-moving items using ONLY 2022's 30th percentile
slow_cutoff = train_df["Future_30d_Units"].quantile(0.30)
train_df["is_slow_30d"] = (train_df["Future_30d_Units"] <= slow_cutoff).astype(int)
test_df["is_slow_30d"] = (test_df["Future_30d_Units"] <= slow_cutoff).astype(int)
print(f"Slow-moving threshold (from 2022 only): <= {slow_cutoff:.1f} units in next 30d")

# 4. Build Pipeline (Discount & Marketing Spend excluded - random noise in this CSV)
cat_cols = ["Category"]
num_cols = ["Month_sin", "Month_cos", "Base_Price", "Sold_Past_14d", "Low_Sales_Days_14d"]
feature_cols = cat_cols + num_cols

preprocessor = ColumnTransformer([
    ("num", StandardScaler(), num_cols),
    ("cat", OneHotEncoder(handle_unknown="ignore"), cat_cols),
])

model = Pipeline([
    ("prep", preprocessor),
    ("clf", RandomForestClassifier(
        n_estimators=200,
        max_depth=6,
        random_state=42,
        class_weight="balanced",
    )),
])

# 5. Train on 2022
model.fit(train_df[feature_cols], train_df["is_slow_30d"])

# 6. Evaluate on unseen 2023
y_prob = model.predict_proba(test_df[feature_cols])[:, 1]
y_pred = (y_prob >= 0.5).astype(int)

print(f"Overall 2023 ROC-AUC: {roc_auc_score(test_df['is_slow_30d'], y_prob):.3f}")
print(classification_report(test_df["is_slow_30d"], y_pred, target_names=["Normal", "Slow/Freeze"]))

cloth_mask = test_df["Category"] == "Clothing"
cloth_auc = roc_auc_score(test_df.loc[cloth_mask, "is_slow_30d"], y_prob[cloth_mask])
print(f"Clothing-only 2023 ROC-AUC: {cloth_auc:.3f}")

# 7. Save model artifact + threshold + feature list
joblib.dump(
    {
        "model": model,
        "slow_cutoff_30d": float(slow_cutoff),
        "features": feature_cols,
    },
    MODEL_PATH,
)
print(f"Saved: {MODEL_PATH}")
