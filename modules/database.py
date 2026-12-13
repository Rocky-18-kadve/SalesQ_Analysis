"""SQLite persistence layer for SalesIQ – Sales Data Analysis Dashboard.

Manages table creation, seeding from sample_sales.csv, CRUD operations,
batch dataset imports, and persistent application settings.
"""

from __future__ import annotations

import csv
import sqlite3
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

DB_DIR = Path("data")
DEFAULT_DB_PATH = DB_DIR / "salesiq.db"
SAMPLE_CSV_PATH = Path("sample_sales.csv")

REQUIRED_COLUMNS: List[str] = [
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


def get_connection(db_path: Path = DEFAULT_DB_PATH) -> sqlite3.Connection:
    """Return a configured SQLite connection with row dictionary access."""
    db_path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(db_path))
    conn.row_factory = sqlite3.Row
    return conn


def init_db(db_path: Path = DEFAULT_DB_PATH, sample_csv: Path = SAMPLE_CSV_PATH) -> None:
    """Create tables if needed and seed from sample_sales.csv when empty."""
    with get_connection(db_path) as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS sales_records (
                Order_ID TEXT PRIMARY KEY,
                Order_Date TEXT NOT NULL,
                Customer_ID TEXT NOT NULL,
                Customer_Name TEXT NOT NULL,
                Product_Name TEXT NOT NULL,
                Category TEXT NOT NULL,
                Sub_Category TEXT NOT NULL,
                Quantity INTEGER NOT NULL,
                Unit_Price REAL NOT NULL,
                Cost_Price REAL NOT NULL,
                Discount REAL NOT NULL DEFAULT 0.0,
                Sales REAL NOT NULL,
                Profit REAL NOT NULL,
                City TEXT NOT NULL,
                State TEXT NOT NULL,
                Region TEXT NOT NULL,
                Payment_Method TEXT NOT NULL
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS app_settings (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL
            )
            """
        )
        conn.execute("CREATE INDEX IF NOT EXISTS idx_order_date ON sales_records(Order_Date)")
        conn.execute("CREATE INDEX IF NOT EXISTS idx_category ON sales_records(Category)")
        conn.execute("CREATE INDEX IF NOT EXISTS idx_region ON sales_records(Region)")

        default_settings = {
            "theme": "light",
            "currency": "INR",
            "monthly_target": "3500000",
        }
        for k, v in default_settings.items():
            conn.execute(
                "INSERT OR IGNORE INTO app_settings (key, value) VALUES (?, ?)",
                (k, v),
            )

        count = conn.execute("SELECT COUNT(*) FROM sales_records").fetchone()[0]
        if count == 0 and sample_csv.exists():
            seed_from_csv(conn, sample_csv)
        conn.commit()


def seed_from_csv(conn: sqlite3.Connection, csv_path: Path) -> int:
    """Bulk-insert rows from a CSV file into sales_records."""
    inserted = 0
    with csv_path.open("r", encoding="utf-8", newline="") as handle:
        reader = csv.DictReader(handle)
        rows = []
        for row in reader:
            qty = int(float(row["Quantity"]))
            unit_price = round(float(row["Unit_Price"]), 2)
            cost_price = round(float(row["Cost_Price"]), 2)
            discount = round(float(row["Discount"]), 4)
            sales = round(qty * unit_price * (1.0 - discount), 2)
            profit = round(sales - qty * cost_price, 2)
            rows.append(
                (
                    row["Order_ID"].strip(),
                    row["Order_Date"].strip(),
                    row["Customer_ID"].strip(),
                    row["Customer_Name"].strip(),
                    row["Product_Name"].strip(),
                    row["Category"].strip(),
                    row["Sub_Category"].strip(),
                    qty,
                    unit_price,
                    cost_price,
                    discount,
                    sales,
                    profit,
                    row["City"].strip(),
                    row["State"].strip(),
                    row["Region"].strip(),
                    row["Payment_Method"].strip(),
                )
            )
        conn.executemany(
            """
            INSERT OR REPLACE INTO sales_records (
                Order_ID, Order_Date, Customer_ID, Customer_Name, Product_Name,
                Category, Sub_Category, Quantity, Unit_Price, Cost_Price,
                Discount, Sales, Profit, City, State, Region, Payment_Method
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            rows,
        )
        inserted = len(rows)
    return inserted


def fetch_all_records(db_path: Path = DEFAULT_DB_PATH) -> List[Dict[str, Any]]:
    """Retrieve all sales records ordered by Order_Date descending."""
    with get_connection(db_path) as conn:
        rows = conn.execute(
            "SELECT * FROM sales_records ORDER BY Order_Date DESC, Order_ID DESC"
        ).fetchall()
        return [dict(r) for r in rows]


def insert_record(record: Dict[str, Any], db_path: Path = DEFAULT_DB_PATH) -> None:
    """Insert a single validated sales record into SQLite."""
    qty = int(record["Quantity"])
    unit_price = round(float(record["Unit_Price"]), 2)
    cost_price = round(float(record["Cost_Price"]), 2)
    discount = round(float(record.get("Discount", 0.0)), 4)
    sales = round(qty * unit_price * (1.0 - discount), 2)
    profit = round(sales - qty * cost_price, 2)

    with get_connection(db_path) as conn:
        conn.execute(
            """
            INSERT INTO sales_records (
                Order_ID, Order_Date, Customer_ID, Customer_Name, Product_Name,
                Category, Sub_Category, Quantity, Unit_Price, Cost_Price,
                Discount, Sales, Profit, City, State, Region, Payment_Method
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                str(record["Order_ID"]).strip(),
                str(record["Order_Date"]).strip(),
                str(record["Customer_ID"]).strip(),
                str(record["Customer_Name"]).strip(),
                str(record["Product_Name"]).strip(),
                str(record["Category"]).strip(),
                str(record["Sub_Category"]).strip(),
                qty,
                unit_price,
                cost_price,
                discount,
                sales,
                profit,
                str(record["City"]).strip(),
                str(record["State"]).strip(),
                str(record["Region"]).strip(),
                str(record["Payment_Method"]).strip(),
            ),
        )
        conn.commit()


def update_record(order_id: str, record: Dict[str, Any], db_path: Path = DEFAULT_DB_PATH) -> bool:
    """Update an existing sales record and recalculate Sales and Profit."""
    qty = int(record["Quantity"])
    unit_price = round(float(record["Unit_Price"]), 2)
    cost_price = round(float(record["Cost_Price"]), 2)
    discount = round(float(record.get("Discount", 0.0)), 4)
    sales = round(qty * unit_price * (1.0 - discount), 2)
    profit = round(sales - qty * cost_price, 2)

    with get_connection(db_path) as conn:
        cursor = conn.execute(
            """
            UPDATE sales_records SET
                Order_Date = ?, Customer_ID = ?, Customer_Name = ?, Product_Name = ?,
                Category = ?, Sub_Category = ?, Quantity = ?, Unit_Price = ?,
                Cost_Price = ?, Discount = ?, Sales = ?, Profit = ?,
                City = ?, State = ?, Region = ?, Payment_Method = ?
            WHERE Order_ID = ?
            """,
            (
                str(record["Order_Date"]).strip(),
                str(record["Customer_ID"]).strip(),
                str(record["Customer_Name"]).strip(),
                str(record["Product_Name"]).strip(),
                str(record["Category"]).strip(),
                str(record["Sub_Category"]).strip(),
                qty,
                unit_price,
                cost_price,
                discount,
                sales,
                profit,
                str(record["City"]).strip(),
                str(record["State"]).strip(),
                str(record["Region"]).strip(),
                str(record["Payment_Method"]).strip(),
                order_id,
            ),
        )
        conn.commit()
        return cursor.rowcount > 0


def delete_record(order_id: str, db_path: Path = DEFAULT_DB_PATH) -> bool:
    """Delete a record by Order_ID."""
    with get_connection(db_path) as conn:
        cursor = conn.execute("DELETE FROM sales_records WHERE Order_ID = ?", (order_id,))
        conn.commit()
        return cursor.rowcount > 0


def bulk_save_records(
    records: List[Dict[str, Any]],
    mode: str = "replace",
    db_path: Path = DEFAULT_DB_PATH,
) -> int:
    """Persist cleaned uploaded records in either 'replace' or 'append' mode."""
    with get_connection(db_path) as conn:
        if mode == "replace":
            conn.execute("DELETE FROM sales_records")
        rows: List[Tuple[Any, ...]] = []
        for r in records:
            rows.append(
                (
                    str(r["Order_ID"]),
                    str(r["Order_Date"]),
                    str(r["Customer_ID"]),
                    str(r["Customer_Name"]),
                    str(r["Product_Name"]),
                    str(r["Category"]),
                    str(r["Sub_Category"]),
                    int(r["Quantity"]),
                    float(r["Unit_Price"]),
                    float(r["Cost_Price"]),
                    float(r["Discount"]),
                    float(r["Sales"]),
                    float(r["Profit"]),
                    str(r["City"]),
                    str(r["State"]),
                    str(r["Region"]),
                    str(r["Payment_Method"]),
                )
            )
        conn.executemany(
            """
            INSERT OR REPLACE INTO sales_records (
                Order_ID, Order_Date, Customer_ID, Customer_Name, Product_Name,
                Category, Sub_Category, Quantity, Unit_Price, Cost_Price,
                Discount, Sales, Profit, City, State, Region, Payment_Method
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            rows,
        )
        conn.commit()
        return len(rows)


def reset_to_sample(db_path: Path = DEFAULT_DB_PATH, sample_csv: Path = SAMPLE_CSV_PATH) -> int:
    """Reset sales_records table back to sample_sales.csv."""
    with get_connection(db_path) as conn:
        conn.execute("DELETE FROM sales_records")
        inserted = seed_from_csv(conn, sample_csv) if sample_csv.exists() else 0
        conn.commit()
        return inserted


def get_settings(db_path: Path = DEFAULT_DB_PATH) -> Dict[str, str]:
    """Load persisted application settings."""
    with get_connection(db_path) as conn:
        rows = conn.execute("SELECT key, value FROM app_settings").fetchall()
        return {r["key"]: r["value"] for r in rows}


def update_settings(updates: Dict[str, Any], db_path: Path = DEFAULT_DB_PATH) -> None:
    """Update one or more key/value settings in SQLite."""
    with get_connection(db_path) as conn:
        for k, v in updates.items():
            conn.execute(
                "INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?)",
                (str(k), str(v)),
            )
        conn.commit()
