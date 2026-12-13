export interface SalesRecord {
  Order_ID: string;
  Order_Date: string; // YYYY-MM-DD
  Customer_ID: string;
  Customer_Name: string;
  Product_Name: string;
  Category: string;
  Sub_Category: string;
  Quantity: number;
  Unit_Price: number;
  Cost_Price: number;
  Discount: number; // 0.0 to 0.95
  Sales: number;
  Profit: number;
  City: string;
  State: string;
  Region: string;
  Payment_Method: string;
}

export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP';
export type ThemeMode = 'light' | 'dark';

export type NavPageId =
  | 'overview'
  | 'upload'
  | 'management'
  | 'sales'
  | 'products'
  | 'customers'
  | 'regional'
  | 'pnl'
  | 'forecast'
  | 'insights'
  | 'reports'
  | 'settings';

export interface AppSettings {
  theme: ThemeMode;
  currency: CurrencyCode;
  monthly_target: number;
}

export interface GlobalFilters {
  startDate: string;
  endDate: string;
  year: string;
  month: string;
  product: string;
  category: string;
  subCategory: string;
  region: string;
  state: string;
  city: string;
  paymentMethod: string;
}

export const INITIAL_FILTERS: GlobalFilters = {
  startDate: '',
  endDate: '',
  year: 'All',
  month: 'All',
  product: 'All',
  category: 'All',
  subCategory: 'All',
  region: 'All',
  state: 'All',
  city: 'All',
  paymentMethod: 'All',
};

export interface KpiSummary {
  totalRevenue: number;
  totalProfit: number;
  totalCost: number;
  totalOrders: number;
  quantitySold: number;
  avgOrderValue: number;
  profitMargin: number;
  revenueGrowth: number;
  profitGrowth: number;
  ordersGrowth: number;
  quantityGrowth: number;
  aovGrowth: number;
  marginDelta: number;
}

export interface TimeSeriesPoint {
  period: string;
  label: string;
  sales: number;
  profit: number;
  cost: number;
  orders: number;
  quantity: number;
  growthPct: number;
  marginPct: number;
  target: number;
}

export interface ProductMetric {
  productName: string;
  category: string;
  subCategory: string;
  sales: number;
  profit: number;
  cost: number;
  quantity: number;
  orders: number;
  avgDiscount: number;
  marginPct: number;
  isLossMaking: boolean;
}

export interface CategoryMetric {
  name: string;
  sales: number;
  profit: number;
  cost: number;
  orders: number;
  quantity: number;
  marginPct: number;
  sharePct: number;
}

export interface CustomerMetric {
  customerId: string;
  customerName: string;
  revenue: number;
  profit: number;
  orders: number;
  quantity: number;
  avgOrderValue: number;
  lastOrderDate: string;
  firstOrderDate: string;
  type: 'New' | 'Returning';
  segment: 'Champions' | 'Loyal' | 'Potential' | 'At Risk';
  region: string;
}

export interface RegionalMetric {
  name: string;
  parent?: string;
  sales: number;
  profit: number;
  cost: number;
  orders: number;
  quantity: number;
  marginPct: number;
  sharePct: number;
}

export interface CleaningSummary {
  rawRows: number;
  cleanedRows: number;
  duplicatesRemoved: number;
  invalidRowsDropped: number;
  missingValuesFilled: number;
  financialRecalculations: number;
  missingByColumn: Record<string, number>;
}

export interface ForecastPoint {
  date: string;
  actual: number | null;
  smoothed: number | null;
  testPredicted: number | null;
  forecast: number | null;
  lowerBound: number | null;
  upperBound: number | null;
}

export interface ForecastResult {
  status: 'ok' | 'insufficient_data';
  message?: string;
  horizonDays: number;
  trainSize: number;
  testSize: number;
  mae: number;
  rmse: number;
  r2: number;
  projectedTotal: number;
  projectedDailyAvg: number;
  historicalDailyAvg: number;
  projectedChangePct: number;
  points: ForecastPoint[];
  futureOnly: Array<{
    date: string;
    predicted: number;
    lowerBound: number;
    upperBound: number;
  }>;
}

export interface InsightItem {
  id: string;
  category: string;
  severity: 'positive' | 'warning' | 'alert' | 'info';
  title: string;
  metricLabel: string;
  detail: string;
  recommendation: string;
}

export const REQUIRED_SCHEMA_COLUMNS: Array<keyof SalesRecord> = [
  'Order_ID',
  'Order_Date',
  'Customer_ID',
  'Customer_Name',
  'Product_Name',
  'Category',
  'Sub_Category',
  'Quantity',
  'Unit_Price',
  'Cost_Price',
  'Discount',
  'Sales',
  'Profit',
  'City',
  'State',
  'Region',
  'Payment_Method',
];
