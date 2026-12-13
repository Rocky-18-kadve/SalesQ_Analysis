# SalesIQ – Sales Data Analysis Dashboard

An end-to-end Business Intelligence (BI) and Sales Analytics Platform developed for an MCA academic project. SalesIQ enables organizations to upload, clean, manage, analyze, and forecast sales datasets using SQLite persistence, Scikit-learn machine learning, interactive Plotly/Matplotlib visualizations, dynamic business insights, and ReportLab/OpenPyXL reporting.

## Project Folder Structure

```text
.
├── app.py                        # Main Streamlit application entry point
├── modules/
│   ├── __init__.py
│   ├── database.py               # SQLite schema, CRUD, seeding & settings persistence
│   ├── data_processing.py        # CSV/Excel upload, column mapping, cleaning & global filters
│   ├── analytics.py              # KPI, time-series, product, customer, regional & P&L engines
│   ├── forecasting.py            # Chronological Scikit-learn Ridge forecasting (MAE, RMSE, R²)
│   ├── insights.py               # Dynamic z-score anomaly & business insight generator
│   ├── visualizations.py         # Plotly & Matplotlib interactive and exportable charts
│   └── reporting.py              # ReportLab PDF, OpenPyXL Excel & CSV report generators
├── tests/
│   └── test_salesiq.py           # Python unit tests (cleaning, financial math, SQLite CRUD)
├── scripts/
│   └── generate_dataset.py       # Deterministic 1,200-record synthetic dataset generator
├── sample_sales.csv              # 1,200 internally consistent sales records (2024–2026)
├── requirements.txt              # Python dependencies
├── server.ts & src/              # Live browser preview (Express + SQLite + React)
└── README.md
```

## Local Setup & Execution (Python / Streamlit)

### 1. Prerequisites
- Python 3.10 or higher
- `pip` package manager

### 2. Create a Virtual Environment & Install Dependencies
```bash
python3 -m venv .venv
source .venv/bin/activate      # On Windows: .venv\Scripts\activate
pip install -r requirements.txt
```

### 3. Run the Streamlit Dashboard
```bash
streamlit run app.py
```
The application launches automatically at `http://localhost:8501` and initializes `data/salesiq.db` from `sample_sales.csv` (1,200 records).

### 4. Run Python Unit Tests
```bash
python3 -m unittest discover -s tests -v
```

## Dataset Financial Invariants

Every record in `sample_sales.csv` and every cleaned/created record enforces:
- `Sales = round(Quantity * Unit_Price * (1 - Discount), 2)`
- `Profit = round(Sales - (Quantity * Cost_Price), 2)`

## Core Functional Modules
1. **Dashboard Overview** — Dynamic KPI cards with growth indicators, revenue vs. profit trend, category mix, top products, and recent orders.
2. **Dataset Upload** — Drag-and-drop CSV/Excel upload, automatic column mapping, missing value detection, duplicate removal, and cleaning summary.
3. **Data Management** — Search, sort, filter, Add/Edit/Delete records persisted in SQLite, and download cleaned CSVs.
4. **Sales Analysis** — Daily, Weekly, Monthly, Quarterly, and Yearly breakdowns, growth percentages, previous period comparison, target vs. actual, and seasonality.
5. **Product Analysis** — Top 10 / Bottom 10 products, category & subcategory breakdown, and loss-making SKU identification.
6. **Customer Analysis** — Unique, new vs. returning customers, top buyers, average spending, purchase frequency, and RFM-style segmentation.
7. **Regional Analysis** — Region, State, and City metrics with an interactive geographical map of India.
8. **Profit & Loss Analysis** — Revenue, Cost, Profit, Margin %, monthly profitability trend, and loss-making products/regions.
9. **Sales Forecasting** — Chronological 80/20 train/test Ridge regression with cyclical calendar features predicting 30, 60, and 90 days ahead with MAE, RMSE, and R² evaluation.
10. **Smart Business Insights** — Programmatic MoM momentum, top performers, margin leakage, z-score anomaly detection, and actionable recommendations.
11. **Reports & Settings** — Executive PDF reports, Excel workbooks, CSV exports, PNG chart downloads, Light/Dark themes, INR/USD/EUR/GBP currency switching, and sales target configuration.
