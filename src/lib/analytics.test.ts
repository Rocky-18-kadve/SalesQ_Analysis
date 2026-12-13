import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyGlobalFilters,
  aggregateTimeSeries,
  computeCustomerAnalytics,
  computeKpis,
  computeProductMetrics,
  safeDivide,
} from './analytics';
import {
  calculateFinancials,
  cleanSalesDataset,
  suggestColumnMapping,
  validateSingleRecord,
} from './dataCleaning';
import { runSalesForecast } from './forecasting';
import { generateDynamicInsights } from './insights';
import { INITIAL_FILTERS, SalesRecord } from './types';

function makeSampleRecord(overrides: Partial<SalesRecord> = {}): SalesRecord {
  const qty = overrides.Quantity ?? 2;
  const unit = overrides.Unit_Price ?? 10000;
  const cost = overrides.Cost_Price ?? 6500;
  const disc = overrides.Discount ?? 0.1;
  const { sales, profit } = calculateFinancials(qty, unit, cost, disc);
  return {
    Order_ID: 'ORD-2026-00001',
    Order_Date: '2026-01-15',
    Customer_ID: 'CUST-1001',
    Customer_Name: 'Aarav Sharma',
    Product_Name: 'AeroBook Pro 14 Laptop',
    Category: 'Technology',
    Sub_Category: 'Laptops',
    Quantity: qty,
    Unit_Price: unit,
    Cost_Price: cost,
    Discount: disc,
    Sales: sales,
    Profit: profit,
    City: 'Mumbai',
    State: 'Maharashtra',
    Region: 'West',
    Payment_Method: 'UPI',
    ...overrides,
  };
}

test('safeDivide guards division by zero cleanly', () => {
  assert.equal(safeDivide(500, 0), 0);
  assert.equal(safeDivide(500, Number.NaN), 0);
  assert.equal(safeDivide(500, 25), 20);
});

test('dataCleaning deduplicates, fills missing values, and enforces financial consistency', () => {
  const raw = [
    {
      invoice_id: 'ORD-100',
      date: '2026-02-10',
      customer: 'Meera Nair',
      product: 'Monitor',
      category: 'Technology',
      qty: '2',
      price: '25000',
      cost: '18000',
      discount: '10', // percentage auto-normalized to 0.10
      revenue: '1', // intentionally wrong -> must be recalculated
      profit: '0',
      city: '', // missing -> fallback
      region: 'South',
    },
    // Duplicate ID
    {
      invoice_id: 'ORD-100',
      date: '2026-02-10',
      qty: '2',
      price: '25000',
    },
    // Invalid date -> dropped
    {
      invoice_id: 'ORD-BAD',
      date: 'not-a-date',
      qty: '1',
      price: '5000',
    },
  ];

  const mapping = suggestColumnMapping(Object.keys(raw[0]));
  assert.equal(mapping.Order_ID, 'invoice_id');
  assert.equal(mapping.Order_Date, 'date');
  assert.equal(mapping.Unit_Price, 'price');

  const { records, summary } = cleanSalesDataset(raw, mapping);
  assert.equal(records.length, 1);
  assert.equal(summary.duplicatesRemoved, 1);
  assert.equal(summary.invalidRowsDropped, 1);
  assert.equal(summary.financialRecalculations, 1);
  assert.equal(records[0].Sales, 45000);
  assert.equal(records[0].Profit, 9000);
  assert.equal(records[0].City, 'Unknown City');
});

test('validateSingleRecord catches empty required fields and invalid numeric ranges', () => {
  const errors = validateSingleRecord({
    Order_ID: '',
    Order_Date: 'bad',
    Quantity: 0,
    Unit_Price: -10,
    Cost_Price: -5,
    Discount: 1.5,
  });
  assert.ok(errors.Order_ID);
  assert.ok(errors.Order_Date);
  assert.ok(errors.Quantity);
  assert.ok(errors.Unit_Price);
  assert.ok(errors.Cost_Price);
  assert.ok(errors.Discount);
});

