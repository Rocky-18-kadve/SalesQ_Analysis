"""Executive PDF (ReportLab), Excel (OpenPyXL), CSV, and Summary reporting module."""

from __future__ import annotations

import datetime
import io
from typing import Any, Dict, List

import pandas as pd
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import cm
from reportlab.platypus import Image, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from modules.analytics import aggregate_time_series, format_currency
from modules.visualizations import render_matplotlib_summary_png


def export_csv_bytes(df: pd.DataFrame) -> bytes:
    """Serialize DataFrame to UTF-8 CSV bytes."""
    return df.to_csv(index=False).encode("utf-8")


def export_excel_bytes(df: pd.DataFrame, summary_df: pd.DataFrame) -> bytes:
    """Generate a formatted multi-sheet Excel workbook using OpenPyXL."""
    buf = io.BytesIO()
    with pd.ExcelWriter(buf, engine="openpyxl") as writer:
        df.to_excel(writer, sheet_name="Filtered_Sales_Data", index=False)
        summary_df.to_excel(writer, sheet_name="Period_Summary", index=False)
    buf.seek(0)
    return buf.getvalue()


def generate_pdf_report(
    df: pd.DataFrame,
    kpis: Dict[str, float],
    insights: List[Dict[str, str]],
    currency: str = "INR",
    period_label: str = "Monthly",
) -> bytes:
    """Build a polished executive PDF report using ReportLab."""
    buf = io.BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=A4, rightMargin=1.8 * cm, leftMargin=1.8 * cm, topMargin=1.8 * cm, bottomMargin=1.8 * cm)
    styles = getSampleStyleSheet()

    navy = colors.HexColor("#0F2544")
    teal = colors.HexColor("#0D9488")
    slate_bg = colors.HexColor("#F1F5F9")

    title_style = ParagraphStyle("SalesIQTitle", parent=styles["Title"], textColor=navy, fontSize=20, spaceAfter=6)
    h2_style = ParagraphStyle("SalesIQH2", parent=styles["Heading2"], textColor=navy, fontSize=13, spaceBefore=14, spaceAfter=6)
    body_style = ParagraphStyle("SalesIQBody", parent=styles["Normal"], fontSize=9.5, leading=13)

    story = [
        Paragraph("SalesIQ – Executive Sales Analytics Report", title_style),
        Paragraph(
            f"Generated: {datetime.datetime.now().strftime('%Y-%m-%d %H:%M')} | "
            f"Records Analyzed: {len(df):,} | Summary Cadence: {period_label} | Currency: {currency}",
            body_style,
        ),
        Spacer(1, 12),
        Paragraph("1. Executive KPI Summary", h2_style),
    ]

    kpi_table_data = [
        ["Metric", "Value", "Metric", "Value"],
        ["Total Revenue", format_currency(kpis["total_revenue"], currency), "Total Profit", format_currency(kpis["total_profit"], currency)],
        ["Total Orders", f"{int(kpis['total_orders']):,}", "Quantity Sold", f"{int(kpis['quantity_sold']):,}"],
        ["Average Order Value", format_currency(kpis["avg_order_value"], currency), "Profit Margin", f"{kpis['profit_margin']:.2f}%"],
    ]
    kpi_tbl = Table(kpi_table_data, colWidths=[4.2 * cm, 4.3 * cm, 4.2 * cm, 4.3 * cm])
    kpi_tbl.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), navy),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, slate_bg]),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
                ("PADDING", (0, 0), (-1, -1), 6),
            ]
        )
    )
    story.append(kpi_tbl)
    story.append(Spacer(1, 12))

    # Trend chart embedded from Matplotlib
    ts_df = aggregate_time_series(df, period_label)
    if not ts_df.empty:
        story.append(Paragraph(f"2. {period_label} Revenue & Profit Trend", h2_style))
        png_bytes = render_matplotlib_summary_png(ts_df)
        story.append(Image(io.BytesIO(png_bytes), width=16.8 * cm, height=7.4 * cm))
        story.append(Spacer(1, 8))

    # Category summary
    if not df.empty:
        story.append(Paragraph("3. Category Performance Summary", h2_style))
        cat_df = (
            df.groupby("Category", as_index=False)
            .agg(Sales=("Sales", "sum"), Profit=("Profit", "sum"), Orders=("Order_ID", "count"))
            .sort_values("Sales", ascending=False)
        )
        cat_rows = [["Category", "Revenue", "Profit", "Orders", "Margin %"]]
        for _, r in cat_df.iterrows():
            margin = (r["Profit"] / r["Sales"] * 100.0) if r["Sales"] else 0.0
            cat_rows.append(
                [
                    str(r["Category"]),
                    format_currency(float(r["Sales"]), currency),
                    format_currency(float(r["Profit"]), currency),
                    f"{int(r['Orders']):,}",
                    f"{margin:.1f}%",
                ]
            )
        cat_tbl = Table(cat_rows, colWidths=[4.8 * cm, 3.6 * cm, 3.6 * cm, 2.5 * cm, 2.5 * cm])
        cat_tbl.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), teal),
                    ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                    ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                    ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, slate_bg]),
                    ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
                    ("PADDING", (0, 0), (-1, -1), 5),
                ]
            )
        )
        story.append(cat_tbl)

    # Smart Insights section
    story.append(Paragraph("4. Automated Business Insights & Recommendations", h2_style))
    for item in insights[:6]:
        story.append(
            Paragraph(
                f"<b>[{item['category']}] {item['title']}</b><br/>{item['detail']}<br/><i>Action: {item['recommendation']}</i>",
                body_style,
            )
        )
        story.append(Spacer(1, 6))

    doc.build(story)
    buf.seek(0)
    return buf.getvalue()
