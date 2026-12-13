import React, { useMemo, useState } from 'react';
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
  ReferenceLine,
} from 'recharts';
import { CurrencyCode, SalesRecord } from '../../lib/types';
import {
  aggregateTimeSeries,
  computeSeasonalPattern,
  safeDivide,
  TimeGranularity,
} from '../../lib/analytics';
import { formatCurrency, formatPercent } from '../../lib/formatters';
import { ChartCard } from '../ChartCard';
import { KpiCard } from '../KpiCard';
import { EmptyState } from '../EmptyState';

interface SalesAnalysisPageProps {
  records: SalesRecord[];
  currency: CurrencyCode;
  monthlyTarget: number;
  isDark: boolean;
  onResetFilters: () => void;
}

const GRANULARITIES: TimeGranularity[] = ['Daily', 'Weekly', 'Monthly', 'Quarterly', 'Yearly'];

export function SalesAnalysisPage({
  records,
  currency,
  monthlyTarget,
  isDark,
  onResetFilters,
}: SalesAnalysisPageProps) {
  const [granularity, setGranularity] = useState<TimeGranularity>('Monthly');

  const series = useMemo(
    () => aggregateTimeSeries(records, granularity, monthlyTarget),
    [records, granularity, monthlyTarget]
  );
  const seasonal = useMemo(() => computeSeasonalPattern(records), [records]);

  if (!records.length) {
    return <EmptyState onAction={onResetFilters} />;
  }

  const latest = series[series.length - 1];
  const previous = series.length >= 2 ? series[series.length - 2] : null;
  const latestGrowth = latest?.growthPct ?? 0;
  const targetAttainment = latest ? safeDivide(latest.sales, latest.target) * 100 : 0;
  const totalActual = series.reduce((s, p) => s + p.sales, 0);
  const totalTarget = series.reduce((s, p) => s + p.target, 0);
  const overallAttainment = safeDivide(totalActual, totalTarget) * 100;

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
      {/* Granularity Segmented Control */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-semibold text-[#0F2544] dark:text-white">
            Temporal Sales Performance & Target Attainment
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Analyze growth velocity, period-over-period comparisons, and seasonal cadence
          </p>
        </div>
        <div
          role="tablist"
          aria-label="Sales analysis time granularity"
          className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-1 dark:bg-[#111C33]"
        >
          {GRANULARITIES.map((g) => (
            <button
              key={g}
              type="button"
              role="tab"
              aria-selected={granularity === g}
              onClick={() => setGranularity(g)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                granularity === g
                  ? 'bg-white text-[#0F2544] shadow-xs dark:bg-teal-600 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              {g}
            </button>
          ))}
        </div>
      </div>

      {/* Period Comparison KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label={`Latest ${granularity} Sales (${latest?.label ?? '-'})`}
          value={formatCurrency(latest?.sales ?? 0, currency, true)}
          delta={latestGrowth}
          deltaSuffix="% vs prior period"
        />
        <KpiCard
          label={`Previous Period (${previous?.label ?? '-'})`}
          value={formatCurrency(previous?.sales ?? 0, currency, true)}
          subtitle={`${previous?.orders ?? 0} orders recorded`}
        />
        <KpiCard
          label="Latest Period Target Attainment"
          value={formatPercent(targetAttainment)}
          subtitle={`Target: ${formatCurrency(latest?.target ?? 0, currency, true)}`}
        />
        <KpiCard
          label="Cumulative Target Attainment"
          value={formatPercent(overallAttainment)}
          subtitle={`Across ${series.length} ${granularity.toLowerCase()} periods`}
        />
      </div>

      {/* Target vs Actual Chart */}
      <ChartCard
        title={`${granularity} Actual Sales vs. Target Performance`}
        subtitle="Bars display realized revenue against the configured sales target benchmark"
        exportFilename={`salesiq_${granularity.toLowerCase()}_target_vs_actual.png`}
        isDark={isDark}
      >
        <div className="h-[320px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={series.slice(-36)} margin={{ top: 10, right: 16, left: 4, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
              <XAxis dataKey="label" tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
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
              <Bar
                dataKey="sales"
                name="Actual Revenue"
                fill={isDark ? '#38BDF8' : '#0F2544'}
                radius={[4, 4, 0, 0]}
                maxBarSize={28}
              />
              <Line
                type="monotone"
                dataKey="target"
                name="Sales Target"
                stroke="#D97706"
                strokeWidth={2}
                strokeDasharray="5 5"
                dot={false}
              />
              <Line
                type="monotone"
                dataKey="profit"
                name="Profit"
                stroke="#0D9488"
                strokeWidth={2.2}
                dot={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </ChartCard>

      {/* Growth Rate & Seasonal Trend */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <ChartCard
          title={`${granularity} Sales Growth (%)`}
          subtitle="Period-over-period percentage expansion or contraction"
          exportFilename={`salesiq_${granularity.toLowerCase()}_growth.png`}
          isDark={isDark}
        >
          <div className="h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={series.slice(-24)} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis dataKey="label" tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis
                  tick={{ fill: axisColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `${v}%`}
                  width={48}
                />
                <ReferenceLine y={0} stroke={axisColor} />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(val) => [`${Number(val ?? 0).toFixed(1)}%`, 'Growth']}
                />
                <Bar dataKey="growthPct" name="Growth %" fill="#0D9488" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          title="Seasonal Sales Trend (Calendar Month Average)"
          subtitle="Average revenue by calendar month revealing Q4 festive peaks and Q1 troughs"
          exportFilename="salesiq_seasonal_trends.png"
          isDark={isDark}
        >
          <div className="h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={seasonal} margin={{ top: 8, right: 12, left: 4, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis dataKey="month" tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis
                  tick={{ fill: axisColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => formatCurrency(v, currency, true)}
                  width={72}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(val, name) => [formatCurrency(Number(val ?? 0), currency), String(name ?? '')]}
                />
                <Bar dataKey="avgSales" name="Avg Monthly Revenue" fill={isDark ? '#14B8A6' : '#0F2544'} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>
    </div>
  );
}
