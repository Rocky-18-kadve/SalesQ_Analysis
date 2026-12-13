import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AppSettings,
  GlobalFilters,
  INITIAL_FILTERS,
  NavPageId,
  SalesRecord,
} from './lib/types';
import {
  applyGlobalFilters,
  computeKpis,
  countActiveFilters,
  extractFilterOptions,
} from './lib/analytics';
import { exportRecordsToCsv } from './lib/exportUtils';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { GlobalFilterBar } from './components/GlobalFilterBar';
import { OverviewPage } from './components/pages/OverviewPage';
import { DatasetUploadPage } from './components/pages/DatasetUploadPage';
import { DataManagementPage } from './components/pages/DataManagementPage';
import { SalesAnalysisPage } from './components/pages/SalesAnalysisPage';
import { ProductAnalysisPage } from './components/pages/ProductAnalysisPage';
import { CustomerAnalysisPage } from './components/pages/CustomerAnalysisPage';
import { RegionalAnalysisPage } from './components/pages/RegionalAnalysisPage';
import { ProfitLossPage } from './components/pages/ProfitLossPage';
import { ForecastingPage } from './components/pages/ForecastingPage';
import { InsightsPage } from './components/pages/InsightsPage';
import { ReportsPage } from './components/pages/ReportsPage';
import { SettingsPage } from './components/pages/SettingsPage';

