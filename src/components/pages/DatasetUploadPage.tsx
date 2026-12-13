import React, { useMemo, useRef, useState } from 'react';
import { Upload, FileSpreadsheet, Download, CheckCircle2, AlertTriangle } from 'lucide-react';
import {
  CleaningSummary,
  CurrencyCode,
  REQUIRED_SCHEMA_COLUMNS,
  SalesRecord,
} from '../../lib/types';
import { cleanSalesDataset, suggestColumnMapping } from '../../lib/dataCleaning';
import { parseUploadedSpreadsheet } from '../../lib/exportUtils';
import { formatCurrency } from '../../lib/formatters';

interface DatasetUploadPageProps {
  currency: CurrencyCode;
  onImportComplete: (records: SalesRecord[], mode: 'replace' | 'append') => Promise<void>;
}

export function DatasetUploadPage({ currency, onImportComplete }: DatasetUploadPageProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);
  const [fileName, setFileName] = useState<string>('');
  const [headers, setHeaders] = useState<string[]>([]);
  const [rawRows, setRawRows] = useState<Array<Record<string, unknown>>>([]);
  const [mapping, setMapping] = useState<Record<keyof SalesRecord, string>>({} as Record<keyof SalesRecord, string>);
  const [importMode, setImportMode] = useState<'replace' | 'append'>('replace');
  const [error, setError] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string>('');

  const handleFile = async (file: File) => {
    setError('');
    setSuccessMsg('');
    try {
      const parsed = await parseUploadedSpreadsheet(file);
      setFileName(file.name);
      setHeaders(parsed.headers);
      setRawRows(parsed.rows);
      setMapping(suggestColumnMapping(parsed.headers));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to parse the selected file.');
      setRawRows([]);
      setHeaders([]);
    }
  };

  const cleanedResult = useMemo<{ records: SalesRecord[]; summary: CleaningSummary } | null>(() => {
    if (!rawRows.length) return null;
    return cleanSalesDataset(rawRows, mapping);
  }, [rawRows, mapping]);

  const handleSaveToSqlite = async () => {
    if (!cleanedResult || cleanedResult.records.length === 0) {
      setError('No valid rows remain after cleaning. Check column mappings for Order_Date and Unit_Price.');
      return;
    }
    setSaving(true);
    setError('');
    setSuccessMsg('');
    try {
      await onImportComplete(cleanedResult.records, importMode);
      setSuccessMsg(
        `Persisted ${cleanedResult.records.length.toLocaleString()} cleaned records to SQLite (${
          importMode === 'replace' ? 'replaced existing table' : 'appended to existing records'
        }).`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save dataset to SQLite.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Upload Dropzone + Sample Download */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111C33]">
        <div className="flex flex-wrap items-start justify-between gap-4 mb-5">
          <div>
            <h2 className="font-display text-base font-semibold text-[#0F2544] dark:text-white">
              Upload Sales Dataset (CSV or Excel)
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              Drag and drop a .csv, .xlsx, or .xls file to preview columns, auto-map fields, detect missing values, deduplicate orders, and validate financial totals.
            </p>
          </div>
          <a
            href="/api/sample-csv"
            download="sample_sales.csv"
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 text-xs sm:text-sm font-medium text-[#0F2544] hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="h-4 w-4" />
            <span>Download Sample CSV (1,200 rows)</span>
          </a>
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            const dropped = e.dataTransfer.files?.[0];
            if (dropped) handleFile(dropped);
          }}
          className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors ${
            dragOver
              ? 'border-teal-600 bg-teal-50/50 dark:border-teal-400 dark:bg-teal-950/30'
              : 'border-slate-300 bg-slate-50/70 dark:border-slate-700 dark:bg-[#0B1324]'
          }`}
        >
          <Upload className="h-8 w-8 text-teal-600 dark:text-teal-400" />
          <p className="mt-3 text-sm font-medium text-[#0F2544] dark:text-white">
            {fileName ? `Loaded: ${fileName}` : 'Drop your CSV or Excel file here'}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Supports .csv, .xlsx, and .xls up to 25 MB
          </p>
          <input
            ref={inputRef}
            type="file"
            accept=".csv,.xlsx,.xls"
            aria-label="Upload CSV or Excel sales dataset"
            className="sr-only"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleFile(file);
            }}
          />
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="mt-4 inline-flex h-9 items-center gap-2 rounded-lg bg-[#0F2544] px-4 text-xs sm:text-sm font-medium text-white hover:bg-[#193863] dark:bg-teal-600 dark:hover:bg-teal-500 transition-colors"
          >
            <FileSpreadsheet className="h-4 w-4" />
            <span>Browse Files</span>
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs sm:text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
          >
            <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {successMsg && (
          <div
            role="status"
            className="mt-4 flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs sm:text-sm text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300"
          >
            <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}
      </div>

      {/* Column Mapping & Cleaning Summary */}
      {rawRows.length > 0 && cleanedResult && (
        <>
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111C33]">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-semibold text-[#0F2544] dark:text-white">
                  Column Mapping & Schema Validation
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  SalesIQ automatically matched source headers; adjust any column below before importing.
                </p>
              </div>
              <span className="font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
                {headers.length} source columns detected
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {REQUIRED_SCHEMA_COLUMNS.map((col) => (
                <div key={col}>
                  <label
                    htmlFor={`map-${col}`}
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                  >
                    {col}
                    {(col === 'Order_Date' || col === 'Unit_Price') && (
                      <span className="text-rose-600 ml-0.5">*</span>
                    )}
                  </label>
                  <select
                    id={`map-${col}`}
                    value={mapping[col] ?? ''}
                    onChange={(e) => setMapping({ ...mapping, [col]: e.target.value })}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-800 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-[#0B1324] dark:text-slate-100"
                  >
                    <option value="">(Auto-fill / Not Present)</option>
                    {headers.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </div>

          {/* Data Cleaning & Preprocessing Summary */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111C33]">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
              <div>
                <h3 className="font-display text-base font-semibold text-[#0F2544] dark:text-white">
                  Data Cleaning & Preprocessing Summary
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Real-time validation diagnostics prior to SQLite ingestion
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-[#0B1324]">
                  <button
                    type="button"
                    onClick={() => setImportMode('replace')}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      importMode === 'replace'
                        ? 'bg-white text-[#0F2544] shadow-xs dark:bg-[#16243E] dark:text-white'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
                    }`}
                  >
                    Replace Existing
                  </button>
                  <button
                    type="button"
                    onClick={() => setImportMode('append')}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      importMode === 'append'
                        ? 'bg-white text-[#0F2544] shadow-xs dark:bg-[#16243E] dark:text-white'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
                    }`}
                  >
                    Append Rows
                  </button>
                </div>

                <button
                  type="button"
                  disabled={saving || cleanedResult.records.length === 0}
                  onClick={handleSaveToSqlite}
                  className="inline-flex h-9 items-center rounded-lg bg-teal-600 px-4 text-xs sm:text-sm font-medium text-white hover:bg-teal-500 disabled:opacity-50 transition-colors whitespace-nowrap"
                >
                  {saving ? 'Saving to SQLite...' : `Import ${cleanedResult.records.length.toLocaleString()} Clean Records`}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {[
                { label: 'Raw Rows', val: cleanedResult.summary.rawRows },
                { label: 'Valid Clean Rows', val: cleanedResult.summary.cleanedRows },
                { label: 'Duplicates Removed', val: cleanedResult.summary.duplicatesRemoved },
                { label: 'Invalid Dropped', val: cleanedResult.summary.invalidRowsDropped },
                { label: 'Missing Imputed', val: cleanedResult.summary.missingValuesFilled },
                { label: 'Financials Recalc.', val: cleanedResult.summary.financialRecalculations },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-[#0B1324]"
                >
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">{stat.label}</p>
                  <p className="mt-1 font-mono-tabular text-lg font-semibold text-[#0F2544] dark:text-white">
                    {stat.val.toLocaleString()}
                  </p>
                </div>
              ))}
            </div>

            {Object.keys(cleanedResult.summary.missingByColumn).length > 0 && (
              <div className="mt-4 border-t border-slate-100 pt-3 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
                <span className="font-semibold text-[#0F2544] dark:text-white">
                  Missing values detected by column:{' '}
                </span>
                {Object.entries(cleanedResult.summary.missingByColumn)
                  .map(([col, cnt]) => `${col} (${cnt})`)
                  .join(' · ')}
              </div>
            )}
          </div>

          {/* Cleaned Dataset Preview */}
          <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111C33]">
            <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
              <h3 className="font-display text-sm sm:text-base font-semibold text-[#0F2544] dark:text-white">
                Cleaned Dataset Preview (First 10 Rows)
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-[#0D172B] dark:text-slate-400">
                    <th className="px-3 py-2.5">Order ID</th>
                    <th className="px-3 py-2.5">Date</th>
                    <th className="px-3 py-2.5">Customer</th>
                    <th className="px-3 py-2.5">Product</th>
                    <th className="px-3 py-2.5">Category</th>
                    <th className="px-3 py-2.5 text-right">Qty</th>
                    <th className="px-3 py-2.5 text-right">Discount</th>
                    <th className="px-3 py-2.5 text-right">Sales</th>
                    <th className="px-3 py-2.5 text-right">Profit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {cleanedResult.records.slice(0, 10).map((r) => (
                    <tr key={r.Order_ID}>
                      <td className="px-3 py-2 font-mono-tabular font-medium text-[#0F2544] dark:text-teal-300">
                        {r.Order_ID}
                      </td>
                      <td className="px-3 py-2 font-mono-tabular text-slate-600 dark:text-slate-400">
                        {r.Order_Date}
                      </td>
                      <td className="px-3 py-2 text-slate-800 dark:text-slate-200">{r.Customer_Name}</td>
                      <td className="px-3 py-2 text-slate-700 dark:text-slate-300">{r.Product_Name}</td>
                      <td className="px-3 py-2 text-slate-600 dark:text-slate-400">{r.Category}</td>
                      <td className="px-3 py-2 text-right font-mono-tabular">{r.Quantity}</td>
                      <td className="px-3 py-2 text-right font-mono-tabular">
                        {(r.Discount * 100).toFixed(0)}%
                      </td>
                      <td className="px-3 py-2 text-right font-mono-tabular font-medium">
                        {formatCurrency(r.Sales, currency)}
                      </td>
                      <td
                        className={`px-3 py-2 text-right font-mono-tabular font-medium ${
                          r.Profit < 0 ? 'text-rose-700 dark:text-rose-400' : 'text-emerald-700 dark:text-emerald-400'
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
        </>
      )}
    </div>
  );
}
