import React, { useRef } from 'react';
import { Download } from 'lucide-react';
import { downloadChartContainerAsPng } from '../lib/exportUtils';

interface ChartCardProps {
  title: string;
  subtitle?: string;
  exportFilename?: string;
  isDark?: boolean;
  rightSlot?: React.ReactNode;
  children: React.ReactNode;
}

export function ChartCard({
  title,
  subtitle,
  exportFilename,
  isDark = false,
  rightSlot,
  children,
}: ChartCardProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  const handleDownload = () => {
    if (!exportFilename) return;
    downloadChartContainerAsPng(containerRef.current, exportFilename, isDark);
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111C33]">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-sm sm:text-base font-semibold text-[#0F2544] dark:text-white">
            {title}
          </h3>
          {subtitle && (
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {rightSlot}
          {exportFilename && (
            <button
              type="button"
              onClick={handleDownload}
              aria-label={`Download ${title} as PNG`}
              title="Download chart as PNG"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-[#0F2544] dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">PNG</span>
            </button>
          )}
        </div>
      </div>
      <div ref={containerRef} className="w-full">
        {children}
      </div>
    </div>
  );
}
