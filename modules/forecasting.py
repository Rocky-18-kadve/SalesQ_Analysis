"""Chronological Scikit-learn sales forecasting module for SalesIQ.

Trains a Ridge regression model with linear trend and cyclical calendar
features on a strict chronological 80/20 train/test split, evaluates
MAE, RMSE, and R², and forecasts 30, 60, or 90 days ahead.
"""

from __future__ import annotations

from typing import Any, Dict

import numpy as np
import pandas as pd
from sklearn.linear_model import Ridge
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score


def _build_features(dates: pd.Series, origin: pd.Timestamp) -> np.ndarray:
    """Create deterministic time-trend and Fourier seasonal features."""
    day_index = (dates - origin).dt.days.astype(float).values
    doy = dates.dt.dayofyear.astype(float).values
    dow = dates.dt.dayofweek.astype(float).values
    return np.column_stack(
        [
            day_index,
            day_index ** 2 / 1e6,
            np.sin(2.0 * np.pi * doy / 365.25),
            np.cos(2.0 * np.pi * doy / 365.25),
            np.sin(4.0 * np.pi * doy / 365.25),
            np.cos(4.0 * np.pi * doy / 365.25),
            np.sin(2.0 * np.pi * dow / 7.0),
            np.cos(2.0 * np.pi * dow / 7.0),
        ]
    )


def run_sales_forecast(df: pd.DataFrame, horizon_days: int = 30) -> Dict[str, Any]:
    """Train chronological ML forecast model and return metrics + predictions."""
    if df.empty or "Order_Date" not in df.columns or "Sales" not in df.columns:
        return {"status": "insufficient_data", "message": "Dataset is empty. Upload or reset data to run forecasting."}

    daily = (
        df.assign(Order_Date_dt=pd.to_datetime(df["Order_Date"]))
        .groupby("Order_Date_dt", as_index=False)["Sales"]
        .sum()
        .sort_values("Order_Date_dt")
    )

    if len(daily) < 30:
        return {
            "status": "insufficient_data",
            "message": f"At least 30 distinct sales dates are required for reliable ML forecasting (found {len(daily)}). Broaden your filters.",
        }

    # Reindex to continuous daily frequency with 0 for no-sale days to stabilize chronological split
    full_range = pd.date_range(daily["Order_Date_dt"].min(), daily["Order_Date_dt"].max(), freq="D")
    series = daily.set_index("Order_Date_dt").reindex(full_range, fill_value=0.0).reset_index()
    series.columns = ["Date", "Sales"]

    # Smooth 7-day rolling revenue target for realistic enterprise demand forecasting
    series["Smoothed_Sales"] = series["Sales"].rolling(window=7, min_periods=1).mean()
    origin = series["Date"].min()

    X = _build_features(series["Date"], origin)
    y = series["Smoothed_Sales"].values

    split_idx = max(14, int(len(series) * 0.80))
    X_train, X_test = X[:split_idx], X[split_idx:]
    y_train, y_test = y[:split_idx], y[split_idx:]

    model = Ridge(alpha=1.5)
    model.fit(X_train, y_train)
    test_preds = np.maximum(0.0, model.predict(X_test))

    mae = float(mean_absolute_error(y_test, test_preds))
    rmse = float(np.sqrt(mean_squared_error(y_test, test_preds)))
    r2 = float(r2_score(y_test, test_preds)) if len(y_test) > 1 else 0.0

    # Refit on full historical timeline before predicting future horizon
    full_model = Ridge(alpha=1.5)
    full_model.fit(X, y)

    last_date = series["Date"].max()
    future_dates = pd.Series(pd.date_range(last_date + pd.Timedelta(days=1), periods=horizon_days, freq="D"))
    X_future = _build_features(future_dates, origin)
    future_preds = np.maximum(0.0, full_model.predict(X_future))

    residual_std = float(np.std(y_test - test_preds)) if len(y_test) > 1 else mae
    forecast_df = pd.DataFrame(
        {
            "Date": future_dates,
            "Predicted_Sales": np.round(future_preds, 2),
            "Lower_Bound": np.round(np.maximum(0.0, future_preds - 1.28 * residual_std), 2),
            "Upper_Bound": np.round(future_preds + 1.28 * residual_std, 2),
        }
    )

    series["Test_Prediction"] = np.nan
    series.loc[split_idx:, "Test_Prediction"] = np.round(test_preds, 2)

    return {
        "status": "ok",
        "horizon_days": horizon_days,
        "train_size": int(len(X_train)),
        "test_size": int(len(X_test)),
        "mae": round(mae, 2),
        "rmse": round(rmse, 2),
        "r2": round(r2, 4),
        "projected_total": round(float(forecast_df["Predicted_Sales"].sum()), 2),
        "historical_df": series,
        "forecast_df": forecast_df,
    }
