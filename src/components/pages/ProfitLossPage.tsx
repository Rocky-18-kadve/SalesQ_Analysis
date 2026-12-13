import React, { useMemo } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  BarChart,
  Cell,
} from 'recharts';
import { CurrencyCode, KpiSummary, SalesRecord } from '../../lib/types';
import {
  aggregateTimeSeries,
  computeCategoryMetrics,
  computeProductMetrics,
  computeRegionalMetrics,
} from '../../lib/analytics';
import { formatCurrency, formatPercent } from '../../lib/formatters';
import { KpiCard } from '../KpiCard';
import { ChartCard } from '../ChartCard';
import { EmptyState } from '../EmptyState';

interface ProfitLossPageProps {
  records: SalesRecord[];
  kpis: KpiSummary;
  currency: CurrencyCode;
  isDark: boolean;
  onResetFilters: () => void;
}

export function ProfitLossPage({
  records,
  kpis,
  currency,
  isDark,
  onResetFilters,
}: ProfitLossPageProps) {
  const monthly = useMemo(() => aggregateTimeSeries(records, 'Monthly'), [records]);
  const categories = useMemo(() => computeCategoryMetrics(records, 'Category'), [records]);
  const lossProducts = useMemo(
    () => computeProductMetrics(records).filter((p) => p.isLossMaking),
    [records]
  );
  const regionalMargin = useMemo(
    () => [...computeRegionalMetrics(records, 'State')].sort((a, b) => a.marginPct - b.marginPct),
    [records]
  );

  if (!records.length) {
    return <EmptyState onAction={onResetFilters} />;
  }

  const gridStroke = isDark ? '#1E2D4A' : '#E2E8F0';
  const axisColor = isDark ? '#94A3B8' : '#64748B';
  const tooltipStyle = {
    backgroundColor: isDark ? '#0F1A2E' : '#FFFFFF',
    borderColor: isDark ? '#1E2D4A' : '#CBD5E1',
    borderRadius: '8px',
    fontSize: '12px',
    color: isDark ? '#F1F5F9' : '#0F172A',
  };

  return (
    <div className="space-y-6">
      {/* P&L Summary KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Gross Realized Revenue"
          value={formatCurrency(kpis.totalRevenue, currency, true)}
          delta={kpis.revenueGrowth}
        />
        <KpiCard
          label="Cost of Goods Sold (COGS)"
          value={formatCurrency(kpis.totalCost, currency, true)}
          subtitle={`${formatPercent((kpis.totalCost / Math.max(1, kpis.totalRevenue)) * 100)} cost ratio`}
        />
        <KpiCard
          label="Net Operating Profit"
          value={formatCurrency(kpis.totalProfit, currency, true)}
          delta={kpis.profitGrowth}
        />
        <KpiCard
          label="Net Profit Margin"
          value={formatPercent(kpis.profitMargin)}
          delta={kpis.marginDelta}
          deltaSuffix=" pts vs prior half"
        />
      </div>

      {/* Monthly Profitability Trends */}
      <ChartCard
        title="Monthly Revenue, Cost & Profit Margin Trend"
        subtitle="Track COGS pressure alongside net profit and margin percentage"
        exportFilename="salesiq_monthly_profitability.png"
        isDark={isDark}
      >
        <div className="h-[310px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={monthly} margin={{ top: 8, right: 16, left: 4, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
              <XAxis dataKey="label" tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis
                yAxisId="left"
                tick={{ fill: axisColor, fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => formatCurrency(v, currency, true)}
                width={74}
              />
              <YAxis
                yAxisId="right"
                orientation="right"
                tick={{ fill: axisColor, fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => `${v}%`}
                width={44}
              />
              <Tooltip
                contentStyle={tooltipStyle}
                formatter={(val, name) =>
                  name === 'Margin %'
                    ? [`${Number(val ?? 0).toFixed(1)}%`, String(name)]
                    : [formatCurrency(Number(val ?? 0), currency), String(name ?? '')]
                }
              />
              <Bar yAxisId="left" dataKey="cost" name="COGS" fill="#94A3B8" radius={[3, 3, 0, 0]} maxBarSize={18} />
              <Bar yAxisId="left" dataKey="profit" name="Net Profit" fill="#0D9488" radius={[3, 3, 0, 0]} maxBarSize={18} />
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="marginPct"
                name="Margin %"
                stroke={isDark ? '#F59E0B' : '#0F2544'}
                strokeWidth={2.2}
                dot={{ r: 2.5 }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </ChartCard>

      {/* Category Profit Comparison + Loss-Making Audit */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <ChartCard
          title="Category-Wise Profit Comparison"
          subtitle="Net profit and margin efficiency across product lines"
          exportFilename="salesiq_category_profit.png"
          isDark={isDark}
        >
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categories} margin={{ top: 8, right: 12, left: 4, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis dataKey="name" tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis
                  tick={{ fill: axisColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => formatCurrency(v, currency, true)}
                  width={74}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(val, name) => [formatCurrency(Number(val ?? 0), currency), String(name ?? '')]}
                />
                <Bar dataKey="profit" name="Net Profit" radius={[4, 4, 0, 0]} maxBarSize={48}>
                  {categories.map((c) => (
                    <Cell key={c.name} fill={c.profit < 0 ? '#DC2626' : '#0D9488'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111C33]">
          <h3 className="font-display text-sm sm:text-base font-semibold text-[#0F2544] dark:text-white">
            Loss-Making Products & Lowest-Margin Territories
          </h3>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Immediate areas of negative profitability or margin compression
          </p>

          <div className="mt-4 space-y-4">
            <div>
              <p className="text-xs font-semibold text-rose-700 dark:text-rose-400 mb-2">
                Loss-Making SKUs ({lossProducts.length})
              </p>
              {lossProducts.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">No negative-profit products in view.</p>
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                  {lossProducts.slice(0, 5).map((p) => (
                    <li key={p.productName} className="flex items-center justify-between py-2 gap-2">
                      <span className="truncate text-slate-800 dark:text-slate-200">{p.productName}</span>
                      <span className="font-mono-tabular font-semibold text-rose-700 dark:text-rose-400 shrink-0">
                        {formatCurrency(p.profit, currency)} ({formatPercent(p.marginPct)})
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
              <p className="text-xs font-semibold text-[#0F2544] dark:text-slate-200 mb-2">
                Lowest-Margin States
              </p>
              <ul className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {regionalMargin.slice(0, 4).map((st) => (
                  <li key={st.name} className="flex items-center justify-between py-2 gap-2">
                    <span className="text-slate-700 dark:text-slate-300">
                      {st.name} · {st.parent}
                    </span>
                    <span
                      className={`font-mono-tabular font-medium shrink-0 ${
                        st.profit < 0
                          ? 'text-rose-700 dark:text-rose-400'
                          : 'text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {formatPercent(st.marginPct)} · {formatCurrency(st.profit, currency, true)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
