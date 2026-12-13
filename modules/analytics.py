"""Core KPI, time-series, product, customer, regional, and P&L calculations for SalesIQ."""

from __future__ import annotations

from typing import Any, Dict, List

try:
    import pandas as pd
except ImportError:  # pragma: no cover
    pd = None  # type: ignore

CURRENCY_CONFIG: Dict[str, Dict[str, Any]] = {
    "INR": {"symbol": "₹", "rate": 1.0, "label": "INR (₹)"},
    "USD": {"symbol": "$", "rate": 0.0119, "label": "USD ($)"},
    "EUR": {"symbol": "€", "rate": 0.0110, "label": "EUR (€)"},
    "GBP": {"symbol": "£", "rate": 0.0094, "label": "GBP (£)"},
}


def safe_divide(numerator: float, denominator: float) -> float:
    """Safely divide two numbers, returning 0.0 when denominator is zero."""
    return numerator / denominator if denominator else 0.0


def format_currency(amount_inr: float, currency: str = "INR") -> str:
    """Convert INR amount to selected currency and format cleanly."""
    cfg = CURRENCY_CONFIG.get(currency, CURRENCY_CONFIG["INR"])
    val = amount_inr * cfg["rate"]
    symbol = cfg["symbol"]
    sign = "-" if val < 0 else ""
    abs_val = abs(val)
    if abs_val >= 1e7 and currency == "INR":
        return f"{sign}{symbol}{abs_val / 1e7:.2f} Cr"
    if abs_val >= 1e5 and currency == "INR":
        return f"{sign}{symbol}{abs_val / 1e5:.2f} L"
    if abs_val >= 1e6:
        return f"{sign}{symbol}{abs_val / 1e6:.2f}M"
    return f"{sign}{symbol}{abs_val:,.2f}"


def compute_kpis_from_records(records: List[Dict[str, Any]]) -> Dict[str, float]:
    """Compute core KPIs and split-period growth percentages from record dicts."""
    if not records:
        return {
            "total_revenue": 0.0,
            "total_profit": 0.0,
            "total_cost": 0.0,
            "total_orders": 0,
            "quantity_sold": 0,
            "avg_order_value": 0.0,
            "profit_margin": 0.0,
            "revenue_growth": 0.0,
            "profit_growth": 0.0,
            "orders_growth": 0.0,
        }

    sorted_rows = sorted(records, key=lambda r: str(r["Order_Date"]))
    total_revenue = sum(float(r["Sales"]) for r in sorted_rows)
    total_profit = sum(float(r["Profit"]) for r in sorted_rows)
    total_cost = sum(int(r["Quantity"]) * float(r["Cost_Price"]) for r in sorted_rows)
    total_orders = len(sorted_rows)
    quantity_sold = sum(int(r["Quantity"]) for r in sorted_rows)
    aov = safe_divide(total_revenue, total_orders)
    margin = safe_divide(total_profit, total_revenue) * 100.0

    # Chronological midpoint split for period-over-period growth
    mid = total_orders // 2
    first_half = sorted_rows[:mid]
    second_half = sorted_rows[mid:]
    prev_rev = sum(float(r["Sales"]) for r in first_half)
    curr_rev = sum(float(r["Sales"]) for r in second_half)
    prev_prof = sum(float(r["Profit"]) for r in first_half)
    curr_prof = sum(float(r["Profit"]) for r in second_half)

    rev_growth = safe_divide(curr_rev - prev_rev, abs(prev_rev)) * 100.0 if prev_rev else 0.0
    prof_growth = safe_divide(curr_prof - prev_prof, abs(prev_prof)) * 100.0 if prev_prof else 0.0
    ord_growth = safe_divide(len(second_half) - len(first_half), len(first_half)) * 100.0 if first_half else 0.0

    return {
        "total_revenue": round(total_revenue, 2),
        "total_profit": round(total_profit, 2),
        "total_cost": round(total_cost, 2),
        "total_orders": total_orders,
        "quantity_sold": quantity_sold,
        "avg_order_value": round(aov, 2),
        "profit_margin": round(margin, 2),
        "revenue_growth": round(rev_growth, 2),
        "profit_growth": round(prof_growth, 2),
        "orders_growth": round(ord_growth, 2),
    }


