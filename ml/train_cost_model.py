"""
SYNTHETIC training dataset calibrated to CGHS Oct 2025 multipliers —
illustrative ML cost-spread modeling, NOT real private-hospital billing claims.

Trains an interpretable log-linear Ridge regression model predicting log(total_episode_inr)
with empirical per-category residual quantile calibration (P10 / P50 / P90).
Supports numpy + scikit-learn when available, with a pure-Python stdlib closed-form Ridge fallback.
"""

from __future__ import annotations

import json
import math
import os
import random
from datetime import datetime, timezone
from pathlib import Path
from typing import Dict, List, Tuple

try:
    import numpy as np  # type: ignore
    from sklearn.linear_model import Ridge  # type: ignore

    HAS_SKLEARN = True
except ImportError:
    HAS_SKLEARN = False

SEED = 42
N_SAMPLES = 4000
ALPHA = 2.5

CATEGORIES = ["consultation", "lab", "imaging", "daycare", "procedure", "surgery"]
CITY_TIERS = {"X": 1.0, "Y": 0.90, "Z": 0.80}
ACCREDITATIONS = {"non_nabh": 0.85, "nabh_nabl": 1.0, "super_specialty": 1.15}
WARDS = {"general": 0.95, "semi_private": 1.0, "private": 1.05}

CATEGORY_BASE_RANGES = {
    "consultation": (300.0, 1200.0),
    "lab": (100.0, 12000.0),
    "imaging": (600.0, 8500.0),
    "daycare": (8000.0, 28000.0),
    "procedure": (22000.0, 110000.0),
    "surgery": (30000.0, 180000.0),
}

CATEGORY_SPREAD_SIGMA = {
    "consultation": 0.14,
    "lab": 0.16,
    "imaging": 0.18,
    "daycare": 0.22,
    "procedure": 0.26,
    "surgery": 0.30,
}

FEATURE_NAMES = [
    "log_base_cghs",
    "tier_y",
    "tier_z",
    "acc_non_nabh",
    "acc_super_specialty",
    "ward_general_adj",
    "ward_private_adj",
    "is_secondary_procedure",
    "complexity_tier",
    "cat_lab",
    "cat_imaging",
    "cat_daycare",
    "cat_procedure",
    "cat_surgery",
]


def percentile(sorted_vals: List[float], q: float) -> float:
    if not sorted_vals:
        return 0.0
    pos = (len(sorted_vals) - 1) * q
    lo = int(math.floor(pos))
    hi = int(math.ceil(pos))
    if lo == hi:
        return sorted_vals[lo]
    frac = pos - lo
    return sorted_vals[lo] * (1.0 - frac) + sorted_vals[hi] * frac


def generate_dataset(seed: int = SEED, n: int = N_SAMPLES) -> Tuple[List[List[float]], List[float], List[str], List[float]]:
    rng = random.Random(seed)
    X: List[List[float]] = []
    y_log: List[float] = []
    cats: List[str] = []
    y_inr: List[float] = []

    for _ in range(n):
        cat = rng.choice(CATEGORIES)
        lo, hi = CATEGORY_BASE_RANGES[cat]
        # Log-uniform base sampling
        base_cghs = math.exp(rng.uniform(math.log(lo), math.log(hi)))
        city_tier = rng.choices(["X", "Y", "Z"], weights=[0.35, 0.45, 0.20])[0]
        acc = rng.choices(["non_nabh", "nabh_nabl", "super_specialty"], weights=[0.25, 0.55, 0.20])[0]
        ward = rng.choices(["general", "semi_private", "private"], weights=[0.25, 0.50, 0.25])[0]
        ward_adjusts = 1 if cat in ("procedure", "surgery") else 0
        is_secondary = 1 if (cat in ("procedure", "surgery", "daycare") and rng.random() < 0.18) else 0
        complexity = rng.choices([0, 1, 2], weights=[0.60, 0.28, 0.12])[0]

        # Deterministic CGHS benchmark base
        mult = CITY_TIERS[city_tier] * ACCREDITATIONS[acc]
        if ward_adjusts:
            mult *= WARDS[ward]
        if is_secondary:
            mult *= 0.50

        # Private-market episode uplift & complexity multiplier + realistic log-normal spread
        private_uplift = 1.12 if acc == "super_specialty" else (1.06 if acc == "nabh_nabl" else 0.96)
        complexity_mult = 1.0 + 0.14 * complexity
        sigma = CATEGORY_SPREAD_SIGMA[cat]
        noise = rng.gauss(0.0, sigma)

        episode_inr = max(50.0, base_cghs * mult * private_uplift * complexity_mult * math.exp(noise))
        log_target = math.log(episode_inr)

        row = [
            math.log(base_cghs),
            1.0 if city_tier == "Y" else 0.0,
            1.0 if city_tier == "Z" else 0.0,
            1.0 if acc == "non_nabh" else 0.0,
            1.0 if acc == "super_specialty" else 0.0,
            1.0 if (ward_adjusts and ward == "general") else 0.0,
            1.0 if (ward_adjusts and ward == "private") else 0.0,
            float(is_secondary),
            float(complexity),
            1.0 if cat == "lab" else 0.0,
            1.0 if cat == "imaging" else 0.0,
            1.0 if cat == "daycare" else 0.0,
            1.0 if cat == "procedure" else 0.0,
            1.0 if cat == "surgery" else 0.0,
        ]

        X.append(row)
        y_log.append(log_target)
        cats.append(cat)
        y_inr.append(episode_inr)

    return X, y_log, cats, y_inr


