import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { CurrencyCode, SalesRecord } from '../../lib/types';
import { computeRegionalMetrics } from '../../lib/analytics';
import { formatCurrency, formatNumber, formatPercent } from '../../lib/formatters';
import { ChartCard } from '../ChartCard';
import { IndiaGeoMap } from '../IndiaGeoMap';
import { EmptyState } from '../EmptyState';

interface RegionalAnalysisPageProps {
  records: SalesRecord[];
  currency: CurrencyCode;
  isDark: boolean;
  selectedRegion: string;
  onSelectRegion: (region: string) => void;
  onResetFilters: () => void;
}

export function RegionalAnalysisPage({
  records,
  currency,
  isDark,
  selectedRegion,
  onSelectRegion,
  onResetFilters,
}: RegionalAnalysisPageProps) {
  const [level, setLevel] = useState<'Region' | 'State' | 'City'>('Region');

  const regionData = useMemo(() => computeRegionalMetrics(records, 'Region'), [records]);
  const stateData = useMemo(() => computeRegionalMetrics(records, 'State'), [records]);
  const activeTable = useMemo(() => computeRegionalMetrics(records, level), [records, level]);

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
      {/* Interactive India Map + Regional Comparison Chart */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <ChartCard
          title="Interactive Geographical Sales Map (India)"
          subtitle="Bubble size reflects state revenue; color indicates profit margin health"
          exportFilename="salesiq_india_geo_map.png"
          isDark={isDark}
        >
          <IndiaGeoMap
            stateMetrics={stateData}
            currency={currency}
            selectedRegion={selectedRegion}
            onSelectRegion={onSelectRegion}
          />
        </ChartCard>

        <ChartCard
          title="Regional Revenue & Profitability Comparison"
          subtitle="Revenue vs. net profit across India's four commercial zones"
          exportFilename="salesiq_regional_comparison.png"
          isDark={isDark}
        >
          <div className="h-[340px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={regionData} margin={{ top: 10, right: 16, left: 4, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis dataKey="name" tick={{ fill: axisColor, fontSize: 12 }} axisLine={false} tickLine={false} />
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
                <Bar dataKey="sales" name="Revenue" fill={isDark ? '#3B82F6' : '#0F2544'} radius={[4, 4, 0, 0]} maxBarSize={42} />
                <Bar dataKey="profit" name="Profit" fill="#0D9488" radius={[4, 4, 0, 0]} maxBarSize={42} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 dark:border-slate-800 sm:grid-cols-4">
            {regionData.map((r) => (
              <div key={r.name}>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{r.name}</p>
                <p className="mt-0.5 font-mono-tabular text-sm font-semibold text-[#0F2544] dark:text-white">
                  {formatPercent(r.marginPct)}
                </p>
                <p className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                  {formatPercent(r.sharePct)} share
                </p>
              </div>
            ))}
          </div>
        </ChartCard>
      </div>

      {/* Region / State / City Drilldown Table */}
      <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111C33]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div>
            <h3 className="font-display text-sm sm:text-base font-semibold text-[#0F2544] dark:text-white">
              {level}-Wise Sales & Profitability Breakdown
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Switch granularity to inspect territory, state, or city-level margins
            </p>
          </div>
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-[#0B1324]">
            {(['Region', 'State', 'City'] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setLevel(lvl)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  level === lvl
                    ? 'bg-white text-[#0F2544] shadow-xs dark:bg-teal-600 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-[#0D172B] dark:text-slate-400">
                <th className="px-4 py-3">{level}</th>
                {level !== 'Region' && <th className="px-4 py-3">{level === 'State' ? 'Region' : 'State'}</th>}
                <th className="px-4 py-3 text-right">Orders</th>
                <th className="px-4 py-3 text-right">Units</th>
                <th className="px-4 py-3 text-right">Revenue</th>
                <th className="px-4 py-3 text-right">Profit</th>
                <th className="px-4 py-3 text-right">Margin</th>
                <th className="px-4 py-3 text-right">Share</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {activeTable.map((row) => (
                <tr key={`${row.name}-${row.parent ?? ''}`} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-2.5 font-medium text-[#0F2544] dark:text-white">{row.name}</td>
                  {level !== 'Region' && (
                    <td className="px-4 py-2.5 text-slate-600 dark:text-slate-400">{row.parent}</td>
                  )}
                  <td className="px-4 py-2.5 text-right font-mono-tabular">{formatNumber(row.orders)}</td>
                  <td className="px-4 py-2.5 text-right font-mono-tabular">{formatNumber(row.quantity)}</td>
                  <td className="px-4 py-2.5 text-right font-mono-tabular font-medium">
                    {formatCurrency(row.sales, currency)}
                  </td>
                  <td
                    className={`px-4 py-2.5 text-right font-mono-tabular font-medium ${
                      row.profit < 0 ? 'text-rose-700 dark:text-rose-400' : 'text-emerald-700 dark:text-emerald-400'
                    }`}
                  >
                    {formatCurrency(row.profit, currency)}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono-tabular">{formatPercent(row.marginPct)}</td>
                  <td className="px-4 py-2.5 text-right font-mono-tabular text-slate-500 dark:text-slate-400">
                    {formatPercent(row.sharePct)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
