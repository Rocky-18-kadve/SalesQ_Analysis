import React, { useMemo } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { Users, UserPlus, Repeat, Wallet } from 'lucide-react';
import { CurrencyCode, SalesRecord } from '../../lib/types';
import { computeCustomerAnalytics } from '../../lib/analytics';
import { formatCurrency, formatNumber, formatPercent } from '../../lib/formatters';
import { KpiCard } from '../KpiCard';
import { ChartCard } from '../ChartCard';
import { EmptyState } from '../EmptyState';

const SEG_COLORS = ['#0F2544', '#0D9488', '#3B82F6', '#D97706'];

interface CustomerAnalysisPageProps {
  records: SalesRecord[];
  currency: CurrencyCode;
  isDark: boolean;
  onResetFilters: () => void;
}

export function CustomerAnalysisPage({
  records,
  currency,
  isDark,
  onResetFilters,
}: CustomerAnalysisPageProps) {
  const analytics = useMemo(() => computeCustomerAnalytics(records), [records]);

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
      {/* Customer KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Unique Customers"
          value={formatNumber(analytics.uniqueCustomers)}
          subtitle={`Avg ${analytics.avgFrequency.toFixed(2)} orders / customer`}
          icon={Users}
        />
        <KpiCard
          label="Returning Customers"
          value={formatNumber(analytics.returningCustomers)}
          subtitle={`${formatPercent(analytics.repeatRate)} repeat buyer rate`}
          icon={Repeat}
        />
        <KpiCard
          label="New (Single-Order) Customers"
          value={formatNumber(analytics.newCustomers)}
          subtitle={`${formatPercent(100 - analytics.repeatRate)} of customer base`}
          icon={UserPlus}
        />
        <KpiCard
          label="Average Customer Spending"
          value={formatCurrency(analytics.avgCustomerSpend, currency, true)}
          subtitle="Lifetime revenue per unique customer"
          icon={Wallet}
        />
      </div>

      {/* Purchase Frequency & Customer Segmentation */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <ChartCard
          title="Customer Purchase Frequency Distribution"
          subtitle="Number of unique customers grouped by order count"
          exportFilename="salesiq_customer_frequency.png"
          isDark={isDark}
        >
          <div className="h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.frequencyDistribution} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis dataKey="bucket" tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} width={44} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="count" name="Customers" fill={isDark ? '#14B8A6' : '#0F2544'} radius={[4, 4, 0, 0]} maxBarSize={44} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          title="Customer Value Segmentation"
          subtitle="RFM-style cohorts ranked by cumulative spend and order frequency"
          exportFilename="salesiq_customer_segments.png"
          isDark={isDark}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 items-center gap-4">
            <div className="h-[240px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={analytics.segmentBreakdown}
                    dataKey="revenue"
                    nameKey="segment"
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={84}
                    paddingAngle={2}
                  >
                    {analytics.segmentBreakdown.map((seg, idx) => (
                      <Cell key={seg.segment} fill={SEG_COLORS[idx % SEG_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(val) => formatCurrency(Number(val ?? 0), currency)}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="space-y-3">
              {analytics.segmentBreakdown.map((seg, idx) => (
                <div key={seg.segment} className="border-b border-slate-100 pb-2 last:border-b-0 dark:border-slate-800">
                  <div className="flex items-center justify-between text-xs font-medium">
                    <span className="flex items-center gap-2 text-[#0F2544] dark:text-white">
                      <span
                        className="h-2.5 w-2.5 rounded-xs"
                        style={{ backgroundColor: SEG_COLORS[idx % SEG_COLORS.length] }}
                      />
                      {seg.segment}
                    </span>
                    <span className="font-mono-tabular text-slate-600 dark:text-slate-400">
                      {seg.count} buyers
                    </span>
                  </div>
                  <p className="mt-0.5 pl-4 font-mono-tabular text-xs text-slate-700 dark:text-slate-300">
                    {formatCurrency(seg.revenue, currency, true)} revenue
                  </p>
                </div>
              ))}
            </div>
          </div>
        </ChartCard>
      </div>

      {/* Top Customers Table */}
      <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111C33]">
        <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <h3 className="font-display text-sm sm:text-base font-semibold text-[#0F2544] dark:text-white">
            Top 20 Customers by Revenue
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-[#0D172B] dark:text-slate-400">
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Cohort · Type</th>
                <th className="px-4 py-3">Region</th>
                <th className="px-4 py-3 text-right">Orders</th>
                <th className="px-4 py-3 text-right">Avg Order</th>
                <th className="px-4 py-3 text-right">Total Spend</th>
                <th className="px-4 py-3 text-right">Net Profit</th>
                <th className="px-4 py-3 text-right">Last Order</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {analytics.customers.slice(0, 20).map((c) => (
                <tr key={c.customerId} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-2.5">
                    <span className="font-medium text-[#0F2544] dark:text-white">{c.customerName}</span>
                    <span className="ml-2 font-mono-tabular text-[11px] text-slate-400">{c.customerId}</span>
                  </td>
                  <td className="px-4 py-2.5 text-slate-600 dark:text-slate-300">
                    {c.segment} · {c.type}
                  </td>
                  <td className="px-4 py-2.5 text-slate-600 dark:text-slate-400">{c.region}</td>
                  <td className="px-4 py-2.5 text-right font-mono-tabular">{c.orders}</td>
                  <td className="px-4 py-2.5 text-right font-mono-tabular">
                    {formatCurrency(c.avgOrderValue, currency)}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono-tabular font-semibold text-slate-900 dark:text-white">
                    {formatCurrency(c.revenue, currency)}
                  </td>
                  <td
                    className={`px-4 py-2.5 text-right font-mono-tabular font-medium ${
                      c.profit < 0 ? 'text-rose-700 dark:text-rose-400' : 'text-emerald-700 dark:text-emerald-400'
                    }`}
                  >
                    {formatCurrency(c.profit, currency)}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono-tabular text-slate-500 dark:text-slate-400">
                    {c.lastOrderDate}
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
