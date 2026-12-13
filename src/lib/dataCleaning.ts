import { CleaningSummary, REQUIRED_SCHEMA_COLUMNS, SalesRecord } from './types';

const COLUMN_ALIASES: Record<keyof SalesRecord, string[]> = {
  Order_ID: ['order_id', 'order id', 'orderid', 'invoice_id', 'invoice', 'id'],
  Order_Date: ['order_date', 'order date', 'date', 'transaction_date', 'orderdate'],
  Customer_ID: ['customer_id', 'customer id', 'cust_id', 'client_id'],
  Customer_Name: ['customer_name', 'customer name', 'customer', 'client_name', 'client'],
  Product_Name: ['product_name', 'product name', 'product', 'item_name', 'item'],
  Category: ['category', 'product_category', 'department'],
  Sub_Category: ['sub_category', 'sub category', 'subcategory', 'sub-category'],
  Quantity: ['quantity', 'qty', 'units', 'units_sold'],
  Unit_Price: ['unit_price', 'unit price', 'price', 'selling_price', 'rate'],
  Cost_Price: ['cost_price', 'cost price', 'cost', 'unit_cost'],
  Discount: ['discount', 'discount_rate', 'disc'],
  Sales: ['sales', 'revenue', 'total_sales', 'amount', 'net_sales'],
  Profit: ['profit', 'net_profit', 'margin_amount'],
  City: ['city', 'town', 'location'],
  State: ['state', 'province'],
  Region: ['region', 'zone', 'territory'],
  Payment_Method: ['payment_method', 'payment method', 'payment', 'pay_mode', 'mode'],
};

export function suggestColumnMapping(sourceColumns: string[]): Record<keyof SalesRecord, string> {
  const normalizedMap = new Map<string, string>();
  for (const col of sourceColumns) {
    normalizedMap.set(col.trim().toLowerCase().replace(/-/g, '_'), col);
  }

  const mapping = {} as Record<keyof SalesRecord, string>;
  for (const target of REQUIRED_SCHEMA_COLUMNS) {
    if (sourceColumns.includes(target)) {
      mapping[target] = target;
      continue;
    }
    let matched = '';
    for (const alias of COLUMN_ALIASES[target]) {
      const found = normalizedMap.get(alias);
      if (found) {
        matched = found;
        break;
      }
    }
    mapping[target] = matched;
  }
  return mapping;
}

export function parseIsoDate(raw: unknown): string | null {
  if (raw == null) return null;
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    return raw.toISOString().slice(0, 10);
  }
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 25000 && raw < 60000) {
    // Excel serial date
    const utcDays = Math.floor(raw - 25569);
    const d = new Date(utcDays * 86400 * 1000);
    if (!Number.isNaN(d.getTime())) return d.toISOString().slice(0, 10);
  }
  const str = String(raw).trim();
  if (!str || ['nan', 'nat', 'none', 'null', 'na'].includes(str.toLowerCase())) return null;

  // YYYY-MM-DD or YYYY/MM/DD
  const isoMatch = str.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (isoMatch) {
    const y = Number(isoMatch[1]);
    const m = Number(isoMatch[2]);
    const d = Number(isoMatch[3]);
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }

  // DD-MM-YYYY or DD/MM/YYYY
  const dmyMatch = str.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (dmyMatch) {
    const first = Number(dmyMatch[1]);
    const second = Number(dmyMatch[2]);
    const y = Number(dmyMatch[3]);
    // Assume DD-MM-YYYY unless second > 12 (MM-DD-YYYY)
    const d = second > 12 ? second : first;
    const m = second > 12 ? first : second;
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }

  const parsed = new Date(str);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().slice(0, 10);
  }
  return null;
}

export function safeParseNumber(raw: unknown, fallback = 0): { value: number; wasMissing: boolean } {
  if (raw == null) return { value: fallback, wasMissing: true };
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw)) return { value: fallback, wasMissing: true };
    return { value: raw, wasMissing: false };
  }
  const cleaned = String(raw)
    .trim()
    .replace(/[₹$€£,\s%]/g, '');
  if (!cleaned || ['nan', 'none', 'null', 'na'].includes(cleaned.toLowerCase())) {
    return { value: fallback, wasMissing: true };
  }
  const n = Number(cleaned);
  if (!Number.isFinite(n)) return { value: fallback, wasMissing: true };
  return { value: n, wasMissing: false };
}

