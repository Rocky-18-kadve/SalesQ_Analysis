import React, { useMemo, useState } from 'react';
import {
  Search,
  Plus,
  Pencil,
  Trash2,
  Download,
  ArrowUpDown,
  X,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { CurrencyCode, SalesRecord } from '../../lib/types';
import { calculateFinancials, validateSingleRecord } from '../../lib/dataCleaning';
import { formatCurrency } from '../../lib/formatters';
import { exportRecordsToCsv } from '../../lib/exportUtils';

interface DataManagementPageProps {
  records: SalesRecord[];
  currency: CurrencyCode;
  onAddRecord: (record: Omit<SalesRecord, 'Sales' | 'Profit'>) => Promise<void>;
  onUpdateRecord: (orderId: string, record: Omit<SalesRecord, 'Sales' | 'Profit'>) => Promise<void>;
  onDeleteRecord: (orderId: string) => Promise<void>;
}

type SortKey = 'Order_Date' | 'Order_ID' | 'Customer_Name' | 'Product_Name' | 'Sales' | 'Profit' | 'Quantity';

const EMPTY_FORM = {
  Order_ID: '',
  Order_Date: new Date().toISOString().slice(0, 10),
  Customer_ID: '',
  Customer_Name: '',
  Product_Name: '',
  Category: 'Technology',
  Sub_Category: 'Laptops',
  Quantity: '1',
  Unit_Price: '',
  Cost_Price: '',
  Discount: '0',
  City: 'Mumbai',
  State: 'Maharashtra',
  Region: 'West',
  Payment_Method: 'UPI',
};

export function DataManagementPage({
  records,
  currency,
  onAddRecord,
  onUpdateRecord,
  onDeleteRecord,
}: DataManagementPageProps) {
  const [search, setSearch] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('Order_Date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const [modalMode, setModalMode] = useState<'add' | 'edit' | null>(null);
  const [formState, setFormState] = useState(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  const filteredAndSorted = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = q
      ? records.filter(
          (r) =>
            r.Order_ID.toLowerCase().includes(q) ||
            r.Customer_Name.toLowerCase().includes(q) ||
            r.Customer_ID.toLowerCase().includes(q) ||
            r.Product_Name.toLowerCase().includes(q) ||
            r.City.toLowerCase().includes(q) ||
            r.State.toLowerCase().includes(q) ||
            r.Category.toLowerCase().includes(q)
        )
      : records;

    return [...list].sort((a, b) => {
      const av = a[sortKey];
      const bv = b[sortKey];
      const cmp =
        typeof av === 'number' && typeof bv === 'number'
          ? av - bv
          : String(av).localeCompare(String(bv));
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [records, search, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filteredAndSorted.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageSlice = filteredAndSorted.slice((safePage - 1) * pageSize, safePage * pageSize);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('desc');
    }
  };

  const openAddModal = () => {
    setFormState({
      ...EMPTY_FORM,
      Order_ID: `ORD-2026-${String(records.length + 101).padStart(5, '0')}`,
    });
    setFieldErrors({});
    setFormError('');
    setModalMode('add');
  };

  const openEditModal = (rec: SalesRecord) => {
    setFormState({
      Order_ID: rec.Order_ID,
      Order_Date: rec.Order_Date,
      Customer_ID: rec.Customer_ID,
      Customer_Name: rec.Customer_Name,
      Product_Name: rec.Product_Name,
      Category: rec.Category,
      Sub_Category: rec.Sub_Category,
      Quantity: String(rec.Quantity),
      Unit_Price: String(rec.Unit_Price),
      Cost_Price: String(rec.Cost_Price),
      Discount: String(Math.round(rec.Discount * 100)),
      City: rec.City,
      State: rec.State,
      Region: rec.Region,
      Payment_Method: rec.Payment_Method,
    });
    setFieldErrors({});
    setFormError('');
    setModalMode('edit');
  };

  const livePreview = useMemo(() => {
    const qty = Number(formState.Quantity) || 0;
    const up = Number(formState.Unit_Price) || 0;
    const cp = Number(formState.Cost_Price) || 0;
    const disc = (Number(formState.Discount) || 0) / 100;
    if (qty <= 0 || up <= 0) return { sales: 0, profit: 0 };
    return calculateFinancials(qty, up, cp, disc);
  }, [formState.Quantity, formState.Unit_Price, formState.Cost_Price, formState.Discount]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const payload = {
      Order_ID: formState.Order_ID.trim(),
      Order_Date: formState.Order_Date.trim(),
      Customer_ID: formState.Customer_ID.trim(),
      Customer_Name: formState.Customer_Name.trim(),
      Product_Name: formState.Product_Name.trim(),
      Category: formState.Category.trim(),
      Sub_Category: formState.Sub_Category.trim(),
      Quantity: Number(formState.Quantity),
      Unit_Price: Number(formState.Unit_Price),
      Cost_Price: Number(formState.Cost_Price),
      Discount: Number(formState.Discount) / 100,
      City: formState.City.trim(),
      State: formState.State.trim(),
      Region: formState.Region.trim(),
      Payment_Method: formState.Payment_Method.trim(),
    };

    const errs = validateSingleRecord(payload);
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      setFormError('Please resolve the highlighted validation errors before saving.');
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      if (modalMode === 'add') {
        await onAddRecord(payload);
      } else if (modalMode === 'edit') {
        await onUpdateRecord(payload.Order_ID, payload);
      }
      setModalMode(null);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save record.');
    } finally {
      setSubmitting(false);
    }
  };

  const confirmDelete = async (orderId: string) => {
    try {
      await onDeleteRecord(orderId);
      setPendingDeleteId(null);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to delete record.');
    }
  };

  const inputClass =
    'h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-[#0B1324] dark:text-slate-100';

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#111C33]">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search Order ID, Customer, Product, City..."
            aria-label="Search sales records"
            className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-[#0B1324] dark:text-slate-100"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => exportRecordsToCsv(filteredAndSorted, 'salesiq_cleaned_dataset.csv')}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs sm:text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <Download className="h-4 w-4" />
            <span>Download Cleaned CSV</span>
          </button>
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#0F2544] px-3.5 text-xs sm:text-sm font-medium text-white hover:bg-[#193863] dark:bg-teal-600 dark:hover:bg-teal-500 transition-colors whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>Add Record</span>
          </button>
        </div>
      </div>

      {/* Interactive SQLite Data Table */}
      <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111C33]">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-[#0D172B] dark:text-slate-400">
                {[
                  { key: 'Order_ID' as SortKey, label: 'Order ID', align: 'left' },
                  { key: 'Order_Date' as SortKey, label: 'Date', align: 'left' },
                  { key: 'Customer_Name' as SortKey, label: 'Customer', align: 'left' },
                  { key: 'Product_Name' as SortKey, label: 'Product', align: 'left' },
                  { key: 'Quantity' as SortKey, label: 'Qty', align: 'right' },
                  { key: 'Sales' as SortKey, label: 'Revenue', align: 'right' },
                  { key: 'Profit' as SortKey, label: 'Profit', align: 'right' },
                ].map((col) => (
                  <th key={col.key} className={`px-3.5 py-3 ${col.align === 'right' ? 'text-right' : ''}`}>
                    <button
                      type="button"
                      onClick={() => toggleSort(col.key)}
                      className={`inline-flex items-center gap-1 font-medium hover:text-[#0F2544] dark:hover:text-white ${
                        col.align === 'right' ? 'justify-end' : ''
                      }`}
                    >
                      <span>{col.label}</span>
                      <ArrowUpDown className="h-3 w-3 opacity-60" />
                    </button>
                  </th>
                ))}
                <th className="px-3.5 py-3">Location</th>
                <th className="px-3.5 py-3">Payment</th>
                <th className="px-3.5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {pageSlice.map((r) => (
                <tr key={r.Order_ID} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                  <td className="px-3.5 py-2.5 font-mono-tabular font-medium text-[#0F2544] dark:text-teal-300 whitespace-nowrap">
                    {r.Order_ID}
                  </td>
                  <td className="px-3.5 py-2.5 font-mono-tabular text-slate-600 dark:text-slate-400 whitespace-nowrap">
                    {r.Order_Date}
                  </td>
                  <td className="px-3.5 py-2.5 text-slate-800 dark:text-slate-200 whitespace-nowrap">
                    {r.Customer_Name}
                  </td>
                  <td className="px-3.5 py-2.5 text-slate-700 dark:text-slate-300 max-w-[200px] truncate">
                    {r.Product_Name}
                  </td>
                  <td className="px-3.5 py-2.5 text-right font-mono-tabular">{r.Quantity}</td>
                  <td className="px-3.5 py-2.5 text-right font-mono-tabular font-medium text-slate-900 dark:text-white whitespace-nowrap">
                    {formatCurrency(r.Sales, currency)}
                  </td>
                  <td
                    className={`px-3.5 py-2.5 text-right font-mono-tabular font-medium whitespace-nowrap ${
                      r.Profit < 0 ? 'text-rose-700 dark:text-rose-400' : 'text-emerald-700 dark:text-emerald-400'
                    }`}
                  >
                    {formatCurrency(r.Profit, currency)}
                  </td>
                  <td className="px-3.5 py-2.5 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                    {r.City}, {r.Region}
                  </td>
                  <td className="px-3.5 py-2.5 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                    {r.Payment_Method}
                  </td>
                  <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                    {pendingDeleteId === r.Order_ID ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => confirmDelete(r.Order_ID)}
                          className="rounded bg-rose-600 px-2 py-1 text-[11px] font-medium text-white hover:bg-rose-700"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingDeleteId(null)}
                          className="rounded border border-slate-300 px-2 py-1 text-[11px] text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditModal(r)}
                          aria-label={`Edit ${r.Order_ID}`}
                          className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#0F2544] dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingDeleteId(r.Order_ID)}
                          aria-label={`Delete ${r.Order_ID}`}
                          className="rounded-md p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-700 dark:text-slate-400 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
              {pageSlice.length === 0 && (
                <tr>
                  <td colSpan={10} className="px-4 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                    No records match your search query.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 px-4 py-3 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
          <span className="font-mono-tabular">
            Showing {filteredAndSorted.length === 0 ? 0 : (safePage - 1) * pageSize + 1}–
            {Math.min(safePage * pageSize, filteredAndSorted.length)} of{' '}
            {filteredAndSorted.length.toLocaleString()} records
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              aria-label="Previous page"
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-2.5 disabled:opacity-40 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              <span>Prev</span>
            </button>
            <span className="font-mono-tabular">
              Page {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              aria-label="Next page"
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-2.5 disabled:opacity-40 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
            >
              <span>Next</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Add / Edit Modal Dialog */}
      {modalMode && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="record-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-[#111C33]">
            <div className="mb-4 flex items-center justify-between">
              <h3 id="record-modal-title" className="font-display text-base font-semibold text-[#0F2544] dark:text-white">
                {modalMode === 'add' ? 'Add Sales Record (SQLite)' : `Edit Order ${formState.Order_ID}`}
              </h3>
              <button
                type="button"
                onClick={() => setModalMode(null)}
                aria-label="Close modal"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {formError && (
              <div
                role="alert"
                className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
              >
                {formError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <label htmlFor="rec-order-id" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Order ID *
                  </label>
                  <input
                    id="rec-order-id"
                    value={formState.Order_ID}
                    disabled={modalMode === 'edit'}
                    onChange={(e) => setFormState({ ...formState, Order_ID: e.target.value })}
                    className={`${inputClass} disabled:opacity-60`}
                  />
                  {fieldErrors.Order_ID && <p className="mt-1 text-[11px] text-rose-600">{fieldErrors.Order_ID}</p>}
                </div>

                <div>
                  <label htmlFor="rec-order-date" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Order Date *
                  </label>
                  <input
                    id="rec-order-date"
                    type="date"
                    value={formState.Order_Date}
                    onChange={(e) => setFormState({ ...formState, Order_Date: e.target.value })}
                    className={inputClass}
                  />
                  {fieldErrors.Order_Date && <p className="mt-1 text-[11px] text-rose-600">{fieldErrors.Order_Date}</p>}
                </div>

                <div>
                  <label htmlFor="rec-customer-id" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Customer ID *
                  </label>
                  <input
                    id="rec-customer-id"
                    value={formState.Customer_ID}
                    placeholder="CUST-1501"
                    onChange={(e) => setFormState({ ...formState, Customer_ID: e.target.value })}
                    className={inputClass}
                  />
                  {fieldErrors.Customer_ID && <p className="mt-1 text-[11px] text-rose-600">{fieldErrors.Customer_ID}</p>}
                </div>

                <div>
                  <label htmlFor="rec-customer-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Customer Name *
                  </label>
                  <input
                    id="rec-customer-name"
                    value={formState.Customer_Name}
                    placeholder="Ananya Sharma"
                    onChange={(e) => setFormState({ ...formState, Customer_Name: e.target.value })}
                    className={inputClass}
                  />
                  {fieldErrors.Customer_Name && <p className="mt-1 text-[11px] text-rose-600">{fieldErrors.Customer_Name}</p>}
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="rec-product-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Product Name *
                  </label>
                  <input
                    id="rec-product-name"
                    value={formState.Product_Name}
                    placeholder="AeroBook Pro 14 Laptop"
                    onChange={(e) => setFormState({ ...formState, Product_Name: e.target.value })}
                    className={inputClass}
                  />
                  {fieldErrors.Product_Name && <p className="mt-1 text-[11px] text-rose-600">{fieldErrors.Product_Name}</p>}
                </div>

                <div>
                  <label htmlFor="rec-category" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Category *
                  </label>
                  <select
                    id="rec-category"
                    value={formState.Category}
                    onChange={(e) => setFormState({ ...formState, Category: e.target.value })}
                    className={inputClass}
                  >
                    <option value="Technology">Technology</option>
                    <option value="Furniture">Furniture</option>
                    <option value="Office Supplies">Office Supplies</option>
                    <option value="Home & Appliances">Home & Appliances</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="rec-subcategory" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Subcategory *
                  </label>
                  <input
                    id="rec-subcategory"
                    value={formState.Sub_Category}
                    onChange={(e) => setFormState({ ...formState, Sub_Category: e.target.value })}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label htmlFor="rec-payment" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Payment Method *
                  </label>
                  <select
                    id="rec-payment"
                    value={formState.Payment_Method}
                    onChange={(e) => setFormState({ ...formState, Payment_Method: e.target.value })}
                    className={inputClass}
                  >
                    <option value="UPI">UPI</option>
                    <option value="Credit Card">Credit Card</option>
                    <option value="Debit Card">Debit Card</option>
                    <option value="Net Banking">Net Banking</option>
                    <option value="Cash on Delivery">Cash on Delivery</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="rec-qty" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Quantity *
                  </label>
                  <input
                    id="rec-qty"
                    type="number"
                    min="1"
                    value={formState.Quantity}
                    onChange={(e) => setFormState({ ...formState, Quantity: e.target.value })}
                    className={inputClass}
                  />
                  {fieldErrors.Quantity && <p className="mt-1 text-[11px] text-rose-600">{fieldErrors.Quantity}</p>}
                </div>

                <div>
                  <label htmlFor="rec-unit-price" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Unit Price (INR) *
                  </label>
                  <input
                    id="rec-unit-price"
                    type="number"
                    step="0.01"
                    value={formState.Unit_Price}
                    onChange={(e) => setFormState({ ...formState, Unit_Price: e.target.value })}
                    className={inputClass}
                  />
                  {fieldErrors.Unit_Price && <p className="mt-1 text-[11px] text-rose-600">{fieldErrors.Unit_Price}</p>}
                </div>

                <div>
                  <label htmlFor="rec-cost-price" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Cost Price (INR) *
                  </label>
                  <input
                    id="rec-cost-price"
                    type="number"
                    step="0.01"
                    value={formState.Cost_Price}
                    onChange={(e) => setFormState({ ...formState, Cost_Price: e.target.value })}
                    className={inputClass}
                  />
                  {fieldErrors.Cost_Price && <p className="mt-1 text-[11px] text-rose-600">{fieldErrors.Cost_Price}</p>}
                </div>

                <div>
                  <label htmlFor="rec-discount" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Discount (%)
                  </label>
                  <input
                    id="rec-discount"
                    type="number"
                    min="0"
                    max="95"
                    step="1"
                    value={formState.Discount}
                    onChange={(e) => setFormState({ ...formState, Discount: e.target.value })}
                    className={inputClass}
                  />
                  {fieldErrors.Discount && <p className="mt-1 text-[11px] text-rose-600">{fieldErrors.Discount}</p>}
                </div>

                <div>
                  <label htmlFor="rec-region" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Region *
                  </label>
                  <select
                    id="rec-region"
                    value={formState.Region}
                    onChange={(e) => setFormState({ ...formState, Region: e.target.value })}
                    className={inputClass}
                  >
                    <option value="West">West</option>
                    <option value="South">South</option>
                    <option value="North">North</option>
                    <option value="East">East</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="rec-state" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    State *
                  </label>
                  <input
                    id="rec-state"
                    value={formState.State}
                    onChange={(e) => setFormState({ ...formState, State: e.target.value })}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label htmlFor="rec-city" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    City *
                  </label>
                  <input
                    id="rec-city"
                    value={formState.City}
                    onChange={(e) => setFormState({ ...formState, City: e.target.value })}
                    className={inputClass}
                  />
                </div>
              </div>

              {/* Live Auto-calculated Financial Consistency Banner */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-xs dark:border-slate-700 dark:bg-[#0B1324]">
                <span className="text-slate-600 dark:text-slate-400">
                  Auto-calculated financial totals (INR base):
                </span>
                <span className="font-mono-tabular font-semibold text-[#0F2544] dark:text-white">
                  Sales: {formatCurrency(livePreview.sales, currency)} · Profit:{' '}
                  <span
                    className={
                      livePreview.profit < 0
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-emerald-700 dark:text-emerald-400'
                    }
                  >
                    {formatCurrency(livePreview.profit, currency)}
                  </span>
                </span>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalMode(null)}
                  className="h-9 rounded-lg border border-slate-200 px-4 text-xs sm:text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="h-9 rounded-lg bg-[#0F2544] px-4 text-xs sm:text-sm font-medium text-white hover:bg-[#193863] disabled:opacity-50 dark:bg-teal-600 dark:hover:bg-teal-500"
                >
                  {submitting ? 'Saving...' : modalMode === 'add' ? 'Save Record' : 'Update Record'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
