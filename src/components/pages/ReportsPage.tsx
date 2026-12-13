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
} from 'recharts';
import { FileText, FileSpreadsheet, Download } from 'lucide-react';
import { CurrencyCode, KpiSummary, SalesRecord } from '../../lib/types';
import { aggregateTimeSeries } from '../../lib/analytics';
import { generateDynamicInsights } from '../../lib/insights';
import { formatCurrency, formatNumber, formatPercent } from '../../lib/formatters';
import {
  exportRecordsToCsv,
  exportSummaryToExcel,
  generateExecutivePdf,
} from '../../lib/exportUtils';
import { ChartCard } from '../ChartCard';
import { EmptyState } from '../EmptyState';

interface ReportsPageProps {
  records: SalesRecord[];
  kpis: KpiSummary;
  currency: CurrencyCode;
  monthlyTarget: number;
  isDark: boolean;
  onResetFilters: () => void;
}

export function ReportsPage({
  records,
  kpis,
  currency,
  monthlyTarget,
  isDark,
  onResetFilters,
}: ReportsPageProps) {
  const [cadence, setCadence] = useState<'Monthly' | 'Quarterly' | 'Yearly'>('Monthly');
  const [exportStatus, setExportStatus] = useState('');

  const summary = useMemo(
    () => aggregateTimeSeries(records, cadence, monthlyTarget),
    [records, cadence, monthlyTarget]
  );
  const insights = useMemo(() => generateDynamicInsights(records, currency), [records, currency]);

  if (!records.length) {
    return <EmptyState onAction={onResetFilters} />;
  }

  const handlePdf = () => {
    generateExecutivePdf({
      records,
      kpis,
      summary,
      insights,
      currency,
      periodLabel: cadence,
    });
    setExportStatus(`Generated executive PDF report (${cadence} summary).`);
  };

  const handleExcel = () => {
    exportSummaryToExcel(records, summary, cadence, `salesiq_${cadence.toLowerCase()}_report.xlsx`);
    setExportStatus(`Exported multi-sheet Excel workbook (.xlsx) with ${records.length.toLocaleString()} rows.`);
  };

  const handleCsv = () => {
    exportRecordsToCsv(records, `salesiq_filtered_${cadence.toLowerCase()}.csv`);
    setExportStatus(`Exported ${records.length.toLocaleString()} filtered records to CSV.`);
  };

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
      {/* Export Control Panel */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111C33]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold text-[#0F2544] dark:text-white">
              Analytical Reports & Export Center
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              Generate executive PDF reports, formatted Excel workbooks, CSV exports, and period summaries from the active filtered view ({records.length.toLocaleString()} records).
            </p>
          </div>
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-[#0B1324]">
            {(['Monthly', 'Quarterly', 'Yearly'] as const).map((period) => (
              <button
                key={period}
                type="button"
                onClick={() => setCadence(period)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  cadence === period
                    ? 'bg-white text-[#0F2544] shadow-xs dark:bg-teal-600 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                {period}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <button
            type="button"
            onClick={handlePdf}
            className="flex items-center justify-center gap-2 rounded-lg bg-[#0F2544] px-4 py-3 text-xs sm:text-sm font-medium text-white hover:bg-[#193863] dark:bg-teal-600 dark:hover:bg-teal-500 transition-colors"
          >
            <FileText className="h-4 w-4" />
            <span>Download Executive PDF Report</span>
          </button>
          <button
            type="button"
            onClick={handleExcel}
            className="flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-3 text-xs sm:text-sm font-medium text-[#0F2544] hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            <span>Export Excel Workbook (.xlsx)</span>
          </button>
          <button
            type="button"
            onClick={handleCsv}
            className="flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-3 text-xs sm:text-sm font-medium text-[#0F2544] hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <Download className="h-4 w-4 text-teal-600 dark:text-teal-400" />
            <span>Export Filtered CSV</span>
          </button>
        </div>

        {exportStatus && (
          <p role="status" className="mt-3 text-xs font-medium text-emerald-700 dark:text-emerald-400">
            {exportStatus}
          </p>
        )}
      </div>

      {/* Exportable Summary Chart */}
      <ChartCard
        title={`${cadence} Executive Summary Chart`}
        subtitle="Click PNG in the top-right corner to download this chart for presentations"
        exportFilename={`salesiq_${cadence.toLowerCase()}_summary_chart.png`}
        isDark={isDark}
      >
        <div className="h-[280px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={summary} margin={{ top: 8, right: 16, left: 4, bottom: 0 }}>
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
              <Bar dataKey="sales" name="Revenue" fill={isDark ? '#3B82F6' : '#0F2544'} radius={[4, 4, 0, 0]} maxBarSize={32} />
              <Line type="monotone" dataKey="profit" name="Profit" stroke="#0D9488" strokeWidth={2.5} dot={{ r: 3 }} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </ChartCard>

      {/* Period Summary Table */}
      <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111C33]">
        <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <h3 className="font-display text-sm sm:text-base font-semibold text-[#0F2544] dark:text-white">
            {cadence} Sales & Profitability Summary ({summary.length} periods)
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-[#0D172B] dark:text-slate-400">
                <th className="px-4 py-3">Period</th>
                <th className="px-4 py-3 text-right">Orders</th>
                <th className="px-4 py-3 text-right">Units</th>
                <th className="px-4 py-3 text-right">Revenue</th>
                <th className="px-4 py-3 text-right">COGS</th>
                <th className="px-4 py-3 text-right">Profit</th>
                <th className="px-4 py-3 text-right">Margin</th>
                <th className="px-4 py-3 text-right">Growth</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {summary.map((row) => (
                <tr key={row.period} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-2.5 font-mono-tabular font-medium text-[#0F2544] dark:text-white">
                    {row.label}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono-tabular">{formatNumber(row.orders)}</td>
                  <td className="px-4 py-2.5 text-right font-mono-tabular">{formatNumber(row.quantity)}</td>
                  <td className="px-4 py-2.5 text-right font-mono-tabular font-medium">
                    {formatCurrency(row.sales, currency)}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono-tabular text-slate-600 dark:text-slate-400">
                    {formatCurrency(row.cost, currency)}
                  </td>
                  <td
                    className={`px-4 py-2.5 text-right font-mono-tabular font-medium ${
                      row.profit < 0 ? 'text-rose-700 dark:text-rose-400' : 'text-emerald-700 dark:text-emerald-400'
                    }`}
                  >
                    {formatCurrency(row.profit, currency)}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono-tabular">{formatPercent(row.marginPct)}</td>
                  <td
                    className={`px-4 py-2.5 text-right font-mono-tabular ${
                      row.growthPct < 0 ? 'text-rose-700 dark:text-rose-400' : 'text-emerald-700 dark:text-emerald-400'
                    }`}
                  >
                    {formatPercent(row.growthPct, true)}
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