export function calculateFinancials(
  quantity: number,
  unitPrice: number,
  costPrice: number,
  discount: number
): { sales: number; profit: number } {
  const safeQty = Math.max(1, Math.round(quantity));
  const safeUnit = Math.max(0, Number(unitPrice));
  const safeCost = Math.max(0, Number(costPrice));
  const safeDisc = Math.max(0, Math.min(0.95, Number(discount)));
  const sales = Math.round(safeQty * safeUnit * (1 - safeDisc) * 100) / 100;
  const profit = Math.round((sales - safeQty * safeCost) * 100) / 100;
  return { sales, profit };
}

export function cleanSalesDataset(
  rawRows: Array<Record<string, unknown>>,
  columnMapping?: Partial<Record<keyof SalesRecord, string>>
): { records: SalesRecord[]; summary: CleaningSummary } {
  const missingByColumn: Record<string, number> = {};
  const recordMissing = (col: string) => {
    missingByColumn[col] = (missingByColumn[col] ?? 0) + 1;
  };

  if (!rawRows || rawRows.length === 0) {
    return {
      records: [],
      summary: {
        rawRows: 0,
        cleanedRows: 0,
        duplicatesRemoved: 0,
        invalidRowsDropped: 0,
        missingValuesFilled: 0,
        financialRecalculations: 0,
        missingByColumn: {},
      },
    };
  }

  const seenIds = new Set<string>();
  const cleaned: SalesRecord[] = [];
  let duplicatesRemoved = 0;
  let invalidRowsDropped = 0;
  let missingValuesFilled = 0;
  let financialRecalculations = 0;

  for (let i = 0; i < rawRows.length; i++) {
    const row = rawRows[i];
    const getVal = (target: keyof SalesRecord): unknown => {
      const srcCol = columnMapping ? columnMapping[target] : target;
      return srcCol ? row[srcCol] : undefined;
    };

    const rawOrderId = getVal('Order_ID');
    let orderId = rawOrderId != null ? String(rawOrderId).trim() : '';
    if (!orderId || ['nan', 'none', 'null'].includes(orderId.toLowerCase())) {
      orderId = `ORD-AUTO-${String(i + 1).padStart(5, '0')}`;
      missingValuesFilled++;
      recordMissing('Order_ID');
    }

    if (seenIds.has(orderId)) {
      duplicatesRemoved++;
      continue;
    }

    const orderDate = parseIsoDate(getVal('Order_Date'));
    if (!orderDate) {
      invalidRowsDropped++;
      recordMissing('Order_Date');
      continue;
    }

    const readText = (target: keyof SalesRecord, fallback: string): string => {
      const val = getVal(target);
      const text = val != null ? String(val).trim() : '';
      if (!text || ['nan', 'none', 'null', 'na'].includes(text.toLowerCase())) {
        missingValuesFilled++;
        recordMissing(target);
        return fallback;
      }
      return text;
    };

    const customerId = readText('Customer_ID', `CUST-UNK-${i + 1}`);
    const customerName = readText('Customer_Name', 'Walk-in Customer');
    const productName = readText('Product_Name', 'Unspecified Product');
    const category = readText('Category', 'General');
    const subCategory = readText('Sub_Category', 'Standard');
    const city = readText('City', 'Unknown City');
    const state = readText('State', 'Unknown State');
    const region = readText('Region', 'Other');
    const paymentMethod = readText('Payment_Method', 'UPI');

    const qtyRes = safeParseNumber(getVal('Quantity'), 1);
    let quantity = Math.round(qtyRes.value);
    if (qtyRes.wasMissing || quantity <= 0) {
      quantity = 1;
      missingValuesFilled++;
      recordMissing('Quantity');
    }

    const unitRes = safeParseNumber(getVal('Unit_Price'), -1);
    if (unitRes.wasMissing || unitRes.value < 0) {
      invalidRowsDropped++;
      recordMissing('Unit_Price');
      continue;
    }
    const unitPrice = Math.round(unitRes.value * 100) / 100;

    const costRes = safeParseNumber(getVal('Cost_Price'), -1);
    let costPrice: number;
    if (costRes.wasMissing || costRes.value < 0) {
      costPrice = Math.round(unitPrice * 0.7 * 100) / 100;
      missingValuesFilled++;
      recordMissing('Cost_Price');
    } else {
      costPrice = Math.round(costRes.value * 100) / 100;
    }

    const discRes = safeParseNumber(getVal('Discount'), 0);
    let discount = discRes.value;
    if (discRes.wasMissing) {
      discount = 0;
      missingValuesFilled++;
      recordMissing('Discount');
    }
    if (discount > 1) discount = discount / 100;
    discount = Math.max(0, Math.min(0.95, Math.round(discount * 10000) / 10000));

    const rawSalesRes = safeParseNumber(getVal('Sales'), -1);
    const rawProfitRes = safeParseNumber(getVal('Profit'), Number.NaN);
    const { sales, profit } = calculateFinancials(quantity, unitPrice, costPrice, discount);

    if (
      rawSalesRes.wasMissing ||
      Math.abs(rawSalesRes.value - sales) > 0.05 ||
      rawProfitRes.wasMissing ||
      Math.abs(rawProfitRes.value - profit) > 0.05
    ) {
      financialRecalculations++;
    }

    seenIds.add(orderId);
    cleaned.push({
      Order_ID: orderId,
      Order_Date: orderDate,
      Customer_ID: customerId,
      Customer_Name: customerName,
      Product_Name: productName,
      Category: category,
      Sub_Category: subCategory,
      Quantity: quantity,
      Unit_Price: unitPrice,
      Cost_Price: costPrice,
      Discount: discount,
      Sales: sales,
      Profit: profit,
      City: city,
      State: state,
      Region: region,
      Payment_Method: paymentMethod,
    });
  }

  return {
    records: cleaned,
    summary: {
      rawRows: rawRows.length,
      cleanedRows: cleaned.length,
      duplicatesRemoved,
      invalidRowsDropped,
      missingValuesFilled,
      financialRecalculations,
      missingByColumn,
    },
  };
}