export default function App() {
  const [activePage, setActivePage] = useState<NavPageId>('overview');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const [records, setRecords] = useState<SalesRecord[]>([]);
  const [settings, setSettings] = useState<AppSettings>({
    theme: 'light',
    currency: 'INR',
    monthly_target: 3500000,
  });
  const [filters, setFilters] = useState<GlobalFilters>(INITIAL_FILTERS);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Sync Tailwind dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [settings.theme]);

  const fetchAllData = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const [salesRes, settingsRes] = await Promise.all([
        fetch('/api/sales'),
        fetch('/api/settings'),
      ]);
      if (!salesRes.ok) throw new Error('Unable to load sales records from SQLite.');
      const salesJson = (await salesRes.json()) as { records: SalesRecord[] };
      setRecords(salesJson.records ?? []);

      if (settingsRes.ok) {
        const settingsJson = (await settingsRes.json()) as AppSettings;
        setSettings(settingsJson);
      }
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Failed to connect to SalesIQ backend.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAllData();
  }, [fetchAllData]);

  const filterOptions = useMemo(() => extractFilterOptions(records), [records]);
  const filteredRecords = useMemo(() => applyGlobalFilters(records, filters), [records, filters]);
  const activeFilterCount = useMemo(() => countActiveFilters(filters), [filters]);
  const kpis = useMemo(() => computeKpis(filteredRecords), [filteredRecords]);

  const handleSaveSettings = async (next: AppSettings) => {
    const res = await fetch('/api/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(next),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to persist settings.');
    }
    setSettings(next);
  };

  const handleToggleTheme = () => {
    const nextTheme = settings.theme === 'dark' ? 'light' : 'dark';
    handleSaveSettings({ ...settings, theme: nextTheme }).catch(() => {
      setSettings((s) => ({ ...s, theme: nextTheme }));
    });
  };

  const handleAddRecord = async (record: Omit<SalesRecord, 'Sales' | 'Profit'>) => {
    const res = await fetch('/api/sales', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(record),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Failed to add record.');
    setRecords((prev) => [json.record, ...prev]);
  };

  const handleUpdateRecord = async (
    orderId: string,
    record: Omit<SalesRecord, 'Sales' | 'Profit'>
  ) => {
    const res = await fetch(`/api/sales/${encodeURIComponent(orderId)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(record),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Failed to update record.');
    setRecords((prev) => prev.map((r) => (r.Order_ID === orderId ? json.record : r)));
  };

  const handleDeleteRecord = async (orderId: string) => {
    const res = await fetch(`/api/sales/${encodeURIComponent(orderId)}`, {
      method: 'DELETE',
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Failed to delete record.');
    setRecords((prev) => prev.filter((r) => r.Order_ID !== orderId));
  };

  const handleImportDataset = async (imported: SalesRecord[], mode: 'replace' | 'append') => {
    const res = await fetch('/api/sales/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ records: imported, mode }),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Failed to import dataset.');
    await fetchAllData();
    setFilters(INITIAL_FILTERS);
  };

  const handleResetDataset = async () => {
    const res = await fetch('/api/sales/reset', { method: 'POST' });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Failed to reset dataset.');
    await fetchAllData();
    setFilters(INITIAL_FILTERS);
  };

  const isDark = settings.theme === 'dark';

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-[#0B1324] dark:text-slate-100">
      <Sidebar
        activePage={activePage}
        onSelectPage={setActivePage}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar
          activePage={activePage}
          filteredCount={filteredRecords.length}
          totalCount={records.length}
          activeFilterCount={activeFilterCount}
          filtersOpen={filtersOpen}
          onToggleFilters={() => setFiltersOpen((o) => !o)}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          theme={settings.theme}
          onToggleTheme={handleToggleTheme}
          currency={settings.currency}
          onQuickExportCsv={() => exportRecordsToCsv(filteredRecords, 'salesiq_filtered_sales.csv')}
        />

        {filtersOpen && (
          <GlobalFilterBar
            filters={filters}
            options={filterOptions}
            activeCount={activeFilterCount}
            onChange={setFilters}
          />
        )}

        <main className="flex-1 p-4 sm:p-6">
          {loading ? (
            <div className="space-y-6" aria-busy="true" aria-label="Loading SalesIQ analytics">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-28 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111C33]"
                  />
                ))}
              </div>
              <div className="h-80 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111C33]" />
            </div>
          ) : loadError ? (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
            >
              <p className="font-semibold">Unable to load SalesIQ data</p>
              <p className="mt-1">{loadError}</p>
              <button
                type="button"
                onClick={fetchAllData}
                className="mt-4 h-9 rounded-lg bg-[#0F2544] px-4 text-xs font-medium text-white hover:bg-[#193863]"
              >
                Retry Connection
              </button>
            </div>
          ) : (
            <>
              {activePage === 'overview' && (
                <OverviewPage
                  records={filteredRecords}
                  kpis={kpis}
                  currency={settings.currency}
                  monthlyTarget={settings.monthly_target}
                  isDark={isDark}
                  onResetFilters={() => setFilters(INITIAL_FILTERS)}
                />
              )}

              {activePage === 'upload' && (
                <DatasetUploadPage
                  currency={settings.currency}
                  onImportComplete={handleImportDataset}
                />
              )}

              {activePage === 'management' && (
                <DataManagementPage
                  records={filteredRecords}
                  currency={settings.currency}
                  onAddRecord={handleAddRecord}
                  onUpdateRecord={handleUpdateRecord}
                  onDeleteRecord={handleDeleteRecord}
                />
              )}

              {activePage === 'sales' && (
                <SalesAnalysisPage
                  records={filteredRecords}
                  currency={settings.currency}
                  monthlyTarget={settings.monthly_target}
                  isDark={isDark}
                  onResetFilters={() => setFilters(INITIAL_FILTERS)}
                />
              )}

              {activePage === 'products' && (
                <ProductAnalysisPage
                  records={filteredRecords}
                  currency={settings.currency}
                  isDark={isDark}
                  onResetFilters={() => setFilters(INITIAL_FILTERS)}
                />
              )}

              {activePage === 'customers' && (
                <CustomerAnalysisPage
                  records={filteredRecords}
                  currency={settings.currency}
                  isDark={isDark}
                  onResetFilters={() => setFilters(INITIAL_FILTERS)}
                />
              )}

              {activePage === 'regional' && (
                <RegionalAnalysisPage
                  records={filteredRecords}
                  currency={settings.currency}
                  isDark={isDark}
                  selectedRegion={filters.region}
                  onSelectRegion={(region) => setFilters((f) => ({ ...f, region, state: 'All', city: 'All' }))}
                  onResetFilters={() => setFilters(INITIAL_FILTERS)}
                />
              )}

              {activePage === 'pnl' && (
                <ProfitLossPage
                  records={filteredRecords}
                  kpis={kpis}
                  currency={settings.currency}
                  isDark={isDark}
                  onResetFilters={() => setFilters(INITIAL_FILTERS)}
                />
              )}

              {activePage === 'forecast' && (
                <ForecastingPage
                  records={filteredRecords}
                  currency={settings.currency}
                  isDark={isDark}
                  onResetFilters={() => setFilters(INITIAL_FILTERS)}
                />
              )}

              {activePage === 'insights' && (
                <InsightsPage records={filteredRecords} currency={settings.currency} />
              )}

              {activePage === 'reports' && (
                <ReportsPage
                  records={filteredRecords}
                  kpis={kpis}
                  currency={settings.currency}
                  monthlyTarget={settings.monthly_target}
                  isDark={isDark}
                  onResetFilters={() => setFilters(INITIAL_FILTERS)}
                />
              )}

              {activePage === 'settings' && (
                <SettingsPage
                  settings={settings}
                  filters={filters}
                  minDate={filterOptions.minDate}
                  maxDate={filterOptions.maxDate}
                  onSaveSettings={handleSaveSettings}
                  onUpdateDateRange={(startDate, endDate) =>
                    setFilters((f) => ({ ...f, startDate, endDate }))
                  }
                  onResetFilters={() => setFilters(INITIAL_FILTERS)}
                  onResetDataset={handleResetDataset}
                />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
