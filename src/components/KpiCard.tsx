import React from 'react';
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';

interface KpiCardProps {
  label: string;
  value: string;
  delta?: number;
  deltaSuffix?: string;
  subtitle?: string;
  icon?: React.ComponentType<{ className?: string }>;
}

export function KpiCard({
  label,
  value,
  delta,
  deltaSuffix = '% vs prior',
  subtitle,
  icon: Icon,
}: KpiCardProps) {
  const hasDelta = typeof delta === 'number' && Number.isFinite(delta);
  const isPositive = hasDelta && delta > 0.05;
  const isNegative = hasDelta && delta < -0.05;

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#111C33] transition-colors">
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">{label}</p>
        {Icon && <Icon className="h-4 w-4 text-slate-400 dark:text-slate-500 shrink-0" />}
      </div>
      <p className="mt-2 font-mono-tabular text-xl sm:text-2xl font-semibold tracking-tight text-[#0F2544] dark:text-white whitespace-nowrap">
        {value}
      </p>
      <div className="mt-2 flex items-center gap-1.5 text-xs">
        {hasDelta ? (
          <span
            className={`inline-flex items-center gap-0.5 font-mono-tabular font-medium whitespace-nowrap ${
              isPositive
                ? 'text-emerald-700 dark:text-emerald-400'
                : isNegative
                ? 'text-rose-700 dark:text-rose-400'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            {isPositive ? (
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
            ) : isNegative ? (
              <ArrowDownRight className="h-3.5 w-3.5 shrink-0" />
            ) : (
              <Minus className="h-3.5 w-3.5 shrink-0" />
            )}
            {delta > 0 ? '+' : ''}
            {delta.toFixed(1)}
            {deltaSuffix}
          </span>
        ) : subtitle ? (
          <span className="truncate text-slate-500 dark:text-slate-400">{subtitle}</span>
        ) : null}
      </div>
    </div>
  );
}
