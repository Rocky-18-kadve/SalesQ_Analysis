import React, { useMemo } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
} from 'recharts';
import { AlertTriangle } from 'lucide-react';
import { CurrencyCode, SalesRecord } from '../../lib/types';
import { computeCategoryMetrics, computeProductMetrics } from '../../lib/analytics';
import { formatCurrency, formatNumber, formatPercent } from '../../lib/formatters';
import { ChartCard } from '../ChartCard';
import { EmptyState } from '../EmptyState';

interface ProductAnalysisPageProps {
  records: SalesRecord[];
  currency: CurrencyCode;
  isDark: boolean;
  onResetFilters: () => void;
}

export function ProductAnalysisPage({
  records,
  currency,
  isDark,
  onResetFilters,
}: ProductAnalysisPageProps) {
  const products = useMemo(() => computeProductMetrics(records), [records]);
  const categories = useMemo(() => computeCategoryMetrics(records, 'Category'), [records]);
  const subCategories = useMemo(() => computeCategoryMetrics(records, 'Sub_Category'), [records]);

  if (!records.length) {
    return <EmptyState onAction={onResetFilters} />;
  }

  const top10 = products.slice(0, 10);
  const bottom10 = [...products].reverse().slice(0, 10);
  const lossMakers = products.filter((p) => p.isLossMaking).sort((a, b) => a.profit - b.profit);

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
      {/* Top 10 & Bottom 10 Charts */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <ChartCard
          title="Top 10 Products by Revenue"
          subtitle="Highest-grossing SKUs across the active dataset"
          exportFilename="salesiq_top10_products.png"
          isDark={isDark}
        >
          <div className="h-[340px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={top10} layout="vertical" margin={{ top: 4, right: 18, left: 6, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} horizontal={false} />
                <XAxis
                  type="number"
                  tick={{ fill: axisColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => formatCurrency(v, currency, true)}
                />
                <YAxis
                  type="category"
                  dataKey="productName"
                  tick={{ fill: axisColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={165}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(val, name) => [formatCurrency(Number(val ?? 0), currency), String(name ?? '')]}
                />
                <Bar dataKey="sales" name="Revenue" fill={isDark ? '#14B8A6' : '#0F2544'} radius={[0, 4, 4, 0]} barSize={16} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          title="Bottom 10 Products by Revenue"
          subtitle="Lowest-volume SKUs requiring assortment or pricing review"
          exportFilename="salesiq_bottom10_products.png"
          isDark={isDark}
        >
          <div className="h-[340px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={bottom10} layout="vertical" margin={{ top: 4, right: 18, left: 6, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} horizontal={false} />
                <XAxis
                  type="number"
                  tick={{ fill: axisColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => formatCurrency(v, currency, true)}
                />
                <YAxis
                  type="category"
                  dataKey="productName"
                  tick={{ fill: axisColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={165}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(val, name) => [formatCurrency(Number(val ?? 0), currency), String(name ?? '')]}
                />
                <Bar dataKey="sales" name="Revenue" radius={[0, 4, 4, 0]} barSize={16}>
                  {bottom10.map((entry) => (
                    <Cell
                      key={entry.productName}
                      fill={entry.isLossMaking ? '#DC2626' : '#64748B'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      {/* Category & Subcategory Performance */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <ChartCard
          title="Category Revenue & Profit"
          subtitle="Side-by-side comparison of gross revenue and net profit by category"
          exportFilename="salesiq_category_performance.png"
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
                  width={72}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(val, name) => [formatCurrency(Number(val ?? 0), currency), String(name ?? '')]}
                />
                <Bar dataKey="sales" name="Revenue" fill={isDark ? '#3B82F6' : '#0F2544'} radius={[4, 4, 0, 0]} />
                <Bar dataKey="profit" name="Profit" fill="#0D9488" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          title="Subcategory Performance"
          subtitle="Net profit contribution across subcategories"
          exportFilename="salesiq_subcategory_performance.png"
          isDark={isDark}
        >
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={subCategories} margin={{ top: 8, right: 12, left: 4, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fill: axisColor, fontSize: 10 }}
                  angle={-25}
                  textAnchor="end"
                  interval={0}
                  axisLine={false}
                  tickLine={false}
                />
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
                <Bar dataKey="profit" name="Profit" radius={[4, 4, 0, 0]}>
                  {subCategories.map((entry) => (
                    <Cell key={entry.name} fill={entry.profit < 0 ? '#DC2626' : '#0D9488'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      {/* Loss-Making Product Identification */}
      <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111C33]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-rose-600 dark:text-rose-400" />
            <h3 className="font-display text-sm sm:text-base font-semibold text-[#0F2544] dark:text-white">
              Loss-Making Product Identification ({lossMakers.length})
            </h3>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            SKUs with cumulative negative net profit
          </span>
        </div>
        {lossMakers.length === 0 ? (
          <p className="px-5 py-6 text-sm text-emerald-700 dark:text-emerald-400">
            All products in the current filter scope are net profitable.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600 dark:border-slate-800 dark:bg-[#0D172B] dark:text-slate-400">
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">Category · Subcategory</th>
                  <th className="px-4 py-3 text-right">Units</th>
                  <th className="px-4 py-3 text-right">Avg Discount</th>
                  <th className="px-4 py-3 text-right">Revenue</th>
                  <th className="px-4 py-3 text-right">Net Loss</th>
                  <th className="px-4 py-3 text-right">Margin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {lossMakers.map((p) => (
                  <tr key={p.productName}>
                    <td className="px-4 py-2.5 font-medium text-[#0F2544] dark:text-white">{p.productName}</td>
                    <td className="px-4 py-2.5 text-slate-600 dark:text-slate-400">
                      {p.category} · {p.subCategory}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono-tabular">{formatNumber(p.quantity)}</td>
                    <td className="px-4 py-2.5 text-right font-mono-tabular text-amber-700 dark:text-amber-400">
                      {formatPercent(p.avgDiscount)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono-tabular">
                      {formatCurrency(p.sales, currency)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono-tabular font-semibold text-rose-700 dark:text-rose-400">
                      {formatCurrency(p.profit, currency)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono-tabular text-rose-700 dark:text-rose-400">
                      {formatPercent(p.marginPct)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Complete Product Scorecard */}
      <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111C33]">
        <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <h3 className="font-display text-sm sm:text-base font-semibold text-[#0F2544] dark:text-white">
            Product-Wise Revenue, Profit & Quantity ({products.length} SKUs)
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-[#0D172B] dark:text-slate-400">
                <th className="px-4 py-3">Product</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3 text-right">Orders</th>
                <th className="px-4 py-3 text-right">Quantity</th>
                <th className="px-4 py-3 text-right">Revenue</th>
                <th className="px-4 py-3 text-right">Profit</th>
                <th className="px-4 py-3 text-right">Margin</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {products.map((p) => (
                <tr key={p.productName} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-2.5 font-medium text-slate-900 dark:text-slate-100">{p.productName}</td>
                  <td className="px-4 py-2.5 text-slate-600 dark:text-slate-400">
                    {p.category} · {p.subCategory}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono-tabular">{formatNumber(p.orders)}</td>
                  <td className="px-4 py-2.5 text-right font-mono-tabular">{formatNumber(p.quantity)}</td>
                  <td className="px-4 py-2.5 text-right font-mono-tabular font-medium">
                    {formatCurrency(p.sales, currency)}
                  </td>
                  <td
                    className={`px-4 py-2.5 text-right font-mono-tabular font-medium ${
                      p.profit < 0 ? 'text-rose-700 dark:text-rose-400' : 'text-emerald-700 dark:text-emerald-400'
                    }`}
                  >
                    {formatCurrency(p.profit, currency)}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono-tabular">{formatPercent(p.marginPct)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
