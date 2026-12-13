import {
  aggregateTimeSeries,
  computeCategoryMetrics,
  computeProductMetrics,
  computeRegionalMetrics,
  safeDivide,
} from './analytics';
import { formatCurrency } from './formatters';
import { CurrencyCode, InsightItem, SalesRecord } from './types';

export function generateDynamicInsights(
  records: SalesRecord[],
  currency: CurrencyCode = 'INR'
): InsightItem[] {
  if (!records.length) {
    return [
      {
        id: 'empty-scope',
        category: 'Data Coverage',
        severity: 'warning',
        title: 'No transactions match your active filter selection',
        metricLabel: '0 Records',
        detail: 'Business insights cannot be computed when the filtered dataset is empty.',
        recommendation: 'Reset one or more global filters to restore sales records and recompute insights.',
      },
    ];
  }

  const insights: InsightItem[] = [];

  // 1. Month-over-Month Momentum
  const monthly = aggregateTimeSeries(records, 'Monthly');
  if (monthly.length >= 2) {
    const latest = monthly[monthly.length - 1];
    const prior = monthly[monthly.length - 2];
    const momPct = safeDivide(latest.sales - prior.sales, Math.abs(prior.sales)) * 100;
    const isUp = momPct >= 0;
    insights.push({
      id: 'mom-trend',
      category: 'Revenue Momentum',
      severity: isUp ? 'positive' : 'alert',
      title: `${Math.abs(momPct).toFixed(1)}% month-over-month revenue ${isUp ? 'expansion' : 'contraction'} in ${latest.label}`,
      metricLabel: `${isUp ? '+' : ''}${momPct.toFixed(1)}% MoM`,
      detail: `Revenue moved from ${formatCurrency(prior.sales, currency, true)} (${prior.label}) to ${formatCurrency(latest.sales, currency, true)} (${latest.label}) across ${latest.orders} orders.`,
      recommendation: isUp
        ? 'Scale procurement on top-velocity SKUs and lock in supplier capacity ahead of the next billing cycle.'
        : 'Investigate order volume decline across underperforming categories and trigger targeted retention offers.',
    });
  }

  // 2. Flagship Product Contribution
  const products = computeProductMetrics(records);
  const totalSales = records.reduce((s, r) => s + r.Sales, 0);
  if (products.length > 0) {
    const top = products[0];
    const share = safeDivide(top.sales, totalSales) * 100;
    insights.push({
      id: 'top-product',
      category: 'Product Leadership',
      severity: 'positive',
      title: `${top.productName} drives ${share.toFixed(1)}% of total revenue`,
      metricLabel: formatCurrency(top.sales, currency, true),
      detail: `Delivered ${formatCurrency(top.profit, currency, true)} in net profit (${top.marginPct.toFixed(1)}% margin) across ${top.quantity.toLocaleString()} units sold.`,
      recommendation: 'Cross-sell high-margin accessories alongside this flagship item to elevate average order value.',
    });
  }

  // 3. Loss-Making Products & Margin Erosion
  const lossProducts = products.filter((p) => p.isLossMaking).sort((a, b) => a.profit - b.profit);
  if (lossProducts.length > 0) {
    const totalLoss = Math.abs(lossProducts.reduce((s, p) => s + p.profit, 0));
    const worst = lossProducts[0];
    insights.push({
      id: 'loss-makers',
      category: 'Profit Leakage',
      severity: 'alert',
      title: `${lossProducts.length} loss-making SKU${lossProducts.length > 1 ? 's' : ''} eroded ${formatCurrency(totalLoss, currency, true)} in profit`,
      metricLabel: `-${formatCurrency(totalLoss, currency, true)}`,
      detail: `Primary drag is ${worst.productName} (${formatCurrency(worst.profit, currency, true)} net loss at ${worst.avgDiscount.toFixed(1)}% average discount).`,
      recommendation: 'Enforce minimum margin guardrails on promotional discounts or renegotiate landed unit cost for loss-making SKUs.',
    });
  }

  // 4. Regional Revenue & Profitability Spread
  const regions = computeRegionalMetrics(records, 'Region');
  if (regions.length >= 2) {
    const leader = regions[0];
    const lowestMargin = [...regions].sort((a, b) => a.marginPct - b.marginPct)[0];
    insights.push({
      id: 'regional-spread',
      category: 'Regional Performance',
      severity: 'info',
      title: `${leader.name} leads sales (${leader.sharePct.toFixed(1)}% share); ${lowestMargin.name} has tightest margin`,
      metricLabel: `${leader.marginPct.toFixed(1)}% vs ${lowestMargin.marginPct.toFixed(1)}%`,
      detail: `${leader.name} generated ${formatCurrency(leader.sales, currency, true)} in revenue, while ${lowestMargin.name} recorded a ${lowestMargin.marginPct.toFixed(1)}% profit margin across ${lowestMargin.orders} orders.`,
      recommendation: `Audit freight, discount mix, and product assortment in ${lowestMargin.name} to align margins with ${leader.name}.`,
    });
  }

  // 5. Statistical Anomaly Detection (Z-Score >= 3.0)
  if (records.length >= 15) {
    const mean = totalSales / records.length;
    const variance = records.reduce((s, r) => s + (r.Sales - mean) ** 2, 0) / records.length;
    const std = Math.sqrt(variance);
    if (std > 0) {
      const outliers = records
        .map((r) => ({ r, z: (r.Sales - mean) / std }))
        .filter((x) => x.z >= 3.0)
        .sort((a, b) => b.r.Sales - a.r.Sales);
      if (outliers.length > 0) {
        const peak = outliers[0];
        insights.push({
          id: 'anomaly-spike',
          category: 'Anomaly Detection',
          severity: 'warning',
          title: `Detected ${outliers.length} unusual sales spike${outliers.length > 1 ? 's' : ''} (Z-score >= 3.0)`,
          metricLabel: `Z = ${peak.z.toFixed(1)}`,
          detail: `Highest outlier: ${peak.r.Order_ID} on ${peak.r.Order_Date} for ${formatCurrency(peak.r.Sales, currency, true)} (${peak.r.Product_Name}, Qty ${peak.r.Quantity} in ${peak.r.City}).`,
          recommendation: 'Tag enterprise bulk orders separately from retail runs so demand planning models avoid over-stocking.',
        });
      }
    }
  }

  // 6. Discount Elasticity vs Margin Impact
  const highDisc = records.filter((r) => r.Discount >= 0.15);
  const lowDisc = records.filter((r) => r.Discount < 0.15);
  if (highDisc.length > 0 && lowDisc.length > 0) {
    const highMargin =
      safeDivide(
        highDisc.reduce((s, r) => s + r.Profit, 0),
        highDisc.reduce((s, r) => s + r.Sales, 0)
      ) * 100;
    const lowMargin =
      safeDivide(
        lowDisc.reduce((s, r) => s + r.Profit, 0),
        lowDisc.reduce((s, r) => s + r.Sales, 0)
      ) * 100;
    const spread = lowMargin - highMargin;
    if (spread >= 4) {
      insights.push({
        id: 'discount-impact',
        category: 'Pricing & Margin',
        severity: 'warning',
        title: `Heavy discounts (>=15%) compress profit margin by ${spread.toFixed(1)} pts`,
        metricLabel: `${highMargin.toFixed(1)}% margin`,
        detail: `${highDisc.length} orders discounted at 15%+ averaged ${highMargin.toFixed(1)}% margin versus ${lowMargin.toFixed(1)}% on standard-priced orders.`,
        recommendation: 'Replace blanket 20–30% promotional codes with tiered cart thresholds to protect gross profit.',
      });
    }
  }

  // 7. Payment Channel Dominance
  const payments = computeCategoryMetrics(records, 'Payment_Method');
  if (payments.length > 0) {
    const topPay = payments[0];
    insights.push({
      id: 'payment-channel',
      category: 'Channel Mix',
      severity: 'info',
      title: `${topPay.name} accounts for ${topPay.sharePct.toFixed(1)}% of sales volume`,
      metricLabel: `${topPay.orders} Orders`,
      detail: `Customers processed ${formatCurrency(topPay.sales, currency, true)} via ${topPay.name}, generating ${topPay.marginPct.toFixed(1)}% average margin.`,
      recommendation: `Optimize checkout speed and instant settlement flows for ${topPay.name} to reduce cart abandonment.`,
    });
  }

  return insights;
}
