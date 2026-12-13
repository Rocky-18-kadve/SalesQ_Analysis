import React from 'react';
import { Menu, SlidersHorizontal, Moon, Sun, Download } from 'lucide-react';
import { CurrencyCode, NavPageId, ThemeMode } from '../lib/types';
import { NAV_ITEMS } from './Sidebar';

interface TopBarProps {
  activePage: NavPageId;
  filteredCount: number;
  totalCount: number;
  activeFilterCount: number;
  filtersOpen: boolean;
  onToggleFilters: () => void;
  onOpenMobileMenu: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  currency: CurrencyCode;
  onQuickExportCsv: () => void;
}

export function TopBar({
  activePage,
  filteredCount,
  totalCount,
  activeFilterCount,
  filtersOpen,
  onToggleFilters,
  onOpenMobileMenu,
  theme,
  onToggleTheme,
  currency,
  onQuickExportCsv,
}: TopBarProps) {
  const currentNav = NAV_ITEMS.find((i) => i.id === activePage) ?? NAV_ITEMS[0];

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-sm dark:border-slate-800 dark:bg-[#0F1A2E]/95 sm:px-6">
      {/* Zone 1: Menu trigger + Breadcrumb */}
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 lg:hidden shrink-0"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <span className="hidden sm:inline">{currentNav.section}</span>
            <span className="hidden sm:inline" aria-hidden="true">
              /
            </span>
            <span className="truncate font-display text-sm sm:text-base font-bold text-[#0F2544] dark:text-white">
              {currentNav.label}
            </span>
          </div>
          <p className="hidden sm:block text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
            {filteredCount.toLocaleString()} of {totalCount.toLocaleString()} orders · {currency}
          </p>
        </div>
      </div>

      {/* Zone 2 & 3: Global Filter Toggle + Theme + Primary Export Action */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        <button
          type="button"
          onClick={onToggleFilters}
          aria-expanded={filtersOpen}
          className={`flex h-9 items-center gap-2 rounded-lg border px-3 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
            filtersOpen || activeFilterCount > 0
              ? 'border-teal-600 bg-teal-50 text-teal-800 dark:border-teal-500/60 dark:bg-teal-950/50 dark:text-teal-300'
              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
          }`}
        >
          <SlidersHorizontal className="h-4 w-4 shrink-0" />
          <span>Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}</span>
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 transition-colors shrink-0"
        >
          {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>

        <button
          type="button"
          onClick={onQuickExportCsv}
          className="hidden sm:flex h-9 items-center gap-2 rounded-lg bg-[#0F2544] px-3.5 text-xs sm:text-sm font-medium text-white hover:bg-[#193863] dark:bg-teal-600 dark:hover:bg-teal-500 transition-colors whitespace-nowrap shrink-0"
        >
          <Download className="h-4 w-4 shrink-0" />
          <span>Export CSV</span>
        </button>
      </div>
    </header>
  );
}