test('KPI, filters, products, customers, and time series compute accurately', () => {
  const empty = computeKpis([]);
  assert.equal(empty.totalRevenue, 0);
  assert.equal(empty.profitMargin, 0);

  const r1 = makeSampleRecord({
    Order_ID: 'ORD-1',
    Order_Date: '2025-01-10',
    Customer_ID: 'C1',
    Region: 'West',
    Quantity: 1,
    Unit_Price: 10000,
    Cost_Price: 6000,
    Discount: 0,
  });
  const r2 = makeSampleRecord({
    Order_ID: 'ORD-2',
    Order_Date: '2025-02-15',
    Customer_ID: 'C1',
    Region: 'South',
    Product_Name: 'Loss SKU',
    Quantity: 2,
    Unit_Price: 10000,
    Cost_Price: 9000,
    Discount: 0.25, // Sales = 15000, Cost = 18000, Profit = -3000
  });

  const kpis = computeKpis([r1, r2]);
  assert.equal(kpis.totalRevenue, 25000);
  assert.equal(kpis.totalProfit, 1000);
  assert.equal(kpis.totalOrders, 2);
  assert.equal(kpis.revenueGrowth, 50);

  const westOnly = applyGlobalFilters([r1, r2], { ...INITIAL_FILTERS, region: 'West' });
  assert.equal(westOnly.length, 1);
  assert.equal(westOnly[0].Order_ID, 'ORD-1');

  const prods = computeProductMetrics([r1, r2]);
  const lossSku = prods.find((p) => p.productName === 'Loss SKU');
  assert.ok(lossSku);
  assert.equal(lossSku.isLossMaking, true);
  assert.equal(lossSku.profit, -3000);

  const cust = computeCustomerAnalytics([r1, r2]);
  assert.equal(cust.uniqueCustomers, 1);
  assert.equal(cust.returningCustomers, 1);

  const ts = aggregateTimeSeries([r1, r2], 'Monthly');
  assert.equal(ts.length, 2);
  assert.equal(ts[1].growthPct, 50);
});

test('ML forecasting handles insufficient data gracefully and produces valid metrics on 60+ days', () => {
  const tiny = runSalesForecast([makeSampleRecord()], 30);
  assert.equal(tiny.status, 'insufficient_data');
  assert.ok(tiny.message && tiny.message.includes('30'));

  // Build 90 days of synthetic upward-trending daily sales
  const series: SalesRecord[] = [];
  const start = Date.parse('2025-01-01T00:00:00Z');
  for (let i = 0; i < 90; i++) {
    const d = new Date(start + i * 86400000).toISOString().slice(0, 10);
    const price = 10000 + i * 150 + Math.round(1500 * Math.sin((2 * Math.PI * i) / 7));
    series.push(
      makeSampleRecord({
        Order_ID: `ORD-F-${i}`,
        Order_Date: d,
        Quantity: 1,
        Unit_Price: price,
        Cost_Price: Math.round(price * 0.7),
        Discount: 0,
      })
    );
  }

  const forecast = runSalesForecast(series, 60);
  assert.equal(forecast.status, 'ok');
  assert.equal(forecast.futureOnly.length, 60);
  assert.ok(forecast.trainSize > forecast.testSize);
  assert.ok(forecast.mae >= 0);
  assert.ok(forecast.rmse >= forecast.mae);
  assert.ok(forecast.projectedTotal > 0);
});

test('dynamic insights detect loss-making products and anomalies without hardcoded text', () => {
  const records: SalesRecord[] = [];
  for (let i = 1; i <= 20; i++) {
    records.push(
      makeSampleRecord({
        Order_ID: `ORD-I-${i}`,
        Order_Date: i <= 10 ? `2026-01-${String(i).padStart(2, '0')}` : `2026-02-${String(i - 10).padStart(2, '0')}`,
        Quantity: i === 20 ? 25 : 1, // Massive outlier on record 20
        Unit_Price: 10000,
        Cost_Price: i === 5 ? 12000 : 6500, // Loss on record 5
        Product_Name: i === 5 ? 'Clearance Printer' : 'AeroBook Pro 14',
        Discount: i === 5 ? 0.2 : 0.05,
        Region: i % 2 === 0 ? 'West' : 'North',
      })
    );
  }

  const insights = generateDynamicInsights(records, 'INR');
  assert.ok(insights.some((i) => i.id === 'loss-makers' && i.detail.includes('Clearance Printer')));
  assert.ok(insights.some((i) => i.id === 'anomaly-spike' && i.detail.includes('ORD-I-20')));
});
