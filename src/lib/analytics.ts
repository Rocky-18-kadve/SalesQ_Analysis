import {
  CategoryMetric,
  CustomerMetric,
  GlobalFilters,
  KpiSummary,
  ProductMetric,
  RegionalMetric,
  SalesRecord,
  TimeSeriesPoint,
} from './types';
import { formatMonthName } from './formatters';

export function safeDivide(numerator: number, denominator: number): number {
  if (!denominator || !Number.isFinite(denominator)) return 0;
  return numerator / denominator;
}

export function applyGlobalFilters(records: SalesRecord[], filters: GlobalFilters): SalesRecord[] {
  if (!records.length) return [];
  return records.filter((r) => {
    if (filters.startDate && r.Order_Date < filters.startDate) return false;
    if (filters.endDate && r.Order_Date > filters.endDate) return false;
    if (filters.year !== 'All' && r.Order_Date.slice(0, 4) !== filters.year) return false;
    if (filters.month !== 'All' && String(Number(r.Order_Date.slice(5, 7))) !== filters.month) return false;
    if (filters.product !== 'All' && r.Product_Name !== filters.product) return false;
    if (filters.category !== 'All' && r.Category !== filters.category) return false;
    if (filters.subCategory !== 'All' && r.Sub_Category !== filters.subCategory) return false;
    if (filters.region !== 'All' && r.Region !== filters.region) return false;
    if (filters.state !== 'All' && r.State !== filters.state) return false;
    if (filters.city !== 'All' && r.City !== filters.city) return false;
    if (filters.paymentMethod !== 'All' && r.Payment_Method !== filters.paymentMethod) return false;
    return true;
  });
}

export function extractFilterOptions(records: SalesRecord[]) {
  const uniq = (arr: string[]) => Array.from(new Set(arr.filter(Boolean))).sort();
  const dates = records.map((r) => r.Order_Date).filter(Boolean).sort();
  return {
    minDate: dates[0] ?? '',
    maxDate: dates[dates.length - 1] ?? '',
    years: uniq(records.map((r) => r.Order_Date.slice(0, 4))),
    products: uniq(records.map((r) => r.Product_Name)),
    categories: uniq(records.map((r) => r.Category)),
    subCategories: uniq(records.map((r) => r.Sub_Category)),
    regions: uniq(records.map((r) => r.Region)),
    states: uniq(records.map((r) => r.State)),
    cities: uniq(records.map((r) => r.City)),
    paymentMethods: uniq(records.map((r) => r.Payment_Method)),
  };
}

export function countActiveFilters(filters: GlobalFilters): number {
  let count = 0;
  if (filters.startDate) count++;
  if (filters.endDate) count++;
  if (filters.year !== 'All') count++;
  if (filters.month !== 'All') count++;
  if (filters.product !== 'All') count++;
  if (filters.category !== 'All') count++;
  if (filters.subCategory !== 'All') count++;
  if (filters.region !== 'All') count++;
  if (filters.state !== 'All') count++;
  if (filters.city !== 'All') count++;
  if (filters.paymentMethod !== 'All') count++;
  return count;
}

