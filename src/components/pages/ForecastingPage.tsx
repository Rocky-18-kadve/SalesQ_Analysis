import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { AlertCircle } from 'lucide-react';
import { CurrencyCode, SalesRecord } from '../../lib/types';
import { runSalesForecast } from '../../lib/forecasting';
import { formatCurrency, formatPercent } from '../../lib/formatters';
import { KpiCard } from '../KpiCard';
import { ChartCard } from '../ChartCard';

interface ForecastingPageProps {
  records: SalesRecord[];
  currency: CurrencyCode;
  isDark: boolean;
  onResetFilters: () => void;
}

export function ForecastingPage({
  records,
  currency,
  isDark,
  onResetFilters,
}: ForecastingPageProps) {
  const [horizon, setHorizon] = useState<30 | 60 | 90>(30);

  const result = useMemo(() => runSalesForecast(records, horizon), [records, horizon]);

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
      {/* Horizon Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-semibold text-[#0F2544] dark:text-white">
            Machine Learning Sales Forecasting
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Ridge regression with Fourier annual/weekly seasonality · Strict chronological 80/20 train-test evaluation
          </p>
        </div>
        <div
          role="tablist"
          aria-label="Forecast horizon selector"
          className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-1 dark:bg-[#111C33]"
        >
          {([30, 60, 90] as const).map((days) => (
            <button
              key={days}
              type="button"
              role="tab"
              aria-selected={horizon === days}
              onClick={() => setHorizon(days)}
              className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                horizon === days
                  ? 'bg-white text-[#0F2544] shadow-xs dark:bg-teal-600 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              Next {days} Days
            </button>
          ))}
        </div>
      </div>

      {/* Graceful Insufficient Data Handling */}
      {result.status === 'insufficient_data' ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-amber-200 bg-amber-50/70 px-6 py-12 text-center dark:border-amber-900/50 dark:bg-amber-950/20">
          <AlertCircle className="h-8 w-8 text-amber-600 dark:text-amber-400" />
          <h3 className="mt-3 font-display text-base font-semibold text-[#0F2544] dark:text-white">
            Insufficient Historical Data for Forecasting
          </h3>
          <p className="mt-1.5 max-w-lg text-sm text-slate-600 dark:text-slate-300">
            {result.message}
          </p>
          <button
            type="button"
            onClick={onResetFilters}
            className="mt-5 h-9 rounded-lg bg-[#0F2544] px-4 text-xs sm:text-sm font-medium text-white hover:bg-[#193863] dark:bg-teal-600 dark:hover:bg-teal-500"
          >
            Reset Global Filters
          </button>
        </div>
      ) : (
        <>
          {/* Evaluation & Forecast Metrics */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard
              label={`Projected ${horizon}-Day Revenue`}
              value={formatCurrency(result.projectedTotal, currency, true)}
              delta={result.projectedChangePct}
              deltaSuffix={`% vs prior ${horizon}D daily avg`}
            />
            <KpiCard
              label="Mean Absolute Error (MAE)"
              value={formatCurrency(result.mae, currency)}
              subtitle={`Chronological test set (${result.testSize} days)`}
            />
            <KpiCard
              label="Root Mean Squared Error (RMSE)"
              value={formatCurrency(result.rmse, currency)}
              subtitle={`Training window: ${result.trainSize} days`}
            />
            <KpiCard
              label="Coefficient of Determination (R²)"
              value={result.r2.toFixed(4)}
              subtitle={`Projected daily avg: ${formatCurrency(result.projectedDailyAvg, currency, true)}`}
            />
          </div>

          {/* Historical + Validation + Forecast Chart */}
          <ChartCard
            title={`Historical vs. Predicted Sales (${horizon}-Day Horizon)`}
            subtitle="Navy/Blue: 7-day rolling historical actuals · Amber dashed: chronological test validation · Teal: future projection with 80% confidence band"
            exportFilename={`salesiq_forecast_${horizon}d.png`}
            isDark={isDark}
          >
            <div className="h-[350px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={result.points} margin={{ top: 10, right: 16, left: 4, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                  <XAxis
                    dataKey="date"
                    tick={{ fill: axisColor, fontSize: 10 }}
                    minTickGap={28}
                    axisLine={false}
                    tickLine={false}
                  />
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
                  <Area
                    type="monotone"
                    dataKey="upperBound"
                    name="Upper Confidence"
                    stroke="none"
                    fill="#0D9488"
                    fillOpacity={0.12}
                    isAnimationActive={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="lowerBound"
                    name="Lower Confidence"
                    stroke="#0D9488"
                    strokeOpacity={0.45}
                    strokeWidth={1.2}
                    strokeDasharray="3 3"
                    dot={false}
                    isAnimationActive={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="smoothed"
                    name="Historical (7D Avg)"
                    stroke={isDark ? '#60A5FA' : '#0F2544'}
                    strokeWidth={2.2}
                    dot={false}
                    isAnimationActive={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="testPredicted"
                    name="Test Set Validation"
                    stroke="#D97706"
                    strokeWidth={2}
                    strokeDasharray="4 4"
                    dot={false}
                    isAnimationActive={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="forecast"
                    name="Predicted Sales"
                    stroke="#0D9488"
                    strokeWidth={2.8}
                    dot={false}
                    isAnimationActive={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </ChartCard>

          {/* Predicted Schedule Table */}
          <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111C33]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
              <div>
                <h3 className="font-display text-sm sm:text-base font-semibold text-[#0F2544] dark:text-white">
                  Predicted Daily Revenue Schedule ({horizon} Days)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Showing first 15 projected dates with 80% prediction intervals
                </p>
              </div>
              <span className="font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
                Historical daily avg: {formatCurrency(result.historicalDailyAvg, currency, true)} · Delta:{' '}
                {formatPercent(result.projectedChangePct, true)}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-[#0D172B] dark:text-slate-400">
                    <th className="px-4 py-3">Forecast Date</th>
                    <th className="px-4 py-3 text-right">Predicted Revenue</th>
                    <th className="px-4 py-3 text-right">Lower Bound (80% CI)</th>
                    <th className="px-4 py-3 text-right">Upper Bound (80% CI)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {result.futureOnly.slice(0, 15).map((row) => (
                    <tr key={row.date} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-2.5 font-mono-tabular font-medium text-[#0F2544] dark:text-teal-300">
                        {row.date}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono-tabular font-semibold text-slate-900 dark:text-white">
                        {formatCurrency(row.predicted, currency)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono-tabular text-slate-600 dark:text-slate-400">
                        {formatCurrency(row.lowerBound, currency)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono-tabular text-slate-600 dark:text-slate-400">
                        {formatCurrency(row.upperBound, currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
