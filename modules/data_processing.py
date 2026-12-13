"""Data ingestion, validation, column mapping, cleaning, and global filtering."""

from __future__ import annotations

import datetime
from typing import Any, Dict, List, Optional, Tuple

try:
    import pandas as pd
except ImportError:  # pragma: no cover - allows stdlib-only unit testing
    pd = None  # type: ignore

REQUIRED_SCHEMA: List[str] = [
    "Order_ID",
    "Order_Date",
    "Customer_ID",
    "Customer_Name",
    "Product_Name",
    "Category",
    "Sub_Category",
    "Quantity",
    "Unit_Price",
    "Cost_Price",
    "Discount",
    "Sales",
    "Profit",
    "City",
    "State",
    "Region",
    "Payment_Method",
]

COLUMN_ALIASES: Dict[str, List[str]] = {
    "Order_ID": ["order_id", "order id", "orderid", "invoice_id", "id"],
    "Order_Date": ["order_date", "order date", "date", "transaction_date"],
    "Customer_ID": ["customer_id", "customer id", "cust_id", "client_id"],
    "Customer_Name": ["customer_name", "customer name", "customer", "client"],
    "Product_Name": ["product_name", "product name", "product", "item"],
    "Category": ["category", "product_category", "dept"],
    "Sub_Category": ["sub_category", "sub category", "subcategory"],
    "Quantity": ["quantity", "qty", "units", "units_sold"],
    "Unit_Price": ["unit_price", "unit price", "price", "selling_price"],
    "Cost_Price": ["cost_price", "cost price", "cost", "unit_cost"],
    "Discount": ["discount", "discount_rate", "disc"],
    "Sales": ["sales", "revenue", "total_sales", "amount"],
    "Profit": ["profit", "net_profit", "margin_amount"],
    "City": ["city", "town"],
    "State": ["state", "province"],
    "Region": ["region", "zone", "territory"],
    "Payment_Method": ["payment_method", "payment method", "payment", "pay_mode"],
}


def suggest_column_mapping(source_columns: List[str]) -> Dict[str, Optional[str]]:
    """Auto-match uploaded column headers to SalesIQ's standard schema."""
    normalized = {c.strip().lower().replace("-", "_"): c for c in source_columns}
    mapping: Dict[str, Optional[str]] = {}
    for target in REQUIRED_SCHEMA:
        if target in source_columns:
            mapping[target] = target
            continue
        matched = None
        for alias in COLUMN_ALIASES.get(target, []):
            if alias in normalized:
                matched = normalized[alias]
                break
        mapping[target] = matched
    return mapping


def parse_iso_date(raw_value: Any) -> Optional[str]:
    """Parse common date formats into YYYY-MM-DD."""
    if raw_value is None:
        return None
    if isinstance(raw_value, (datetime.datetime, datetime.date)):
        return raw_value.strftime("%Y-%m-%d")
    text = str(raw_value).strip()
    if not text or text.lower() in {"nan", "nat", "none", "null"}:
        return None
    for fmt in ("%Y-%m-%d", "%d-%m-%Y", "%m/%d/%Y", "%d/%m/%Y", "%Y/%m/%d", "%Y-%m-%d %H:%M:%S"):
        try:
            return datetime.datetime.strptime(text[:19], fmt).strftime("%Y-%m-%d")
        except ValueError:
            continue
    return None


def safe_float(value: Any, default: float = 0.0) -> Tuple[float, bool]:
    """Convert raw numeric value safely; returns (number, was_missing_or_invalid)."""
    if value is None:
        return default, True
    text = str(value).strip().replace(",", "").replace("₹", "").replace("$", "").replace("%", "")
    if not text or text.lower() in {"nan", "none", "null", "na"}:
        return default, True
    try:
        num = float(text)
        if num != num:  # NaN check
            return default, True
        return num, False
    except ValueError:
        return default, True


