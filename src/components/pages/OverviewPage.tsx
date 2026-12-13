import React, { useMemo } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  BarChart,
} from 'recharts';
import {
  IndianRupee,
  TrendingUp,
  ShoppingCart,
  Boxes,
  Receipt,
  Percent,
} from 'lucide-react';
import { CurrencyCode, KpiSummary, SalesRecord } from '../../lib/types';
import {
  aggregateTimeSeries,
  computeCategoryMetrics,
  computeProductMetrics,
} from '../../lib/analytics';
import { formatCurrency, formatNumber, formatPercent } from '../../lib/formatters';
import { KpiCard } from '../KpiCard';
import { ChartCard } from '../ChartCard';
import { EmptyState } from '../EmptyState';

const CHART_COLORS = ['#0F2544', '#0D9488', '#2563EB', '#475569', '#0EA5E9', '#14B8A6'];

interface OverviewPageProps {
  records: SalesRecord[];
  kpis: KpiSummary;
  currency: CurrencyCode;
  monthlyTarget: number;
  isDark: boolean;
  onResetFilters: () => void;
}

export function OverviewPage({
  records,
  kpis,
  currency,
  monthlyTarget,
  isDark,
  onResetFilters,
}: OverviewPageProps) {
  const monthlySeries = useMemo(
    () => aggregateTimeSeries(records, 'Monthly', monthlyTarget),
    [records, monthlyTarget]
  );
  const categories = useMemo(() => computeCategoryMetrics(records, 'Category'), [records]);
  const topProducts = useMemo(() => computeProductMetrics(records).slice(0, 7), [records]);
  const recentOrders = useMemo(
    () => [...records].sort((a, b) => b.Order_Date.localeCompare(a.Order_Date)).slice(0, 10),
    [records]
  );

  if (records.length === 0) {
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
      {/* 6 Dynamic KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <KpiCard
          label="Total Revenue"
          value={formatCurrency(kpis.totalRevenue, currency, true)}
          delta={kpis.revenueGrowth}
          icon={IndianRupee}
        />
        <KpiCard
          label="Total Profit"
          value={formatCurrency(kpis.totalProfit, currency, true)}
          delta={kpis.profitGrowth}
          icon={TrendingUp}
        />
        <KpiCard
          label="Total Orders"
          value={formatNumber(kpis.totalOrders)}
          delta={kpis.ordersGrowth}
          icon={ShoppingCart}
        />
        <KpiCard
          label="Quantity Sold"
          value={formatNumber(kpis.quantitySold)}
          delta={kpis.quantityGrowth}
          icon={Boxes}
        />
        <KpiCard
          label="Avg Order Value"
          value={formatCurrency(kpis.avgOrderValue, currency, true)}
          delta={kpis.aovGrowth}
          icon={Receipt}
        />
        <KpiCard
          label="Profit Margin"
          value={formatPercent(kpis.profitMargin)}
          delta={kpis.marginDelta}
          deltaSuffix=" pts vs prior"
          icon={Percent}
        />
      </div>

      {/* Monthly Revenue Trend + Category Distribution */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <ChartCard
            title="Monthly Revenue Trend"
            subtitle="Chronological sales trajectory across the active filter window"
            exportFilename="salesiq_monthly_revenue_trend.png"
            isDark={isDark}
          >
            <div className="h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={monthlySeries} margin={{ top: 8, right: 16, left: 4, bottom: 0 }}>
                  <defs>
                    <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={isDark ? '#14B8A6' : '#0F2544'} stopOpacity={0.22} />
                      <stop offset="95%" stopColor={isDark ? '#14B8A6' : '#0F2544'} stopOpacity={0.01} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                  <XAxis dataKey="label" tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis
                    tick={{ fill: axisColor, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => formatCurrency(v, currency, true)}
                    width={72}
                  />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(val) => [formatCurrency(Number(val ?? 0), currency), 'Revenue']}
                  />
                  <Area
                    type="monotone"
                    dataKey="sales"
                    name="Revenue"
                    stroke={isDark ? '#14B8A6' : '#0F2544'}
                    strokeWidth={2.5}
                    fill="url(#revGrad)"
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </ChartCard>
        </div>

        <ChartCard
          title="Category Sales Distribution"
          subtitle="Share of total revenue by product category"
          exportFilename="salesiq_category_distribution.png"
          isDark={isDark}
        >
          <div className="h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={categories}
                  dataKey="sales"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={56}
                  outerRadius={88}
                  paddingAngle={2}
                  isAnimationActive={false}
                >
                  {categories.map((entry, idx) => (
                    <Cell key={entry.name} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(val) => formatCurrency(Number(val ?? 0), currency)}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 space-y-1.5 border-t border-slate-100 pt-3 dark:border-slate-800">
            {categories.map((cat, idx) => (
              <div key={cat.name} className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="h-2.5 w-2.5 rounded-xs shrink-0"
                    style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                  />
                  <span className="truncate text-slate-700 dark:text-slate-300">{cat.name}</span>
                </div>
                <span className="font-mono-tabular text-slate-900 dark:text-slate-100 shrink-0">
                  {formatPercent(cat.sharePct)} · {formatCurrency(cat.sales, currency, true)}
                </span>
              </div>
            ))}
          </div>
        </ChartCard>
      </div>

      {/* Revenue vs Profit Comparison + Top-Selling Products */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <ChartCard
          title="Revenue vs. Profit Comparison"
          subtitle="Monthly revenue bars overlaid with net profit curve"
          exportFilename="salesiq_revenue_vs_profit.png"
          isDark={isDark}
        >
          <div className="h-[290px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={monthlySeries} margin={{ top: 8, right: 12, left: 4, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis dataKey="label" tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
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
                <Bar
                  dataKey="sales"
                  name="Revenue"
                  fill={isDark ? '#3B82F6' : '#0F2544'}
                  radius={[4, 4, 0, 0]}
                  maxBarSize={24}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="profit"
                  name="Profit"
                  stroke="#0D9488"
                  strokeWidth={2.5}
                  dot={{ r: 2.5, fill: '#0D9488' }}
                  isAnimationActive={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          title="Top-Selling Products"
          subtitle="Highest revenue-generating SKUs in current scope"
          exportFilename="salesiq_top_products.png"
          isDark={isDark}
        >
          <div className="h-[290px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={topProducts}
                layout="vertical"
                margin={{ top: 4, right: 20, left: 8, bottom: 0 }}
              >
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
                  width={155}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(val, name) => [formatCurrency(Number(val ?? 0), currency), String(name ?? '')]}
                />
                <Bar
                  dataKey="sales"
                  name="Revenue"
                  fill="#0D9488"
                  radius={[0, 4, 4, 0]}
                  barSize={18}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      {/* Recent Sales Transactions */}
      <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111C33]">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div>
            <h3 className="font-display text-sm sm:text-base font-semibold text-[#0F2544] dark:text-white">
              Recent Sales Transactions
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Latest 10 orders matching your active filters
            </p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600 dark:border-slate-800 dark:bg-[#0D172B] dark:text-slate-400">
                <th className="px-4 py-3">Order ID</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Product</th>
                <th className="px-4 py-3">Region</th>
                <th className="px-4 py-3 text-right">Qty</th>
                <th className="px-4 py-3 text-right">Revenue</th>
                <th className="px-4 py-3 text-right">Profit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {recentOrders.map((r) => (
                <tr
                  key={r.Order_ID}
                  className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <td className="px-4 py-2.5 font-mono-tabular text-xs font-medium text-[#0F2544] dark:text-teal-300 whitespace-nowrap">
                    {r.Order_ID}
                  </td>
                  <td className="px-4 py-2.5 font-mono-tabular text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                    {r.Order_Date}
                  </td>
                  <td className="px-4 py-2.5 text-slate-800 dark:text-slate-200 whitespace-nowrap">
                    {r.Customer_Name}
                  </td>
                  <td className="px-4 py-2.5 text-slate-700 dark:text-slate-300 max-w-[220px] truncate">
                    {r.Product_Name}
                  </td>
                  <td className="px-4 py-2.5 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                    {r.Region} · {r.City}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono-tabular text-slate-800 dark:text-slate-200">
                    {r.Quantity}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono-tabular font-medium text-slate-900 dark:text-white whitespace-nowrap">
                    {formatCurrency(r.Sales, currency)}
                  </td>
                  <td
                    className={`px-4 py-2.5 text-right font-mono-tabular font-medium whitespace-nowrap ${
                      r.Profit < 0
                        ? 'text-rose-700 dark:text-rose-400'
                        : 'text-emerald-700 dark:text-emerald-400'
                    }`}
                  >
                    {formatCurrency(r.Profit, currency)}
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
