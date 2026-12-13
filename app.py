"""SalesIQ – Sales Data Analysis Dashboard (Streamlit Entry Point).

Run locally:
    streamlit run app.py
"""

from __future__ import annotations

import datetime
from pathlib import Path
from typing import Any, Dict

import pandas as pd
import streamlit as st

from modules.analytics import (
    CURRENCY_CONFIG,
    aggregate_time_series,
    compute_kpis_from_records,
    customer_segmentation,
    format_currency,
    product_performance,
    regional_breakdown,
)
from modules.data_processing import (
    REQUIRED_SCHEMA,
    apply_global_filters,
    clean_records,
    load_uploaded_file,
    suggest_column_mapping,
)
from modules.database import (
    bulk_save_records,
    delete_record,
    fetch_all_records,
    get_settings,
    init_db,
    insert_record,
    reset_to_sample,
    update_record,
    update_settings,
)
from modules.forecasting import run_sales_forecast
from modules.insights import generate_smart_insights
from modules.reporting import export_csv_bytes, export_excel_bytes, generate_pdf_report
from modules.visualizations import (
    chart_category_distribution,
    chart_forecast,
    chart_monthly_revenue_profit,
    chart_regional_map,
    chart_top_products,
    render_matplotlib_summary_png,
)

st.set_page_config(
    page_title="SalesIQ – Sales Data Analysis Dashboard",
    page_icon="📊",
    layout="wide",
    initial_sidebar_state="expanded",
)


def inject_theme_css(theme: str) -> None:
    """Apply clean White / Navy / Teal SaaS styling for Light or Dark mode."""
    if theme == "dark":
        bg, surface, text, muted, border = "#0B1324", "#111C33", "#F1F5F9", "#94A3B8", "#1E2D4A"
    else:
        bg, surface, text, muted, border = "#F8FAFC", "#FFFFFF", "#0F172A", "#64748B", "#E2E8F0"

    st.markdown(
        f"""
        <style>
        @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@500;600;700&display=swap');
        html, body, [class*="css"] {{
            font-family: 'Plus Jakarta Sans', sans-serif;
        }}
        .stApp {{
            background-color: {bg};
            color: {text};
        }}
        div[data-testid="metric-container"] {{
            background-color: {surface};
            border: 1px solid {border};
            border-radius: 12px;
            padding: 16px;
        }}
        .salesiq-banner {{
            background: {surface};
            border: 1px solid {border};
            border-radius: 12px;
            padding: 18px 22px;
            margin-bottom: 16px;
        }}
        .salesiq-muted {{ color: {muted}; font-size: 0.9rem; }}
        </style>
        """,
        unsafe_allow_html=True,
    )


def render_sidebar_filters(df: pd.DataFrame) -> Dict[str, Any]:
    """Render collapsible sidebar navigation and global filters."""
    st.sidebar.markdown("## SalesIQ Analytics")
    page = st.sidebar.radio(
        "Navigation",
        [
            "Dashboard Overview",
            "Dataset Upload",
            "Data Management",
            "Sales Analysis",
            "Product Analysis",
            "Customer Analysis",
            "Regional Analysis",
            "Profit & Loss Analysis",
            "Sales Forecasting",
            "Smart Business Insights",
            "Reports",
            "Settings",
        ],
    )

    st.sidebar.markdown("---")
    st.sidebar.markdown("### Global Filters")
    filters: Dict[str, Any] = {"page": page}

    if df.empty:
        return filters

    dates = pd.to_datetime(df["Order_Date"], errors="coerce").dropna()
    min_d = dates.min().date() if not dates.empty else datetime.date(2024, 1, 1)
    max_d = dates.max().date() if not dates.empty else datetime.date.today()

    date_range = st.sidebar.date_input("Date Range", value=(min_d, max_d), min_value=min_d, max_value=max_d)
    if isinstance(date_range, tuple) and len(date_range) == 2:
        filters["start_date"], filters["end_date"] = date_range[0], date_range[1]

    years = ["All"] + sorted(dates.dt.year.unique().tolist())
    filters["year"] = st.sidebar.selectbox("Year", years)
    filters["month"] = st.sidebar.selectbox("Month", ["All"] + list(range(1, 13)))

    for label, col in [
        ("Category", "Category"),
        ("Subcategory", "Sub_Category"),
        ("Product", "Product_Name"),
        ("Region", "Region"),
        ("State", "State"),
        ("City", "City"),
        ("Payment Method", "Payment_Method"),
    ]:
        options = ["All"] + sorted(df[col].dropna().unique().tolist())
        filters[col] = st.sidebar.selectbox(label, options)

    return filters


