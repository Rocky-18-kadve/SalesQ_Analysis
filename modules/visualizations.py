"""Interactive Plotly and Matplotlib visualizations for SalesIQ."""

from __future__ import annotations

import io
from typing import Dict

import matplotlib.pyplot as plt
import pandas as pd
import plotly.express as px
import plotly.graph_objects as go

NAVY = "#0F2544"
TEAL = "#0D9488"
SLATE = "#64748B"
CRIMSON = "#DC2626"
AMBER = "#D97706"
PALETTE = [NAVY, TEAL, "#2563EB", "#475569", "#0EA5E9", "#14B8A6"]

INDIA_STATE_COORDS: Dict[str, tuple[float, float]] = {
    "Maharashtra": (19.7515, 75.7139),
    "Gujarat": (22.2587, 71.1924),
    "Rajasthan": (27.0238, 74.2179),
    "Karnataka": (15.3173, 75.7139),
    "Tamil Nadu": (11.1271, 78.6569),
    "Telangana": (18.1124, 79.0193),
    "Kerala": (10.8505, 76.2711),
    "Delhi NCR": (28.6139, 77.2090),
    "Uttar Pradesh": (26.8467, 80.9462),
    "Punjab": (31.1471, 75.3412),
    "West Bengal": (22.9868, 87.8550),
    "Odisha": (20.9517, 85.0985),
    "Assam": (26.2006, 92.9376),
}


def _plotly_template(theme: str) -> str:
    return "plotly_dark" if theme == "dark" else "plotly_white"


def chart_monthly_revenue_profit(ts_df: pd.DataFrame, theme: str = "light") -> go.Figure:
    """Dual series line/bar chart comparing Revenue and Profit over time."""
    fig = go.Figure()
    fig.add_trace(
        go.Bar(x=ts_df["Period"], y=ts_df["Sales"], name="Revenue", marker_color=NAVY if theme == "light" else "#38BDF8")
    )
    fig.add_trace(
        go.Scatter(
            x=ts_df["Period"],
            y=ts_df["Profit"],
            name="Profit",
            mode="lines+markers",
            line=dict(color=TEAL, width=3),
        )
    )
    fig.update_layout(
        template=_plotly_template(theme),
        margin=dict(l=20, r=20, t=35, b=20),
        legend=dict(orientation="h", yanchor="bottom", y=1.02, xanchor="right", x=1),
        hovermode="x unified",
    )
    return fig


def chart_category_distribution(df: pd.DataFrame, theme: str = "light") -> go.Figure:
    """Category revenue distribution donut chart."""
    cat = df.groupby("Category", as_index=False)["Sales"].sum().sort_values("Sales", ascending=False)
    fig = px.pie(
        cat,
        names="Category",
        values="Sales",
        hole=0.52,
        color_discrete_sequence=PALETTE,
        template=_plotly_template(theme),
    )
    fig.update_layout(margin=dict(l=16, r=16, t=30, b=16))
    return fig


def chart_top_products(prod_df: pd.DataFrame, top_n: int = 10, theme: str = "light") -> go.Figure:
    """Horizontal bar chart of top-selling products."""
    subset = prod_df.head(top_n).sort_values("Sales", ascending=True)
    fig = px.bar(
        subset,
        x="Sales",
        y="Product_Name",
        orientation="h",
        color="Profit",
        color_continuous_scale=[CRIMSON, "#94A3B8", TEAL],
        template=_plotly_template(theme),
    )
    fig.update_layout(margin=dict(l=16, r=16, t=24, b=16), yaxis_title="")
    return fig


def chart_regional_map(state_df: pd.DataFrame, theme: str = "light") -> go.Figure:
    """Interactive India geographic bubble map of state-wise revenue and profitability."""
    mapped = state_df.copy()
    mapped["lat"] = mapped["State"].map(lambda s: INDIA_STATE_COORDS.get(s, (22.5, 79.0))[0])
    mapped["lon"] = mapped["State"].map(lambda s: INDIA_STATE_COORDS.get(s, (22.5, 79.0))[1])
    fig = px.scatter_geo(
        mapped,
        lat="lat",
        lon="lon",
        size="Sales",
        color="Margin_Pct",
        hover_name="State",
        hover_data={"Sales": ":,.2f", "Profit": ":,.2f", "Orders": True, "lat": False, "lon": False},
        color_continuous_scale=[CRIMSON, AMBER, TEAL],
        scope="asia",
        template=_plotly_template(theme),
    )
    fig.update_geos(center=dict(lat=22.5, lon=80.0), projection_scale=4.2, showcountries=True)
    fig.update_layout(margin=dict(l=0, r=0, t=10, b=0))
    return fig


def chart_forecast(historical_df: pd.DataFrame, forecast_df: pd.DataFrame, theme: str = "light") -> go.Figure:
    """Historical smoothed sales, chronological test predictions, and future ML forecast."""
    fig = go.Figure()
    recent_hist = historical_df.tail(180)
    fig.add_trace(
        go.Scatter(
            x=recent_hist["Date"],
            y=recent_hist["Smoothed_Sales"],
            name="Historical (7D Avg)",
            line=dict(color=NAVY if theme == "light" else "#93C5FD", width=2.5),
        )
    )
    test_part = recent_hist.dropna(subset=["Test_Prediction"])
    if not test_part.empty:
        fig.add_trace(
            go.Scatter(
                x=test_part["Date"],
                y=test_part["Test_Prediction"],
                name="Test Set Validation",
                line=dict(color=AMBER, width=2, dash="dot"),
            )
        )
    fig.add_trace(
        go.Scatter(
            x=forecast_df["Date"],
            y=forecast_df["Predicted_Sales"],
            name="Predicted Sales",
            line=dict(color=TEAL, width=3),
        )
    )
    fig.add_trace(
        go.Scatter(
            x=pd.concat([forecast_df["Date"], forecast_df["Date"][::-1]]),
            y=pd.concat([forecast_df["Upper_Bound"], forecast_df["Lower_Bound"][::-1]]),
            fill="toself",
            fillcolor="rgba(13, 148, 136, 0.16)",
            line=dict(color="rgba(255,255,255,0)"),
            name="Confidence Interval",
        )
    )
    fig.update_layout(template=_plotly_template(theme), hovermode="x unified", margin=dict(l=20, r=20, t=30, b=20))
    return fig


def render_matplotlib_summary_png(ts_df: pd.DataFrame) -> bytes:
    """Render a clean Matplotlib chart as downloadable PNG bytes (used in Reports & PDF)."""
    fig, ax = plt.subplots(figsize=(8.5, 3.8), dpi=150)
    if not ts_df.empty:
        ax.plot(ts_df["Period"], ts_df["Sales"], color=NAVY, linewidth=2.2, label="Revenue")
        ax.plot(ts_df["Period"], ts_df["Profit"], color=TEAL, linewidth=2.0, label="Profit")
        ax.fill_between(ts_df["Period"], ts_df["Profit"], color=TEAL, alpha=0.10)
        step = max(1, len(ts_df) // 8)
        ax.set_xticks(range(0, len(ts_df), step))
        ax.set_xticklabels(ts_df["Period"].iloc[::step], rotation=30, ha="right", fontsize=8)
    ax.set_title("SalesIQ — Revenue & Profit Performance Trend", fontsize=11, fontweight="bold", color=NAVY)
    ax.grid(axis="y", linestyle="--", alpha=0.35)
    ax.legend(frameon=False)
    fig.tight_layout()
    buf = io.BytesIO()
    fig.savefig(buf, format="png", dpi=150)
    plt.close(fig)
    buf.seek(0)
    return buf.getvalue()
