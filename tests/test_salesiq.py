"""Unit tests for SalesIQ data cleaning, financial math, KPI calculations, and SQLite CRUD."""

from __future__ import annotations

import tempfile
import unittest
from pathlib import Path

from modules.analytics import compute_kpis_from_records, safe_divide
from modules.data_processing import clean_records, suggest_column_mapping
from modules.database import (
    delete_record,
    fetch_all_records,
    init_db,
    insert_record,
    update_record,
)


class TestSalesIQCore(unittest.TestCase):
    def test_safe_divide_handles_zero(self) -> None:
        self.assertEqual(safe_divide(100.0, 0.0), 0.0)
        self.assertAlmostEqual(safe_divide(100.0, 4.0), 25.0)

    def test_column_mapping_matches_aliases(self) -> None:
        mapping = suggest_column_mapping(["invoice_id", "date", "qty", "price", "cost", "revenue"])
        self.assertEqual(mapping["Order_ID"], "invoice_id")
        self.assertEqual(mapping["Order_Date"], "date")
        self.assertEqual(mapping["Quantity"], "qty")
        self.assertEqual(mapping["Unit_Price"], "price")

    def test_clean_records_dedup_missing_and_financial_consistency(self) -> None:
        raw = [
            {
                "Order_ID": "ORD-1",
                "Order_Date": "2026-01-15",
                "Customer_ID": "C1",
                "Customer_Name": "Ananya Iyer",
                "Product_Name": "Laptop",
                "Category": "Technology",
                "Sub_Category": "Laptops",
                "Quantity": "2",
                "Unit_Price": "50000",
                "Cost_Price": "35000",
                "Discount": "0.10",
                "Sales": "999999",  # Intentionally wrong to test recalculation
                "Profit": "0",
                "City": "Mumbai",
                "State": "Maharashtra",
                "Region": "West",
                "Payment_Method": "UPI",
            },
            # Duplicate Order_ID should be dropped
            {
                "Order_ID": "ORD-1",
                "Order_Date": "2026-01-15",
                "Quantity": "2",
                "Unit_Price": "50000",
            },
            # Missing date should be dropped as invalid
            {
                "Order_ID": "ORD-BAD",
                "Order_Date": "",
                "Quantity": "1",
                "Unit_Price": "1000",
            },
        ]
        cleaned, summary = clean_records(raw)
        self.assertEqual(len(cleaned), 1)
        self.assertEqual(summary["duplicates_removed"], 1)
        self.assertEqual(summary["invalid_rows_dropped"], 1)
        self.assertEqual(summary["financial_recalculations"], 1)
        # Expected Sales = 2 * 50000 * 0.90 = 90000; Profit = 90000 - 2 * 35000 = 20000
        self.assertAlmostEqual(cleaned[0]["Sales"], 90000.0)
        self.assertAlmostEqual(cleaned[0]["Profit"], 20000.0)

    def test_kpi_calculations_empty_and_populated(self) -> None:
        empty_kpis = compute_kpis_from_records([])
        self.assertEqual(empty_kpis["total_revenue"], 0.0)
        self.assertEqual(empty_kpis["profit_margin"], 0.0)

        rows = [
            {"Order_Date": "2025-01-01", "Sales": 1000.0, "Profit": 200.0, "Quantity": 2, "Cost_Price": 400.0},
            {"Order_Date": "2025-02-01", "Sales": 1500.0, "Profit": 300.0, "Quantity": 3, "Cost_Price": 400.0},
        ]
        kpis = compute_kpis_from_records(rows)
        self.assertAlmostEqual(kpis["total_revenue"], 2500.0)
        self.assertAlmostEqual(kpis["total_profit"], 500.0)
        self.assertAlmostEqual(kpis["profit_margin"], 20.0)
        self.assertAlmostEqual(kpis["revenue_growth"], 50.0)

    def test_sqlite_crud_roundtrip(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            db_path = Path(tmp) / "test.db"
            init_db(db_path=db_path, sample_csv=Path("nonexistent.csv"))
            rec = {
                "Order_ID": "ORD-TEST-001",
                "Order_Date": "2026-03-10",
                "Customer_ID": "CUST-901",
                "Customer_Name": "Vikram Nair",
                "Product_Name": "Monitor",
                "Category": "Technology",
                "Sub_Category": "Monitors",
                "Quantity": 2,
                "Unit_Price": 20000.0,
                "Cost_Price": 14000.0,
                "Discount": 0.05,
                "City": "Pune",
                "State": "Maharashtra",
                "Region": "West",
                "Payment_Method": "UPI",
            }
            insert_record(rec, db_path=db_path)
            fetched = fetch_all_records(db_path=db_path)
            self.assertEqual(len(fetched), 1)
            self.assertAlmostEqual(fetched[0]["Sales"], 38000.0)
            self.assertAlmostEqual(fetched[0]["Profit"], 10000.0)

            rec["Quantity"] = 3
            self.assertTrue(update_record("ORD-TEST-001", rec, db_path=db_path))
            updated = fetch_all_records(db_path=db_path)[0]
            self.assertAlmostEqual(updated["Sales"], 57000.0)

            self.assertTrue(delete_record("ORD-TEST-001", db_path=db_path))
            self.assertEqual(len(fetch_all_records(db_path=db_path)), 0)


if __name__ == "__main__":
    unittest.main()