export function validateSingleRecord(input: Partial<SalesRecord>): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!input.Order_ID || !input.Order_ID.trim()) errors.Order_ID = 'Order ID is required.';
  if (!input.Order_Date || !parseIsoDate(input.Order_Date)) errors.Order_Date = 'Valid Order Date (YYYY-MM-DD) is required.';
  if (!input.Customer_ID || !input.Customer_ID.trim()) errors.Customer_ID = 'Customer ID is required.';
  if (!input.Customer_Name || !input.Customer_Name.trim()) errors.Customer_Name = 'Customer Name is required.';
  if (!input.Product_Name || !input.Product_Name.trim()) errors.Product_Name = 'Product Name is required.';
  if (!input.Category || !input.Category.trim()) errors.Category = 'Category is required.';
  if (!input.Sub_Category || !input.Sub_Category.trim()) errors.Sub_Category = 'Subcategory is required.';
  if (!input.City || !input.City.trim()) errors.City = 'City is required.';
  if (!input.State || !input.State.trim()) errors.State = 'State is required.';
  if (!input.Region || !input.Region.trim()) errors.Region = 'Region is required.';
  if (!input.Payment_Method || !input.Payment_Method.trim()) errors.Payment_Method = 'Payment method is required.';
  if (typeof input.Quantity !== 'number' || !Number.isFinite(input.Quantity) || input.Quantity < 1) {
    errors.Quantity = 'Quantity must be at least 1.';
  }
  if (typeof input.Unit_Price !== 'number' || !Number.isFinite(input.Unit_Price) || input.Unit_Price <= 0) {
    errors.Unit_Price = 'Unit Price must be greater than 0.';
  }
  if (typeof input.Cost_Price !== 'number' || !Number.isFinite(input.Cost_Price) || input.Cost_Price < 0) {
    errors.Cost_Price = 'Cost Price cannot be negative.';
  }
  if (typeof input.Discount !== 'number' || !Number.isFinite(input.Discount) || input.Discount < 0 || input.Discount > 0.95) {
    errors.Discount = 'Discount must be between 0% and 95%.';
  }
  return errors;
}