export function computeKpis(records: SalesRecord[]): KpiSummary {
  if (!records.length) {
    return {
      totalRevenue: 0,
      totalProfit: 0,
      totalCost: 0,
      totalOrders: 0,
      quantitySold: 0,
      avgOrderValue: 0,
      profitMargin: 0,
      revenueGrowth: 0,
      profitGrowth: 0,
      ordersGrowth: 0,
      quantityGrowth: 0,
      aovGrowth: 0,
      marginDelta: 0,
    };
  }

  const sorted = [...records].sort((a, b) => a.Order_Date.localeCompare(b.Order_Date));
  let totalRevenue = 0;
  let totalProfit = 0;
  let totalCost = 0;
  let quantitySold = 0;

  for (const r of sorted) {
    totalRevenue += r.Sales;
    totalProfit += r.Profit;
    totalCost += r.Quantity * r.Cost_Price;
    quantitySold += r.Quantity;
  }

  const totalOrders = sorted.length;
  const avgOrderValue = safeDivide(totalRevenue, totalOrders);
  const profitMargin = safeDivide(totalProfit, totalRevenue) * 100;

  // Chronological date-midpoint split comparing second half of timeframe vs first half
  const firstMs = Date.parse(`${sorted[0].Order_Date}T00:00:00Z`);
  const lastMs = Date.parse(`${sorted[sorted.length - 1].Order_Date}T00:00:00Z`);
  const midMs = (firstMs + lastMs) / 2;

  let firstHalf: SalesRecord[];
  let secondHalf: SalesRecord[];
  if (lastMs > firstMs) {
    firstHalf = sorted.filter((r) => Date.parse(`${r.Order_Date}T00:00:00Z`) <= midMs);
    secondHalf = sorted.filter((r) => Date.parse(`${r.Order_Date}T00:00:00Z`) > midMs);
  } else {
    const mid = Math.floor(totalOrders / 2);
    firstHalf = sorted.slice(0, mid);
    secondHalf = sorted.slice(mid);
  }

  const sumHalf = (list: SalesRecord[]) => {
    let rev = 0;
    let prof = 0;
    let qty = 0;
    for (const r of list) {
      rev += r.Sales;
      prof += r.Profit;
      qty += r.Quantity;
    }
    const orders = list.length;
    return {
      rev,
      prof,
      qty,
      orders,
      aov: safeDivide(rev, orders),
      margin: safeDivide(prof, rev) * 100,
    };
  };

  const prev = sumHalf(firstHalf);
  const curr = sumHalf(secondHalf);

  const pctChange = (c: number, p: number) =>
    p !== 0 ? safeDivide(c - p, Math.abs(p)) * 100 : 0;

  return {
    totalRevenue: Math.round(totalRevenue * 100) / 100,
    totalProfit: Math.round(totalProfit * 100) / 100,
    totalCost: Math.round(totalCost * 100) / 100,
    totalOrders,
    quantitySold,
    avgOrderValue: Math.round(avgOrderValue * 100) / 100,
    profitMargin: Math.round(profitMargin * 100) / 100,
    revenueGrowth: Math.round(pctChange(curr.rev, prev.rev) * 10) / 10,
    profitGrowth: Math.round(pctChange(curr.prof, prev.prof) * 10) / 10,
    ordersGrowth: Math.round(pctChange(curr.orders, prev.orders) * 10) / 10,
    quantityGrowth: Math.round(pctChange(curr.qty, prev.qty) * 10) / 10,
    aovGrowth: Math.round(pctChange(curr.aov, prev.aov) * 10) / 10,
    marginDelta: Math.round((curr.margin - prev.margin) * 10) / 10,
  };
}

export type TimeGranularity = 'Daily' | 'Weekly' | 'Monthly' | 'Quarterly' | 'Yearly';

function getWeekKey(dateStr: string): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() - day + 1); // Monday of that week
  return d.toISOString().slice(0, 10);
}

