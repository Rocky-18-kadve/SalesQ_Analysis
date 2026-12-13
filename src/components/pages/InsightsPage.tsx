import React, { useMemo } from 'react';
import { TrendingUp, AlertTriangle, Info, ShieldAlert } from 'lucide-react';
import { CurrencyCode, InsightItem, SalesRecord } from '../../lib/types';
import { generateDynamicInsights } from '../../lib/insights';

interface InsightsPageProps {
  records: SalesRecord[];
  currency: CurrencyCode;
}

export function InsightsPage({ records, currency }: InsightsPageProps) {
  const insights = useMemo(() => generateDynamicInsights(records, currency), [records, currency]);

  const iconFor = (severity: InsightItem['severity']) => {
    if (severity === 'positive') return <TrendingUp className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />;
    if (severity === 'alert') return <ShieldAlert className="h-4 w-4 text-rose-600 dark:text-rose-400 shrink-0" />;
    if (severity === 'warning') return <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" />;
    return <Info className="h-4 w-4 text-teal-600 dark:text-teal-400 shrink-0" />;
  };

  const severityLabel = (severity: InsightItem['severity']) => {
    if (severity === 'positive') return 'Positive Signal';
    if (severity === 'alert') return 'Critical Alert';
    if (severity === 'warning') return 'Attention Needed';
    return 'Strategic Note';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-base font-semibold text-[#0F2544] dark:text-white">
            Automated Smart Business Insights
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Dynamically computed from {records.length.toLocaleString()} active transactions — updates live with every filter change
          </p>
        </div>
        <span className="font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
          {insights.length} insight{insights.length === 1 ? '' : 's'} detected
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {insights.map((item) => (
          <article
            key={item.id}
            className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111C33]"
          >
            <div>
              <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                <div className="flex items-center gap-2 min-w-0">
                  {iconFor(item.severity)}
                  <span className="font-medium text-slate-700 dark:text-slate-300">{item.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>{severityLabel(item.severity)}</span>
                </div>
                <span className="font-mono-tabular font-semibold text-[#0F2544] dark:text-teal-300 shrink-0">
                  {item.metricLabel}
                </span>
              </div>

              <h3 className="mt-3 font-display text-sm sm:text-base font-semibold text-[#0F2544] dark:text-white">
                {item.title}
              </h3>

              <p className="mt-2 text-xs sm:text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                {item.detail}
              </p>
            </div>

            <div className="mt-4 border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
              <span className="font-semibold text-[#0F2544] dark:text-teal-300">Recommendation: </span>
              <span className="text-slate-600 dark:text-slate-300">{item.recommendation}</span>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
