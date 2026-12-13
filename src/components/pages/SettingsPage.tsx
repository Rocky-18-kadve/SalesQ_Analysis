import React, { useState } from 'react';
import { Sun, Moon, RotateCcw, DatabaseBackup, CheckCircle2 } from 'lucide-react';
import { AppSettings, CurrencyCode, GlobalFilters, ThemeMode } from '../../lib/types';
import { CURRENCY_META, formatCurrency } from '../../lib/formatters';

interface SettingsPageProps {
  settings: AppSettings;
  filters: GlobalFilters;
  minDate: string;
  maxDate: string;
  onSaveSettings: (next: AppSettings) => Promise<void>;
  onUpdateDateRange: (startDate: string, endDate: string) => void;
  onResetFilters: () => void;
  onResetDataset: () => Promise<void>;
}

export function SettingsPage({
  settings,
  filters,
  minDate,
  maxDate,
  onSaveSettings,
  onUpdateDateRange,
  onResetFilters,
  onResetDataset,
}: SettingsPageProps) {
  const [theme, setTheme] = useState<ThemeMode>(settings.theme);
  const [currency, setCurrency] = useState<CurrencyCode>(settings.currency);
  const [targetInput, setTargetInput] = useState(String(settings.monthly_target));
  const [startDate, setStartDate] = useState(filters.startDate);
  const [endDate, setEndDate] = useState(filters.endDate);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  React.useEffect(() => {
    setTheme(settings.theme);
    setCurrency(settings.currency);
    setTargetInput(String(settings.monthly_target));
  }, [settings.theme, settings.currency, settings.monthly_target]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setStatusMsg('');
    const parsedTarget = Number(targetInput);
    if (!Number.isFinite(parsedTarget) || parsedTarget < 10000) {
      setErrorMsg('Monthly sales target must be at least 10,000 INR.');
      return;
    }
    setSaving(true);
    try {
      await onSaveSettings({ theme, currency, monthly_target: Math.round(parsedTarget) });
      onUpdateDateRange(startDate, endDate);
      setStatusMsg('Settings saved to SQLite and applied across all dashboard views.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleResetDataset = async () => {
    setResetting(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      await onResetDataset();
      setStatusMsg('Restored default synthetic dataset (1,200 consistent records) in SQLite.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to restore sample dataset.');
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <form
        onSubmit={handleSave}
        className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111C33] space-y-6"
      >
        <div>
          <h2 className="font-display text-base font-semibold text-[#0F2544] dark:text-white">
            Workspace Preferences & Financial Targets
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Configure appearance, display currency, active date range, and monthly sales benchmarks.
          </p>
        </div>

        {/* Theme Switch */}
        <div>
          <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
            Interface Theme
          </span>
          <div className="grid grid-cols-2 gap-3 max-w-sm">
            <button
              type="button"
              onClick={() => setTheme('light')}
              className={`flex items-center justify-center gap-2 rounded-lg border px-4 py-2.5 text-xs sm:text-sm font-medium transition-colors ${
                theme === 'light'
                  ? 'border-teal-600 bg-teal-50 text-teal-800 dark:bg-teal-950/50 dark:text-teal-300'
                  : 'border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              <Sun className="h-4 w-4" />
              <span>Light Mode</span>
            </button>
            <button
              type="button"
              onClick={() => setTheme('dark')}
              className={`flex items-center justify-center gap-2 rounded-lg border px-4 py-2.5 text-xs sm:text-sm font-medium transition-colors ${
                theme === 'dark'
                  ? 'border-teal-600 bg-teal-50 text-teal-800 dark:bg-teal-950/50 dark:text-teal-300'
                  : 'border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              <Moon className="h-4 w-4" />
              <span>Dark Mode</span>
            </button>
          </div>
        </div>

        {/* Currency Selector */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="settings-currency"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Display Currency (Default: INR)
            </label>
            <select
              id="settings-currency"
              value={currency}
              onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
              className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-[#0B1324] dark:text-slate-100"
            >
              {(Object.keys(CURRENCY_META) as CurrencyCode[]).map((code) => (
                <option key={code} value={code}>
                  {CURRENCY_META[code].symbol} — {CURRENCY_META[code].name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="settings-target"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Monthly Sales Target (Base INR)
            </label>
            <input
              id="settings-target"
              type="number"
              min="10000"
              step="any"
              value={targetInput}
              onChange={(e) => setTargetInput(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono-tabular text-sm text-slate-900 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-[#0B1324] dark:text-slate-100"
            />
            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 font-mono-tabular">
              Displayed as {formatCurrency(Number(targetInput) || 0, currency, true)} / month
            </p>
          </div>
        </div>

        {/* Date Range Quick Scope */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="settings-start-date"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Active Start Date
            </label>
            <input
              id="settings-start-date"
              type="date"
              min={minDate}
              max={maxDate}
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-[#0B1324] dark:text-slate-100"
            />
          </div>
          <div>
            <label
              htmlFor="settings-end-date"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Active End Date
            </label>
            <input
              id="settings-end-date"
              type="date"
              min={minDate}
              max={maxDate}
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-[#0B1324] dark:text-slate-100"
            />
          </div>
        </div>

        {errorMsg && (
          <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
            {errorMsg}
          </p>
        )}
        {statusMsg && (
          <div role="status" className="flex items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-400">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{statusMsg}</span>
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="h-10 rounded-lg bg-[#0F2544] px-5 text-sm font-medium text-white hover:bg-[#193863] disabled:opacity-50 dark:bg-teal-600 dark:hover:bg-teal-500 transition-colors"
          >
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </form>

      {/* Reset Controls */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111C33]">
        <h3 className="font-display text-sm sm:text-base font-semibold text-[#0F2544] dark:text-white">
          Reset Controls & Data Recovery
        </h3>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Clear active global filters or restore the SQLite database back to the bundled 1,200-record sample dataset.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => {
              onResetFilters();
              setStartDate('');
              setEndDate('');
              setStatusMsg('All global filters cleared.');
            }}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 px-4 text-xs sm:text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 transition-colors"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Reset Global Filters</span>
          </button>

          <button
            type="button"
            disabled={resetting}
            onClick={handleResetDataset}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 text-xs sm:text-sm font-medium text-rose-800 hover:bg-rose-100 disabled:opacity-50 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300 dark:hover:bg-rose-950/60 transition-colors"
          >
            <DatabaseBackup className="h-4 w-4" />
            <span>{resetting ? 'Restoring...' : 'Reset Dataset to Sample (1,200 Rows)'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