def clean_records(
    raw_rows: List[Dict[str, Any]],
    column_mapping: Optional[Dict[str, Optional[str]]] = None,
) -> Tuple[List[Dict[str, Any]], Dict[str, Any]]:
    """Clean raw sales records, remove duplicates, impute missing values, and enforce financial consistency."""
    if not raw_rows:
        return [], {
            "raw_rows": 0,
            "cleaned_rows": 0,
            "duplicates_removed": 0,
            "invalid_rows_dropped": 0,
            "missing_values_filled": 0,
            "financial_recalculations": 0,
            "missing_by_column": {},
        }

    mapping = column_mapping or {col: col for col in REQUIRED_SCHEMA}
    seen_ids = set()
    cleaned: List[Dict[str, Any]] = []
    duplicates_removed = 0
    invalid_rows_dropped = 0
    missing_values_filled = 0
    financial_recalculations = 0
    missing_by_column: Dict[str, int] = {col: 0 for col in REQUIRED_SCHEMA}

    for idx, row in enumerate(raw_rows, start=1):
        def get_val(target: str) -> Any:
            src = mapping.get(target)
            return row.get(src) if src else None

        order_id_raw = get_val("Order_ID")
        order_id = str(order_id_raw).strip() if order_id_raw is not None and str(order_id_raw).strip() not in {"", "nan", "None"} else f"ORD-AUTO-{idx:05d}"
        if order_id.startswith("ORD-AUTO-"):
            missing_values_filled += 1
            missing_by_column["Order_ID"] += 1

        if order_id in seen_ids:
            duplicates_removed += 1
            continue

        order_date = parse_iso_date(get_val("Order_Date"))
        if not order_date:
            missing_by_column["Order_Date"] += 1
            invalid_rows_dropped += 1
            continue

        def clean_str(target: str, fallback: str) -> str:
            nonlocal missing_values_filled
            val = get_val(target)
            text = str(val).strip() if val is not None else ""
            if not text or text.lower() in {"nan", "none", "null", "na"}:
                missing_values_filled += 1
                missing_by_column[target] += 1
                return fallback
            return text

        customer_id = clean_str("Customer_ID", f"CUST-UNK-{idx}")
        customer_name = clean_str("Customer_Name", "Walk-in Customer")
        product_name = clean_str("Product_Name", "Unspecified Product")
        category = clean_str("Category", "General")
        sub_category = clean_str("Sub_Category", "Standard")
        city = clean_str("City", "Unknown City")
        state = clean_str("State", "Unknown State")
        region = clean_str("Region", "Other")
        payment_method = clean_str("Payment_Method", "UPI")

        qty_val, qty_miss = safe_float(get_val("Quantity"), 1.0)
        if qty_miss or qty_val <= 0:
            missing_values_filled += 1
            missing_by_column["Quantity"] += 1
            qty = 1
        else:
            qty = max(1, int(round(qty_val)))

        unit_price, up_miss = safe_float(get_val("Unit_Price"), 0.0)
        if up_miss or unit_price < 0:
            missing_by_column["Unit_Price"] += 1
            invalid_rows_dropped += 1
            continue

        cost_price, cp_miss = safe_float(get_val("Cost_Price"), round(unit_price * 0.70, 2))
        if cp_miss or cost_price < 0:
            missing_values_filled += 1
            missing_by_column["Cost_Price"] += 1
            cost_price = round(unit_price * 0.70, 2)

        discount, disc_miss = safe_float(get_val("Discount"), 0.0)
        if disc_miss:
            missing_values_filled += 1
            missing_by_column["Discount"] += 1
            discount = 0.0
        if discount > 1.0:
            discount = discount / 100.0
        discount = max(0.0, min(0.95, round(discount, 4)))

        raw_sales, s_miss = safe_float(get_val("Sales"), -1.0)
        raw_profit, p_miss = safe_float(get_val("Profit"), -1e12)

        expected_sales = round(qty * unit_price * (1.0 - discount), 2)
        expected_profit = round(expected_sales - qty * cost_price, 2)

        if s_miss or abs(raw_sales - expected_sales) > 0.05 or p_miss or abs(raw_profit - expected_profit) > 0.05:
            financial_recalculations += 1

        seen_ids.add(order_id)
        cleaned.append(
            {
                "Order_ID": order_id,
                "Order_Date": order_date,
                "Customer_ID": customer_id,
                "Customer_Name": customer_name,
                "Product_Name": product_name,
                "Category": category,
                "Sub_Category": sub_category,
                "Quantity": qty,
                "Unit_Price": round(unit_price, 2),
                "Cost_Price": round(cost_price, 2),
                "Discount": discount,
                "Sales": expected_sales,
                "Profit": expected_profit,
                "City": city,
                "State": state,
                "Region": region,
                "Payment_Method": payment_method,
            }
        )

    summary = {
        "raw_rows": len(raw_rows),
        "cleaned_rows": len(cleaned),
        "duplicates_removed": duplicates_removed,
        "invalid_rows_dropped": invalid_rows_dropped,
        "missing_values_filled": missing_values_filled,
        "financial_recalculations": financial_recalculations,
        "missing_by_column": {k: v for k, v in missing_by_column.items() if v > 0},
    }
    return cleaned, summary


def load_uploaded_file(uploaded_file: Any) -> "pd.DataFrame":
    """Read an uploaded CSV or Excel file into a pandas DataFrame."""
    if pd is None:
        raise RuntimeError("pandas is required to load uploaded files.")
    name = uploaded_file.name.lower()
    if name.endswith(".csv"):
        return pd.read_csv(uploaded_file)
    if name.endswith((".xlsx", ".xls")):
        return pd.read_excel(uploaded_file, engine="openpyxl")
    raise ValueError("Unsupported file format. Please upload a .csv or .xlsx file.")


def apply_global_filters(df: "pd.DataFrame", filters: Dict[str, Any]) -> "pd.DataFrame":
    """Apply all 9 global dashboard filters dynamically to a pandas DataFrame."""
    if df.empty:
        return df.copy()
    filtered = df.copy()
    filtered["Order_Date_dt"] = pd.to_datetime(filtered["Order_Date"], errors="coerce")

    start_date = filters.get("start_date")
    end_date = filters.get("end_date")
    if start_date:
        filtered = filtered[filtered["Order_Date_dt"] >= pd.to_datetime(start_date)]
    if end_date:
        filtered = filtered[filtered["Order_Date_dt"] <= pd.to_datetime(end_date)]

    if filters.get("year") and filters["year"] != "All":
        filtered = filtered[filtered["Order_Date_dt"].dt.year == int(filters["year"])]
    if filters.get("month") and filters["month"] != "All":
        filtered = filtered[filtered["Order_Date_dt"].dt.month == int(filters["month"])]

    for field in ("Product_Name", "Category", "Sub_Category", "Region", "State", "City", "Payment_Method"):
        selected = filters.get(field)
        if selected and selected != "All":
            if isinstance(selected, list):
                filtered = filtered[filtered[field].isin(selected)]
            else:
                filtered = filtered[filtered[field] == selected]

    return filtered