def main() -> None:
    init_db()
    settings = get_settings()
    theme = settings.get("theme", "light")
    currency = settings.get("currency", "INR")
    monthly_target = float(settings.get("monthly_target", "3500000"))

    inject_theme_css(theme)

    raw_records = fetch_all_records()
    df_all = pd.DataFrame(raw_records) if raw_records else pd.DataFrame(columns=REQUIRED_SCHEMA)
    filters = render_sidebar_filters(df_all)
    page = filters["page"]
    df = apply_global_filters(df_all, filters) if not df_all.empty else df_all

    kpis = compute_kpis_from_records(df.to_dict("records")) if not df.empty else compute_kpis_from_records([])

    if page == "Dashboard Overview":
        st.title("Dashboard Overview")
        st.caption(f"Analyzing {len(df):,} filtered orders out of {len(df_all):,} stored records · Currency: {currency}")
        c1, c2, c3, c4, c5, c6 = st.columns(6)
        c1.metric("Total Revenue", format_currency(kpis["total_revenue"], currency), f"{kpis['revenue_growth']:+.1f}%")
        c2.metric("Total Profit", format_currency(kpis["total_profit"], currency), f"{kpis['profit_growth']:+.1f}%")
        c3.metric("Total Orders", f"{kpis['total_orders']:,}", f"{kpis['orders_growth']:+.1f}%")
        c4.metric("Quantity Sold", f"{kpis['quantity_sold']:,}")
        c5.metric("Avg Order Value", format_currency(kpis["avg_order_value"], currency))
        c6.metric("Profit Margin", f"{kpis['profit_margin']:.1f}%")

        if df.empty:
            st.warning("No matching records found for the current filter selection.")
            return

        ts = aggregate_time_series(df, "Monthly")
        col_a, col_b = st.columns([2, 1])
        with col_a:
            st.subheader("Monthly Revenue vs. Profit Trend")
            st.plotly_chart(chart_monthly_revenue_profit(ts, theme), use_container_width=True)
        with col_b:
            st.subheader("Category Distribution")
            st.plotly_chart(chart_category_distribution(df, theme), use_container_width=True)

        col_c, col_d = st.columns([1.1, 1.3])
        with col_c:
            st.subheader("Top-Selling Products")
            st.plotly_chart(chart_top_products(product_performance(df), 8, theme), use_container_width=True)
        with col_d:
            st.subheader("Recent Sales Transactions")
            st.dataframe(
                df[["Order_ID", "Order_Date", "Customer_Name", "Product_Name", "Sales", "Profit", "Region"]].head(12),
                use_container_width=True,
                hide_index=True,
            )

    elif page == "Dataset Upload":
        st.title("Dataset Upload & Cleaning")
        sample_path = Path("sample_sales.csv")
        if sample_path.exists():
            st.download_button(
                "Download Sample Dataset (sample_sales.csv)",
                data=sample_path.read_bytes(),
                file_name="sample_sales.csv",
                mime="text/csv",
            )
        uploaded = st.file_uploader("Drag and drop CSV or Excel file", type=["csv", "xlsx", "xls"])
        if uploaded is not None:
            try:
                raw_df = load_uploaded_file(uploaded)
                st.subheader("Raw Dataset Preview")
                st.dataframe(raw_df.head(10), use_container_width=True)

                suggested = suggest_column_mapping(list(raw_df.columns))
                st.subheader("Column Mapping")
                mapping: Dict[str, Any] = {}
                cols = st.columns(3)
                source_opts = ["(Missing)"] + list(raw_df.columns)
                for idx, target in enumerate(REQUIRED_SCHEMA):
                    default_src = suggested.get(target) or "(Missing)"
                    sel = cols[idx % 3].selectbox(target, source_opts, index=source_opts.index(default_src), key=f"map_{target}")
                    mapping[target] = None if sel == "(Missing)" else sel

                cleaned_rows, summary = clean_records(raw_df.to_dict("records"), mapping)
                st.subheader("Preprocessing & Cleaning Summary")
                m1, m2, m3, m4 = st.columns(4)
                m1.metric("Raw Rows", summary["raw_rows"])
                m2.metric("Cleaned Rows", summary["cleaned_rows"])
                m3.metric("Duplicates Removed", summary["duplicates_removed"])
                m4.metric("Missing Values Filled", summary["missing_values_filled"])

                import_mode = st.radio("Import Mode", ["replace", "append"], horizontal=True)
                if st.button("Save Cleaned Dataset to SQLite", type="primary"):
                    saved = bulk_save_records(cleaned_rows, mode=import_mode)
                    st.success(f"Saved {saved:,} cleaned records to SQLite.")
                    st.rerun()
            except Exception as exc:
                st.error(f"Could not process file: {exc}")

    elif page == "Data Management":
        st.title("Data Management (SQLite CRUD)")
        search = st.text_input("Search by Order ID, Customer, Product, or City")
        view_df = df.copy()
        if search:
            mask = view_df.astype(str).apply(lambda col: col.str.contains(search, case=False, na=False)).any(axis=1)
            view_df = view_df[mask]

        st.download_button("Download Cleaned Dataset (CSV)", data=export_csv_bytes(view_df), file_name="salesiq_cleaned.csv", mime="text/csv")
        st.dataframe(view_df, use_container_width=True, hide_index=True)

        tab_add, tab_edit, tab_del = st.tabs(["Add Record", "Edit Record", "Delete Record"])
        with tab_add:
            with st.form("add_record_form"):
                c1, c2, c3 = st.columns(3)
                oid = c1.text_input("Order ID", value=f"ORD-{datetime.date.today().year}-{len(df_all) + 1:05d}")
                odate = c2.date_input("Order Date", value=datetime.date.today())
                cid = c3.text_input("Customer ID", value="CUST-2001")
                cname = c1.text_input("Customer Name", value="Aarav Sharma")
                pname = c2.text_input("Product Name", value="AeroBook Pro 14 Laptop")
                cat = c3.selectbox("Category", ["Technology", "Furniture", "Office Supplies", "Home & Appliances"])
                subcat = c1.text_input("Sub Category", value="Laptops")
                qty = c2.number_input("Quantity", min_value=1, value=1)
                uprice = c3.number_input("Unit Price (INR)", min_value=1.0, value=68500.0)
                cprice = c1.number_input("Cost Price (INR)", min_value=0.0, value=51200.0)
                disc = c2.slider("Discount", 0.0, 0.8, 0.05, 0.01)
                region = c3.selectbox("Region", ["West", "South", "North", "East"])
                state = c1.text_input("State", value="Maharashtra")
                city = c2.text_input("City", value="Mumbai")
                pay = c3.selectbox("Payment Method", ["UPI", "Credit Card", "Debit Card", "Net Banking", "Cash on Delivery"])
                if st.form_submit_button("Add Sales Record", type="primary"):
                    insert_record(
                        {
                            "Order_ID": oid, "Order_Date": odate.isoformat(), "Customer_ID": cid,
                            "Customer_Name": cname, "Product_Name": pname, "Category": cat,
                            "Sub_Category": subcat, "Quantity": qty, "Unit_Price": uprice,
                            "Cost_Price": cprice, "Discount": disc, "City": city, "State": state,
                            "Region": region, "Payment_Method": pay,
                        }
                    )
                    st.success(f"Added order {oid}.")
                    st.rerun()
        with tab_edit:
            if not df_all.empty:
                target_id = st.selectbox("Select Order ID to Edit", df_all["Order_ID"].tolist())
                existing = df_all[df_all["Order_ID"] == target_id].iloc[0].to_dict()
                with st.form("edit_record_form"):
                    new_qty = st.number_input("Quantity", min_value=1, value=int(existing["Quantity"]))
                    new_price = st.number_input("Unit Price", min_value=1.0, value=float(existing["Unit_Price"]))
                    new_disc = st.slider("Discount", 0.0, 0.8, float(existing["Discount"]), 0.01)
                    if st.form_submit_button("Update Record"):
                        existing.update({"Quantity": new_qty, "Unit_Price": new_price, "Discount": new_disc})
                        update_record(target_id, existing)
                        st.success(f"Updated {target_id}.")
                        st.rerun()
        with tab_del:
            if not df_all.empty:
                del_id = st.selectbox("Select Order ID to Delete", df_all["Order_ID"].tolist(), key="del_select")
                if st.button("Delete Selected Record", type="primary"):
                    delete_record(del_id)
                    st.success(f"Deleted {del_id}.")
                    st.rerun()

    elif page == "Sales Analysis":
        st.title("Sales Analysis")
        granularity = st.radio("Granularity", ["Daily", "Weekly", "Monthly", "Quarterly", "Yearly"], index=2, horizontal=True)
        ts = aggregate_time_series(df, granularity)
        if ts.empty:
            st.info("No data available for selected filters.")
            return
        st.plotly_chart(chart_monthly_revenue_profit(ts, theme), use_container_width=True)
        if granularity == "Monthly":
            ts["Target"] = monthly_target
            ts["Target_Attainment_%"] = (ts["Sales"] / monthly_target * 100.0).round(1)
        st.dataframe(ts, use_container_width=True, hide_index=True)

    elif page == "Product Analysis":
        st.title("Product Analysis")
        prod = product_performance(df)
        if prod.empty:
            st.info("No product records match current filters.")
            return
        c1, c2 = st.columns(2)
        with c1:
            st.subheader("Top 10 Products by Revenue")
            st.plotly_chart(chart_top_products(prod, 10, theme), use_container_width=True)
        with c2:
            st.subheader("Bottom 10 Products by Revenue")
            st.dataframe(prod.tail(10)[["Product_Name", "Category", "Sales", "Profit", "Margin_Pct"]], use_container_width=True, hide_index=True)
        st.subheader("Loss-Making Products")
        losses = prod[prod["Is_Loss_Making"]]
        if losses.empty:
            st.success("No loss-making products detected in the filtered view.")
        else:
            st.dataframe(losses, use_container_width=True, hide_index=True)

    elif page == "Customer Analysis":
        st.title("Customer Analysis")
        cust = customer_segmentation(df)
        c1, c2, c3, c4 = st.columns(4)
        c1.metric("Unique Customers", f"{cust['unique_customers']:,}")
        c2.metric("New Customers (1 Order)", f"{cust['new_customers']:,}")
        c3.metric("Returning Customers (2+)", f"{cust['returning_customers']:,}")
        c4.metric("Average Customer Spend", format_currency(cust["avg_spend"], currency))
        st.subheader("Top Customers & Segmentation")
        st.dataframe(cust["table"].head(25), use_container_width=True, hide_index=True)

    elif page == "Regional Analysis":
        st.title("Regional Analysis")
        level = st.radio("Geographic Level", ["Region", "State", "City"], horizontal=True)
        reg_df = regional_breakdown(df, level)
        state_df = regional_breakdown(df, "State")
        if not state_df.empty:
            st.plotly_chart(chart_regional_map(state_df, theme), use_container_width=True)
        st.dataframe(reg_df, use_container_width=True, hide_index=True)

    elif page == "Profit & Loss Analysis":
        st.title("Profit & Loss Analysis")
        c1, c2, c3, c4 = st.columns(4)
        c1.metric("Revenue", format_currency(kpis["total_revenue"], currency))
        c2.metric("Total Cost", format_currency(kpis["total_cost"], currency))
        c3.metric("Net Profit", format_currency(kpis["total_profit"], currency))
        c4.metric("Profit Margin", f"{kpis['profit_margin']:.2f}%")
        ts = aggregate_time_series(df, "Monthly")
        st.plotly_chart(chart_monthly_revenue_profit(ts, theme), use_container_width=True)
        cat_pnl = df.groupby("Category", as_index=False).agg(Sales=("Sales", "sum"), Profit=("Profit", "sum"))
        st.dataframe(cat_pnl, use_container_width=True, hide_index=True)

    elif page == "Sales Forecasting":
        st.title("Sales Forecasting (Scikit-learn ML)")
        horizon = st.radio("Forecast Horizon (Days)", [30, 60, 90], horizontal=True)
        result = run_sales_forecast(df, horizon_days=horizon)
        if result["status"] != "ok":
            st.warning(result["message"])
            return
        m1, m2, m3, m4 = st.columns(4)
        m1.metric(f"Projected {horizon}D Revenue", format_currency(result["projected_total"], currency))
        m2.metric("MAE", format_currency(result["mae"], currency))
        m3.metric("RMSE", format_currency(result["rmse"], currency))
        m4.metric("R² Score", f"{result['r2']:.4f}")
        st.plotly_chart(chart_forecast(result["historical_df"], result["forecast_df"], theme), use_container_width=True)
        st.dataframe(result["forecast_df"], use_container_width=True, hide_index=True)

    elif page == "Smart Business Insights":
        st.title("Smart Business Insights")
        insights = generate_smart_insights(df, currency)
        for item in insights:
            with st.container(border=True):
                st.markdown(f"**{item['category']} · {item['title']}**")
                st.write(item["detail"])
                st.caption(f"Recommendation: {item['recommendation']}")

    elif page == "Reports":
        st.title("Analytical Reports & Exports")
        cadence = st.selectbox("Summary Period", ["Monthly", "Quarterly", "Yearly"])
        summary_df = aggregate_time_series(df, cadence)
        insights = generate_smart_insights(df, currency)

        c1, c2, c3, c4 = st.columns(4)
        c1.download_button("Export Filtered CSV", data=export_csv_bytes(df), file_name="salesiq_filtered.csv", mime="text/csv")
        c2.download_button(
            "Export Excel (.xlsx)",
            data=export_excel_bytes(df, summary_df),
            file_name="salesiq_report.xlsx",
            mime="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        )
        c3.download_button(
            "Download Executive PDF",
            data=generate_pdf_report(df, kpis, insights, currency, cadence),
            file_name="salesiq_executive_report.pdf",
            mime="application/pdf",
        )
        c4.download_button(
            "Download Trend Chart (PNG)",
            data=render_matplotlib_summary_png(summary_df),
            file_name="salesiq_trend_chart.png",
            mime="image/png",
        )
        st.subheader(f"{cadence} Sales Summary")
        st.dataframe(summary_df, use_container_width=True, hide_index=True)

    elif page == "Settings":
        st.title("Settings")
        new_theme = st.radio("Theme", ["light", "dark"], index=0 if theme == "light" else 1, horizontal=True)
        new_currency = st.selectbox("Currency", list(CURRENCY_CONFIG.keys()), index=list(CURRENCY_CONFIG.keys()).index(currency))
        new_target = st.number_input("Monthly Sales Target (INR)", min_value=100000.0, value=monthly_target, step=100000.0)
        if st.button("Save Settings", type="primary"):
            update_settings({"theme": new_theme, "currency": new_currency, "monthly_target": str(new_target)})
            st.success("Settings saved to SQLite.")
            st.rerun()
        st.markdown("---")
        if st.button("Reset Dataset to Sample (1,200 Records)"):
            count = reset_to_sample()
            st.success(f"Restored {count:,} sample sales records.")
            st.rerun()


if __name__ == "__main__":
    main()
