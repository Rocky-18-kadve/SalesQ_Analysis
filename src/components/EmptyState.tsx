import React from 'react';
import { FilterX } from 'lucide-react';

interface EmptyStateProps {
  title?: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({
  title = 'No matching sales records found',
  description = 'Your active global filters excluded all stored transactions. Reset filters or upload a new dataset to continue analyzing.',
  actionLabel = 'Reset All Filters',
  onAction,
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-white px-6 py-14 text-center dark:border-slate-800 dark:bg-[#111C33]">
      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-[#0F2544] dark:bg-slate-800 dark:text-teal-400">
        <FilterX className="h-6 w-6" />
      </div>
      <h3 className="mt-4 font-display text-base font-semibold text-[#0F2544] dark:text-white">
        {title}
      </h3>
      <p className="mt-1.5 max-w-md text-sm text-slate-500 dark:text-slate-400">{description}</p>
      {onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-5 inline-flex h-9 items-center rounded-lg bg-[#0F2544] px-4 text-sm font-medium text-white hover:bg-[#193863] dark:bg-teal-600 dark:hover:bg-teal-500 transition-colors"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