def solve_linear_system(A: List[List[float]], b: List[float]) -> List[float]:
    """Gaussian elimination with partial pivoting for small dense systems."""
    m = len(b)
    aug = [A[i][:] + [b[i]] for i in range(m)]

    for col in range(m):
        pivot_row = max(range(col, m), key=lambda r: abs(aug[r][col]))
        aug[col], aug[pivot_row] = aug[pivot_row], aug[col]
        pivot = aug[col][col]
        if abs(pivot) < 1e-12:
            continue
        for j in range(col, m + 1):
            aug[col][j] /= pivot
        for r in range(m):
            if r != col and abs(aug[r][col]) > 1e-15:
                factor = aug[r][col]
                for j in range(col, m + 1):
                    aug[r][j] -= factor * aug[col][j]

    return [aug[i][m] for i in range(m)]


def fit_ridge_pure_python(X_std: List[List[float]], y: List[float], alpha: float) -> Tuple[float, List[float]]:
    n = len(X_std)
    d = len(X_std[0])
    y_mean = sum(y) / n
    y_centered = [yi - y_mean for yi in y]

    # Compute X^T X + alpha * I
    xtx = [[0.0] * d for _ in range(d)]
    xty = [0.0] * d
    for i in range(n):
        row = X_std[i]
        yc = y_centered[i]
        for j in range(d):
            rj = row[j]
            xty[j] += rj * yc
            for k in range(j, d):
                xtx[j][k] += rj * row[k]
    for j in range(d):
        for k in range(j):
            xtx[j][k] = xtx[k][j]
        xtx[j][j] += alpha

    coefs = solve_linear_system(xtx, xty)
    return y_mean, coefs