export function aggregateTimeSeries(
  records: SalesRecord[],
  granularity: TimeGranularity,
  monthlyTargetInr = 3500000
): TimeSeriesPoint[] {
  if (!records.length) return [];

  const buckets = new Map<
    string,
    { label: string; sales: number; profit: number; cost: number; orders: number; quantity: number }
  >();

  for (const r of records) {
    const year = r.Order_Date.slice(0, 4);
    const month = Number(r.Order_Date.slice(5, 7));
    let key: string;
    let label: string;

    if (granularity === 'Daily') {
      key = r.Order_Date;
      label = r.Order_Date;
    } else if (granularity === 'Weekly') {
      key = getWeekKey(r.Order_Date);
      label = `Wk ${key.slice(5)}`;
    } else if (granularity === 'Monthly') {
      key = r.Order_Date.slice(0, 7);
      label = `${formatMonthName(month)} ${year.slice(2)}`;
    } else if (granularity === 'Quarterly') {
      const q = Math.ceil(month / 3);
      key = `${year}-Q${q}`;
      label = `Q${q} ${year}`;
    } else {
      key = year;
      label = year;
    }

    const existing = buckets.get(key) ?? { label, sales: 0, profit: 0, cost: 0, orders: 0, quantity: 0 };
    existing.sales += r.Sales;
    existing.profit += r.Profit;
    existing.cost += r.Quantity * r.Cost_Price;
    existing.orders += 1;
    existing.quantity += r.Quantity;
    buckets.set(key, existing);
  }

  const targetScale: Record<TimeGranularity, number> = {
    Daily: monthlyTargetInr / 30,
    Weekly: monthlyTargetInr / 4.33,
    Monthly: monthlyTargetInr,
    Quarterly: monthlyTargetInr * 3,
    Yearly: monthlyTargetInr * 12,
  };

  const targetVal = Math.round(targetScale[granularity]);
  const sortedKeys = Array.from(buckets.keys()).sort();

  return sortedKeys.map((key, idx) => {
    const cur = buckets.get(key)!;
    const prev = idx > 0 ? buckets.get(sortedKeys[idx - 1])! : null;
    const growthPct = prev && prev.sales > 0 ? ((cur.sales - prev.sales) / prev.sales) * 100 : 0;
    return {
      period: key,
      label: cur.label,
      sales: Math.round(cur.sales * 100) / 100,
      profit: Math.round(cur.profit * 100) / 100,
      cost: Math.round(cur.cost * 100) / 100,
      orders: cur.orders,
      quantity: cur.quantity,
      growthPct: Math.round(growthPct * 10) / 10,
      marginPct: Math.round(safeDivide(cur.profit, cur.sales) * 1000) / 10,
      target: targetVal,
    };
  });
}

export function computeSeasonalPattern(records: SalesRecord[]) {
  const byMonth = Array.from({ length: 12 }, (_, idx) => ({
    monthIndex: idx + 1,
    month: formatMonthName(idx + 1),
    sales: 0,
    profit: 0,
    orders: 0,
    yearsPresent: new Set<string>(),
  }));

  for (const r of records) {
    const m = Number(r.Order_Date.slice(5, 7)) - 1;
    if (m >= 0 && m < 12) {
      byMonth[m].sales += r.Sales;
      byMonth[m].profit += r.Profit;
      byMonth[m].orders += 1;
      byMonth[m].yearsPresent.add(r.Order_Date.slice(0, 4));
    }
  }

  return byMonth.map((m) => {
    const divisor = Math.max(1, m.yearsPresent.size);
    return {
      month: m.month,
      avgSales: Math.round(m.sales / divisor),
      avgProfit: Math.round(m.profit / divisor),
      totalSales: Math.round(m.sales),
      orders: m.orders,
    };
  });
}

export function computeProductMetrics(records: SalesRecord[]): ProductMetric[] {
  const map = new Map<
    string,
    {
      productName: string;
      category: string;
      subCategory: string;
      sales: number;
      profit: number;
      cost: number;
      quantity: number;
      orders: number;
      discountSum: number;
    }
  >();

  for (const r of records) {
    const cur = map.get(r.Product_Name) ?? {
      productName: r.Product_Name,
      category: r.Category,
      subCategory: r.Sub_Category,
      sales: 0,
      profit: 0,
      cost: 0,
      quantity: 0,
      orders: 0,
      discountSum: 0,
    };
    cur.sales += r.Sales;
    cur.profit += r.Profit;
    cur.cost += r.Quantity * r.Cost_Price;
    cur.quantity += r.Quantity;
    cur.orders += 1;
    cur.discountSum += r.Discount;
    map.set(r.Product_Name, cur);
  }

  return Array.from(map.values())
    .map((p) => ({
      productName: p.productName,
      category: p.category,
      subCategory: p.subCategory,
      sales: Math.round(p.sales * 100) / 100,
      profit: Math.round(p.profit * 100) / 100,
      cost: Math.round(p.cost * 100) / 100,
      quantity: p.quantity,
      orders: p.orders,
      avgDiscount: Math.round(safeDivide(p.discountSum, p.orders) * 1000) / 10,
      marginPct: Math.round(safeDivide(p.profit, p.sales) * 1000) / 10,
      isLossMaking: p.profit < 0,
    }))
    .sort((a, b) => b.sales - a.sales);
}

