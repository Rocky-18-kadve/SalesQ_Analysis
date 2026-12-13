import React from 'react';
import { RotateCcw } from 'lucide-react';
import { GlobalFilters, INITIAL_FILTERS } from '../lib/types';
import { formatMonthName } from '../lib/formatters';

interface FilterOptions {
  minDate: string;
  maxDate: string;
  years: string[];
  products: string[];
  categories: string[];
  subCategories: string[];
  regions: string[];
  states: string[];
  cities: string[];
  paymentMethods: string[];
}

interface GlobalFilterBarProps {
  filters: GlobalFilters;
  options: FilterOptions;
  activeCount: number;
  onChange: (next: GlobalFilters) => void;
}

export function GlobalFilterBar({ filters, options, activeCount, onChange }: GlobalFilterBarProps) {
  const update = (patch: Partial<GlobalFilters>) => onChange({ ...filters, ...patch });

  const selectClass =
    'h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-800 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20 dark:border-slate-700 dark:bg-[#0B1324] dark:text-slate-100';
  const labelClass = 'block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1';

  return (
    <section
      aria-label="Global dashboard filters"
      className="border-b border-slate-200 bg-white px-4 py-4 dark:border-slate-800 dark:bg-[#111C33] sm:px-6"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs text-slate-600 dark:text-slate-300">
          <span className="font-semibold text-[#0F2544] dark:text-white">Global Filter Scope</span>
          <span className="mx-2 text-slate-400" aria-hidden="true">
            ·
          </span>
          <span>
            {activeCount === 0
              ? 'All records included across every chart, table, and insight'
              : `${activeCount} active filter${activeCount > 1 ? 's' : ''} dynamically applied`}
          </span>
        </div>
        <button
          type="button"
          onClick={() => onChange(INITIAL_FILTERS)}
          disabled={activeCount === 0}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Reset Filters</span>
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
        <div>
          <label htmlFor="filter-start-date" className={labelClass}>
            Start Date
          </label>
          <input
            id="filter-start-date"
            type="date"
            value={filters.startDate}
            min={options.minDate}
            max={options.maxDate}
            onChange={(e) => update({ startDate: e.target.value })}
            className={selectClass}
          />
        </div>

        <div>
          <label htmlFor="filter-end-date" className={labelClass}>
            End Date
          </label>
          <input
            id="filter-end-date"
            type="date"
            value={filters.endDate}
            min={options.minDate}
            max={options.maxDate}
            onChange={(e) => update({ endDate: e.target.value })}
            className={selectClass}
          />
        </div>

        <div>
          <label htmlFor="filter-year" className={labelClass}>
            Year
          </label>
          <select
            id="filter-year"
            value={filters.year}
            onChange={(e) => update({ year: e.target.value })}
            className={selectClass}
          >
            <option value="All">All Years</option>
            {options.years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="filter-month" className={labelClass}>
            Month
          </label>
          <select
            id="filter-month"
            value={filters.month}
            onChange={(e) => update({ month: e.target.value })}
            className={selectClass}
          >
            <option value="All">All Months</option>
            {Array.from({ length: 12 }, (_, idx) => (
              <option key={idx + 1} value={String(idx + 1)}>
                {formatMonthName(idx + 1)}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="filter-category" className={labelClass}>
            Category
          </label>
          <select
            id="filter-category"
            value={filters.category}
            onChange={(e) => update({ category: e.target.value, subCategory: 'All', product: 'All' })}
            className={selectClass}
          >
            <option value="All">All Categories</option>
            {options.categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="filter-subcategory" className={labelClass}>
            Subcategory
          </label>
          <select
            id="filter-subcategory"
            value={filters.subCategory}
            onChange={(e) => update({ subCategory: e.target.value })}
            className={selectClass}
          >
            <option value="All">All Subcategories</option>
            {options.subCategories.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="filter-product" className={labelClass}>
            Product
          </label>
          <select
            id="filter-product"
            value={filters.product}
            onChange={(e) => update({ product: e.target.value })}
            className={selectClass}
          >
            <option value="All">All Products</option>
            {options.products.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="filter-region" className={labelClass}>
            Region
          </label>
          <select
            id="filter-region"
            value={filters.region}
            onChange={(e) => update({ region: e.target.value, state: 'All', city: 'All' })}
            className={selectClass}
          >
            <option value="All">All Regions</option>
            {options.regions.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="filter-state" className={labelClass}>
            State
          </label>
          <select
            id="filter-state"
            value={filters.state}
            onChange={(e) => update({ state: e.target.value, city: 'All' })}
            className={selectClass}
          >
            <option value="All">All States</option>
            {options.states.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="filter-city" className={labelClass}>
            City
          </label>
          <select
            id="filter-city"
            value={filters.city}
            onChange={(e) => update({ city: e.target.value })}
            className={selectClass}
          >
            <option value="All">All Cities</option>
            {options.cities.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="col-span-2 sm:col-span-1 xl:col-span-2">
          <label htmlFor="filter-payment" className={labelClass}>
            Payment Method
          </label>
          <select
            id="filter-payment"
            value={filters.paymentMethod}
            onChange={(e) => update({ paymentMethod: e.target.value })}
            className={selectClass}
          >
            <option value="All">All Payment Methods</option>
            {options.paymentMethods.map((pm) => (
              <option key={pm} value={pm}>
                {pm}
              </option>
            ))}
          </select>
        </div>
      </div>
    </section>
  );
}
