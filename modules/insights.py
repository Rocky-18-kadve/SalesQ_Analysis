"""Dynamic, data-driven Smart Business Insights engine for SalesIQ.

Computes all insights programmatically from the filtered dataset without
hardcoded metrics or canned conclusions.
"""

from __future__ import annotations

from typing import Any, Dict, List

import numpy as np
import pandas as pd

from modules.analytics import format_currency, safe_divide


def generate_smart_insights(df: pd.DataFrame, currency: str = "INR") -> List[Dict[str, str]]:
    """Generate dynamic insights, anomaly alerts, and business recommendations."""
    if df.empty:
        return [
            {
                "category": "Data Coverage",
                "severity": "warning",
                "title": "No records match the current filter selection",
                "detail": "Widen the date range or reset global filters to compute business insights.",
                "recommendation": "Use the Reset Filters control in the sidebar to restore the full dataset.",
            }
        ]

    insights: List[Dict[str, str]] = []
    temp = df.copy()
    temp["Order_Date_dt"] = pd.to_datetime(temp["Order_Date"])
    temp["YearMonth"] = temp["Order_Date_dt"].dt.to_period("M").astype(str)

    # 1. Recent momentum / MoM growth or decline
    monthly = temp.groupby("YearMonth", as_index=False).agg(Sales=("Sales", "sum"), Profit=("Profit", "sum"))
    monthly = monthly.sort_values("YearMonth")
    if len(monthly) >= 2:
        last_m = monthly.iloc[-1]
        prev_m = monthly.iloc[-2]
        mom_pct = safe_divide(last_m["Sales"] - prev_m["Sales"], abs(prev_m["Sales"])) * 100.0
        direction = "growth" if mom_pct >= 0 else "decline"
        insights.append(
            {
                "category": "Revenue Momentum",
                "severity": "positive" if mom_pct >= 0 else "alert",
                "title": f"{abs(mom_pct):.1f}% Month-over-Month revenue {direction} in {last_m['YearMonth']}",
                "detail": (
                    f"Revenue moved from {format_currency(prev_m['Sales'], currency)} in {prev_m['YearMonth']} "
                    f"to {format_currency(last_m['Sales'], currency)} in {last_m['YearMonth']}."
                ),
                "recommendation": (
                    "Maintain inventory allocation for top-converting SKUs during this growth wave."
                    if mom_pct >= 0
                    else "Audit order volume drop by category and launch targeted re-engagement campaigns for repeat buyers."
                ),
            }
        )

    # 2. Top-performing product & category share
    total_sales = float(temp["Sales"].sum())
    prod_grp = temp.groupby("Product_Name", as_index=False).agg(Sales=("Sales", "sum"), Profit=("Profit", "sum"))
    top_prod = prod_grp.sort_values("Sales", ascending=False).iloc[0]
    share = safe_divide(top_prod["Sales"], total_sales) * 100.0
    insights.append(
        {
            "category": "Product Leadership",
            "severity": "positive",
            "title": f"{top_prod['Product_Name']} leads with {share:.1f}% of total revenue",
            "detail": (
                f"Generated {format_currency(top_prod['Sales'], currency)} in revenue and "
                f"{format_currency(top_prod['Profit'], currency)} in net profit."
            ),
            "recommendation": "Protect stock levels and bundle complementary accessories with this flagship SKU.",
        }
    )

    # 3. Loss-making product detection
    loss_prods = prod_grp[prod_grp["Profit"] < 0].sort_values("Profit")
    if not loss_prods.empty:
        worst = loss_prods.iloc[0]
        total_loss = abs(float(loss_prods["Profit"].sum()))
        insights.append(
            {
                "category": "Margin Leakage",
                "severity": "alert",
                "title": f"{len(loss_prods)} loss-making product(s) eroded {format_currency(total_loss, currency)} in profit",
                "detail": (
                    f"Largest drag is {worst['Product_Name']} ({format_currency(worst['Profit'], currency)} net loss)."
                ),
                "recommendation": "Cap promotional discount tiers below gross margin thresholds or renegotiate supplier unit cost.",
            }
        )

    # 4. Regional profitability leader vs laggard
    reg_grp = temp.groupby("Region", as_index=False).agg(Sales=("Sales", "sum"), Profit=("Profit", "sum"))
    if len(reg_grp) >= 2:
        reg_grp["Margin"] = reg_grp.apply(lambda r: safe_divide(r["Profit"], r["Sales"]) * 100.0, axis=1)
        best_r = reg_grp.sort_values("Sales", ascending=False).iloc[0]
        lowest_m = reg_grp.sort_values("Margin", ascending=True).iloc[0]
        insights.append(
            {
                "category": "Regional Performance",
                "severity": "info",
                "title": f"{best_r['Region']} leads revenue; {lowest_m['Region']} trails on profit margin",
                "detail": (
                    f"{best_r['Region']} delivered {format_currency(best_r['Sales'], currency)} "
                    f"({best_r['Margin']:.1f}% margin), while {lowest_m['Region']} operated at {lowest_m['Margin']:.1f}% margin."
                ),
                "recommendation": f"Replicate {best_r['Region']}'s pricing mix in {lowest_m['Region']} and review regional discounting.",
            }
        )

    # 5. Z-score anomaly detection on order amounts
    sales_vals = temp["Sales"].values
    if len(sales_vals) >= 15:
        mean_v = float(np.mean(sales_vals))
        std_v = float(np.std(sales_vals))
        if std_v > 0:
            temp["z_score"] = (temp["Sales"] - mean_v) / std_v
            anomalies = temp[temp["z_score"] >= 3.0].sort_values("Sales", ascending=False)
            if not anomalies.empty:
                top_a = anomalies.iloc[0]
                insights.append(
                    {
                        "category": "Anomaly Detection",
                        "severity": "warning",
                        "title": f"Detected {len(anomalies)} statistically unusual bulk sales spike(s) (Z >= 3.0)",
                        "detail": (
                            f"Peak outlier: {top_a['Order_ID']} on {top_a['Order_Date']} for "
                            f"{format_currency(top_a['Sales'], currency)} ({top_a['Product_Name']}, Qty {int(top_a['Quantity'])})."
                        ),
                        "recommendation": "Separate enterprise bulk deals from retail baseline forecasts to prevent demand skew.",
                    }
                )

    # 6. Discount impact correlation
    high_disc = temp[temp["Discount"] >= 0.15]
    low_disc = temp[temp["Discount"] < 0.15]
    if not high_disc.empty and not low_disc.empty:
        high_m = safe_divide(float(high_disc["Profit"].sum()), float(high_disc["Sales"].sum())) * 100.0
        low_m = safe_divide(float(low_disc["Profit"].sum()), float(low_disc["Sales"].sum())) * 100.0
        if low_m - high_m >= 5.0:
            insights.append(
                {
                    "category": "Pricing Strategy",
                    "severity": "warning",
                    "title": f"Orders with >=15% discount lose {low_m - high_m:.1f} percentage points of margin",
                    "detail": (
                        f"Discounted orders average {high_m:.1f}% profit margin vs {low_m:.1f}% on low/zero-discount orders."
                    ),
                    "recommendation": "Shift from blanket percentage discounts to volume-tiered bundles on high-margin categories.",
                }
            )

    return insights