def aggregate_time_series(df: "pd.DataFrame", freq: str = "M") -> "pd.DataFrame":
    """Aggregate Sales, Profit, Orders, and Quantity by D/W/M/Q/Y."""
    if df.empty:
        return pd.DataFrame(columns=["Period", "Sales", "Profit", "Orders", "Quantity", "Growth_Pct"])
    temp = df.copy()
    temp["Order_Date_dt"] = pd.to_datetime(temp["Order_Date"])
    freq_map = {"Daily": "D", "Weekly": "W", "Monthly": "ME", "Quarterly": "QE", "Yearly": "YE"}
    rule = freq_map.get(freq, freq)
    grouped = (
        temp.set_index("Order_Date_dt")
        .resample(rule)
        .agg(Sales=("Sales", "sum"), Profit=("Profit", "sum"), Orders=("Order_ID", "count"), Quantity=("Quantity", "sum"))
        .reset_index()
    )
    grouped["Period"] = grouped["Order_Date_dt"].dt.strftime("%Y-%m-%d" if rule in ("D", "W") else "%Y-%m")
    grouped["Growth_Pct"] = grouped["Sales"].pct_change().replace([float("inf"), float("-inf")], 0).fillna(0) * 100
    return grouped


def product_performance(df: "pd.DataFrame") -> "pd.DataFrame":
    """Compute product-level revenue, profit, quantity, margin, and loss flag."""
    if df.empty:
        return pd.DataFrame()
    prod = (
        df.groupby(["Product_Name", "Category", "Sub_Category"], as_index=False)
        .agg(Sales=("Sales", "sum"), Profit=("Profit", "sum"), Quantity=("Quantity", "sum"), Orders=("Order_ID", "count"))
    )
    prod["Margin_Pct"] = prod.apply(lambda r: round(safe_divide(r["Profit"], r["Sales"]) * 100.0, 2), axis=1)
    prod["Is_Loss_Making"] = prod["Profit"] < 0
    return prod.sort_values("Sales", ascending=False)


def customer_segmentation(df: "pd.DataFrame") -> Dict[str, Any]:
    """Compute unique, new vs returning customers, top buyers, and spending tiers."""
    if df.empty:
        return {"unique_customers": 0, "new_customers": 0, "returning_customers": 0, "avg_spend": 0.0, "table": pd.DataFrame()}
    cust = (
        df.groupby(["Customer_ID", "Customer_Name"], as_index=False)
        .agg(
            Revenue=("Sales", "sum"),
            Profit=("Profit", "sum"),
            Orders=("Order_ID", "count"),
            Quantity=("Quantity", "sum"),
            Last_Order=("Order_Date", "max"),
        )
        .sort_values("Revenue", ascending=False)
    )
    cust["Customer_Type"] = cust["Orders"].apply(lambda o: "Returning" if o > 1 else "New")
    q75 = cust["Revenue"].quantile(0.75) if len(cust) > 1 else cust["Revenue"].max()
    q40 = cust["Revenue"].quantile(0.40) if len(cust) > 1 else 0
    cust["Segment"] = cust["Revenue"].apply(
        lambda v: "Champions" if v >= q75 else ("Loyal" if v >= q40 else "Developing")
    )
    return {
        "unique_customers": int(len(cust)),
        "new_customers": int((cust["Orders"] == 1).sum()),
        "returning_customers": int((cust["Orders"] > 1).sum()),
        "avg_spend": round(float(cust["Revenue"].mean()), 2),
        "table": cust,
    }


def regional_breakdown(df: "pd.DataFrame", level: str = "Region") -> "pd.DataFrame":
    """Aggregate sales and profitability by Region, State, or City."""
    if df.empty or level not in df.columns:
        return pd.DataFrame()
    reg = (
        df.groupby(level, as_index=False)
        .agg(Sales=("Sales", "sum"), Profit=("Profit", "sum"), Orders=("Order_ID", "count"), Quantity=("Quantity", "sum"))
        .sort_values("Sales", ascending=False)
    )
    reg["Margin_Pct"] = reg.apply(lambda r: round(safe_divide(r["Profit"], r["Sales"]) * 100.0, 2), axis=1)
    return reg