export function computeCategoryMetrics(
  records: SalesRecord[],
  groupBy: 'Category' | 'Sub_Category' | 'Payment_Method' = 'Category'
): CategoryMetric[] {
  const totalSales = records.reduce((s, r) => s + r.Sales, 0);
  const map = new Map<string, { sales: number; profit: number; cost: number; orders: number; quantity: number }>();

  for (const r of records) {
    const key = r[groupBy];
    const cur = map.get(key) ?? { sales: 0, profit: 0, cost: 0, orders: 0, quantity: 0 };
    cur.sales += r.Sales;
    cur.profit += r.Profit;
    cur.cost += r.Quantity * r.Cost_Price;
    cur.orders += 1;
    cur.quantity += r.Quantity;
    map.set(key, cur);
  }

  return Array.from(map.entries())
    .map(([name, m]) => ({
      name,
      sales: Math.round(m.sales * 100) / 100,
      profit: Math.round(m.profit * 100) / 100,
      cost: Math.round(m.cost * 100) / 100,
      orders: m.orders,
      quantity: m.quantity,
      marginPct: Math.round(safeDivide(m.profit, m.sales) * 1000) / 10,
      sharePct: Math.round(safeDivide(m.sales, totalSales) * 1000) / 10,
    }))
    .sort((a, b) => b.sales - a.sales);
}