def main() -> None:
    X, y_log, cats, y_inr = generate_dataset()
    split_idx = int(len(X) * 0.80)

    X_train, X_test = X[:split_idx], X[split_idx:]
    y_train, y_test = y_log[:split_idx], y_log[split_idx:]
    cats_test = cats[split_idx:]
    y_inr_test = y_inr[split_idx:]

    d = len(FEATURE_NAMES)
    means = [sum(row[j] for row in X_train) / len(X_train) for j in range(d)]
    stds = []
    for j in range(d):
        var = sum((row[j] - means[j]) ** 2 for row in X_train) / len(X_train)
        stds.append(math.sqrt(var) if var > 1e-12 else 1.0)

    def standardize(rows: List[List[float]]) -> List[List[float]]:
        return [[(row[j] - means[j]) / stds[j] for j in range(d)] for row in rows]

    X_train_std = standardize(X_train)
    X_test_std = standardize(X_test)

    if HAS_SKLEARN:
        model = Ridge(alpha=ALPHA, random_state=SEED)
        model.fit(np.array(X_train_std), np.array(y_train))
        intercept = float(model.intercept_)
        coefs = [float(c) for c in model.coef_]
        backend_used = "numpy+scikit-learn"
    else:
        intercept, coefs = fit_ridge_pure_python(X_train_std, y_train, ALPHA)
        backend_used = "python-stdlib-closed-form-ridge"

    def predict_log(row_std: List[float]) -> float:
        return intercept + sum(row_std[j] * coefs[j] for j in range(d))

    # Validation / test predictions & per-category residual quantiles
    preds_log = [predict_log(r) for r in X_test_std]
    residuals_by_cat: Dict[str, List[float]] = {c: [] for c in CATEGORIES}
    for pred, actual, cat in zip(preds_log, y_test, cats_test):
        residuals_by_cat[cat].append(actual - pred)

    # Use first half of test residuals for quantile calibration, evaluate on full test set
    quantiles_by_cat: Dict[str, Dict[str, float]] = {}
    for cat, res_list in residuals_by_cat.items():
        calib = sorted(res_list[: max(1, len(res_list) // 2)])
        quantiles_by_cat[cat] = {
            "p10": round(percentile(calib, 0.10), 6),
            "p50": round(percentile(calib, 0.50), 6),
            "p90": round(percentile(calib, 0.90), 6),
        }

    # Test metrics
    abs_errors_inr: List[float] = []
    sq_errors_inr: List[float] = []
    rel_errors_pct: List[float] = []
    covered_80 = 0
    y_test_mean = sum(y_test) / len(y_test)
    ss_tot = sum((yt - y_test_mean) ** 2 for yt in y_test)
    ss_res = 0.0

    for pred_l, actual_l, actual_inr, cat in zip(preds_log, y_test, y_inr_test, cats_test):
        ss_res += (actual_l - pred_l) ** 2
        q = quantiles_by_cat[cat]
        p10_inr = math.exp(pred_l + q["p10"])
        p50_inr = math.exp(pred_l + q["p50"])
        p90_inr = math.exp(pred_l + q["p90"])
        abs_errors_inr.append(abs(actual_inr - p50_inr))
        sq_errors_inr.append((actual_inr - p50_inr) ** 2)
        rel_errors_pct.append(abs(actual_inr - p50_inr) / max(1.0, actual_inr) * 100.0)
        if p10_inr <= actual_inr <= p90_inr:
            covered_80 += 1

    mae_inr = round(sum(abs_errors_inr) / len(abs_errors_inr), 2)
    rmse_inr = round(math.sqrt(sum(sq_errors_inr) / len(sq_errors_inr)), 2)
    r2_log = round(1.0 - (ss_res / ss_tot), 4)
    coverage_pct = round(covered_80 / len(y_test) * 100.0, 2)
    median_rel_err = round(percentile(sorted(rel_errors_pct), 0.50), 2)

    out_dir = Path(__file__).resolve().parent.parent / "server" / "src" / "ml"
    out_dir.mkdir(parents=True, exist_ok=True)

    trained_at = datetime.now(timezone.utc).isoformat()
    version = "1.0.0-cghs2025-ridge"

    artifacts = {
        "version": version,
        "trained_at": trained_at,
        "backend": backend_used,
        "alpha": ALPHA,
        "feature_names": FEATURE_NAMES,
        "means": [round(m, 6) for m in means],
        "stds": [round(s, 6) for s in stds],
        "intercept": round(intercept, 6),
        "coefficients": [round(c, 6) for c in coefs],
        "category_residual_quantiles": quantiles_by_cat,
    }

    model_card = {
        "model_name": "SehatRoute Care-Episode Cost Spread Estimator",
        "version": version,
        "dataset_type": "SYNTHETIC_CALIBRATED_TO_CGHS_OCT_2025",
        "training_backend": backend_used,
        "sample_count": N_SAMPLES,
        "train_test_split": "80% train (3,200) / 20% test (800)",
        "metrics": {
            "mae_inr": mae_inr,
            "rmse_inr": rmse_inr,
            "r2_log": r2_log,
            "interval_80_coverage_pct": coverage_pct,
            "median_relative_error_pct": median_rel_err,
        },
        "intended_use": "Provides illustrative P10/P50/P90 episode cost-spread intervals anchored to CGHS Oct 2025 multipliers when hospital quotations are incomplete.",
        "limitations": [
            "Trained on synthetic data calibrated to CGHS Oct 2025 multipliers — NOT real private-hospital billing claims.",
            "Does not account for unexpected ICU complications, premium imported implants, or hospital-specific room upgrades.",
            "Always confirm final pricing via a direct hospital quotation.",
        ],
        "trained_at": trained_at,
    }

    with open(out_dir / "cost_model_artifacts.json", "w", encoding="utf-8") as f:
        json.dump(artifacts, f, indent=2)

    with open(out_dir / "model_card.json", "w", encoding="utf-8") as f:
        json.dump(model_card, f, indent=2)

    print(f"[ml] Trained ({backend_used}) -> {out_dir}")
    print(f"[ml] Metrics: MAE=₹{mae_inr}, RMSE=₹{rmse_inr}, R2_log={r2_log}, 80%_cov={coverage_pct}%, MedRelErr={median_rel_err}%")


if __name__ == "__main__":
    main()