export function computeCustomerAnalytics(records: SalesRecord[]) {
  if (!records.length) {
    return {
      uniqueCustomers: 0,
      newCustomers: 0,
      returningCustomers: 0,
      repeatRate: 0,
      avgCustomerSpend: 0,
      avgFrequency: 0,
      customers: [] as CustomerMetric[],
      segmentBreakdown: [] as Array<{ segment: string; count: number; revenue: number }>,
      frequencyDistribution: [] as Array<{ bucket: string; count: number }>,
    };
  }

  const map = new Map<
    string,
    {
      customerId: string;
      customerName: string;
      revenue: number;
      profit: number;
      orders: number;
      quantity: number;
      firstOrderDate: string;
      lastOrderDate: string;
      region: string;
    }
  >();

  for (const r of records) {
    const cur = map.get(r.Customer_ID) ?? {
      customerId: r.Customer_ID,
      customerName: r.Customer_Name,
      revenue: 0,
      profit: 0,
      orders: 0,
      quantity: 0,
      firstOrderDate: r.Order_Date,
      lastOrderDate: r.Order_Date,
      region: r.Region,
    };
    cur.revenue += r.Sales;
    cur.profit += r.Profit;
    cur.orders += 1;
    cur.quantity += r.Quantity;
    if (r.Order_Date < cur.firstOrderDate) cur.firstOrderDate = r.Order_Date;
    if (r.Order_Date > cur.lastOrderDate) cur.lastOrderDate = r.Order_Date;
    map.set(r.Customer_ID, cur);
  }

  const rawList = Array.from(map.values()).sort((a, b) => b.revenue - a.revenue);
  const revSorted = [...rawList].map((c) => c.revenue).sort((a, b) => a - b);
  const p75 = revSorted[Math.floor(revSorted.length * 0.75)] ?? 0;
  const p45 = revSorted[Math.floor(revSorted.length * 0.45)] ?? 0;

  const customers: CustomerMetric[] = rawList.map((c) => {
    const type: 'New' | 'Returning' = c.orders > 1 ? 'Returning' : 'New';
    let segment: CustomerMetric['segment'];
    if (c.revenue >= p75 && c.orders >= 4) segment = 'Champions';
    else if (c.revenue >= p45 && c.orders >= 2) segment = 'Loyal';
    else if (c.orders >= 2) segment = 'Potential';
    else segment = 'At Risk';

    return {
      customerId: c.customerId,
      customerName: c.customerName,
      revenue: Math.round(c.revenue * 100) / 100,
      profit: Math.round(c.profit * 100) / 100,
      orders: c.orders,
      quantity: c.quantity,
      avgOrderValue: Math.round(safeDivide(c.revenue, c.orders) * 100) / 100,
      firstOrderDate: c.firstOrderDate,
      lastOrderDate: c.lastOrderDate,
      type,
      segment,
      region: c.region,
    };
  });

  const newCustomers = customers.filter((c) => c.type === 'New').length;
  const returningCustomers = customers.length - newCustomers;
  const totalRev = customers.reduce((s, c) => s + c.revenue, 0);
  const totalOrders = customers.reduce((s, c) => s + c.orders, 0);

  const segMap = new Map<string, { count: number; revenue: number }>();
  for (const seg of ['Champions', 'Loyal', 'Potential', 'At Risk']) {
    segMap.set(seg, { count: 0, revenue: 0 });
  }
  for (const c of customers) {
    const entry = segMap.get(c.segment)!;
    entry.count++;
    entry.revenue += c.revenue;
  }

  const freqBuckets = [
    { bucket: '1 Order', min: 1, max: 1 },
    { bucket: '2–3 Orders', min: 2, max: 3 },
    { bucket: '4–6 Orders', min: 4, max: 6 },
    { bucket: '7–10 Orders', min: 7, max: 10 },
    { bucket: '11+ Orders', min: 11, max: Infinity },
  ];

  const frequencyDistribution = freqBuckets.map((b) => ({
    bucket: b.bucket,
    count: customers.filter((c) => c.orders >= b.min && c.orders <= b.max).length,
  }));

  return {
    uniqueCustomers: customers.length,
    newCustomers,
    returningCustomers,
    repeatRate: Math.round(safeDivide(returningCustomers, customers.length) * 1000) / 10,
    avgCustomerSpend: Math.round(safeDivide(totalRev, customers.length) * 100) / 100,
    avgFrequency: Math.round(safeDivide(totalOrders, customers.length) * 100) / 100,
    customers,
    segmentBreakdown: Array.from(segMap.entries()).map(([segment, v]) => ({
      segment,
      count: v.count,
      revenue: Math.round(v.revenue),
    })),
    frequencyDistribution,
  };
}

export function computeRegionalMetrics(
  records: SalesRecord[],
  level: 'Region' | 'State' | 'City'
): RegionalMetric[] {
  const totalSales = records.reduce((s, r) => s + r.Sales, 0);
  const map = new Map<
    string,
    { parent?: string; sales: number; profit: number; cost: number; orders: number; quantity: number }
  >();

  for (const r of records) {
    const key = r[level];
    const parent = level === 'State' ? r.Region : level === 'City' ? r.State : undefined;
    const cur = map.get(key) ?? { parent, sales: 0, profit: 0, cost: 0, orders: 0, quantity: 0 };
    cur.sales += r.Sales;
    cur.profit += r.Profit;
    cur.cost += r.Quantity * r.Cost_Price;
    cur.orders += 1;
    cur.quantity += r.Quantity;
    map.set(key, cur);
  }

  return Array.from(map.entries())
    .map(([name, m]) => ({
      name,
      parent: m.parent,
      sales: Math.round(m.sales * 100) / 100,
      profit: Math.round(m.profit * 100) / 100,
      cost: Math.round(m.cost * 100) / 100,
      orders: m.orders,
      quantity: m.quantity,
      marginPct: Math.round(safeDivide(m.profit, m.sales) * 1000) / 10,
      sharePct: Math.round(safeDivide(m.sales, totalSales) * 1000) / 10,
    }))
    .sort((a, b) => b.sales - a.sales);
}
