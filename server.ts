import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { createServer as createViteServer } from 'vite';
import { calculateFinancials, cleanSalesDataset, validateSingleRecord } from './src/lib/dataCleaning.ts';
import type { SalesRecord } from './src/lib/types.ts';

const PORT = Number(process.env.PORT) || 3000;
const ROOT_DIR = process.cwd();
const DATA_DIR = path.join(ROOT_DIR, 'data');
const DB_PATH = path.join(DATA_DIR, 'salesiq.db');
const SAMPLE_CSV_PATH = path.join(ROOT_DIR, 'sample_sales.csv');

fs.mkdirSync(DATA_DIR, { recursive: true });

const db = new DatabaseSync(DB_PATH);

function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS sales_records (
      Order_ID TEXT PRIMARY KEY,
      Order_Date TEXT NOT NULL,
      Customer_ID TEXT NOT NULL,
      Customer_Name TEXT NOT NULL,
      Product_Name TEXT NOT NULL,
      Category TEXT NOT NULL,
      Sub_Category TEXT NOT NULL,
      Quantity INTEGER NOT NULL,
      Unit_Price REAL NOT NULL,
      Cost_Price REAL NOT NULL,
      Discount REAL NOT NULL DEFAULT 0.0,
      Sales REAL NOT NULL,
      Profit REAL NOT NULL,
      City TEXT NOT NULL,
      State TEXT NOT NULL,
      Region TEXT NOT NULL,
      Payment_Method TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS app_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_order_date ON sales_records(Order_Date);
    CREATE INDEX IF NOT EXISTS idx_category ON sales_records(Category);
    CREATE INDEX IF NOT EXISTS idx_region ON sales_records(Region);
  `);

  const upsertSetting = db.prepare('INSERT OR IGNORE INTO app_settings (key, value) VALUES (?, ?)');
  upsertSetting.run('theme', 'light');
  upsertSetting.run('currency', 'INR');
  upsertSetting.run('monthly_target', '3500000');

  const row = db.prepare('SELECT COUNT(*) AS cnt FROM sales_records').get() as { cnt: number };
  if (row.cnt === 0 && fs.existsSync(SAMPLE_CSV_PATH)) {
    seedFromSampleCsv();
  }
}

function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      out.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

function seedFromSampleCsv(): number {
  if (!fs.existsSync(SAMPLE_CSV_PATH)) return 0;
  const content = fs.readFileSync(SAMPLE_CSV_PATH, 'utf-8');
  const lines = content.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return 0;

  const headers = parseCsvLine(lines[0]).map((h) => h.trim());
  const rawRows: Array<Record<string, unknown>> = [];
  for (let i = 1; i < lines.length; i++) {
    const values = parseCsvLine(lines[i]);
    const obj: Record<string, unknown> = {};
    for (let c = 0; c < headers.length; c++) {
      obj[headers[c]] = values[c] ?? '';
    }
    rawRows.push(obj);
  }

  const { records } = cleanSalesDataset(rawRows);
  return bulkSaveRecords(records, 'replace');
}

function bulkSaveRecords(records: SalesRecord[], mode: 'replace' | 'append'): number {
  const insertStmt = db.prepare(`
    INSERT OR REPLACE INTO sales_records (
      Order_ID, Order_Date, Customer_ID, Customer_Name, Product_Name,
      Category, Sub_Category, Quantity, Unit_Price, Cost_Price,
      Discount, Sales, Profit, City, State, Region, Payment_Method
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  db.exec('BEGIN TRANSACTION');
  try {
    if (mode === 'replace') {
      db.exec('DELETE FROM sales_records');
    }
    for (const r of records) {
      insertStmt.run(
        r.Order_ID,
        r.Order_Date,
        r.Customer_ID,
        r.Customer_Name,
        r.Product_Name,
        r.Category,
        r.Sub_Category,
        r.Quantity,
        r.Unit_Price,
        r.Cost_Price,
        r.Discount,
        r.Sales,
        r.Profit,
        r.City,
        r.State,
        r.Region,
        r.Payment_Method
      );
    }
    db.exec('COMMIT');
    return records.length;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

initDatabase();

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  // Health & DB stats
  app.get('/api/health', (_req, res) => {
    const row = db.prepare('SELECT COUNT(*) AS count FROM sales_records').get() as { count: number };
    res.json({ status: 'ok', records: row.count });
  });

  // Get all sales records
  app.get('/api/sales', (_req, res) => {
    try {
      const rows = db
        .prepare('SELECT * FROM sales_records ORDER BY Order_Date DESC, Order_ID DESC')
        .all() as unknown as SalesRecord[];
      res.json({ records: rows });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load sales records.' });
    }
  });

  // Add a single sales record
  app.post('/api/sales', (req, res) => {
    try {
      const body = req.body as Partial<SalesRecord>;
      const normalized: Partial<SalesRecord> = {
        ...body,
        Quantity: Number(body.Quantity),
        Unit_Price: Number(body.Unit_Price),
        Cost_Price: Number(body.Cost_Price),
        Discount: Number(body.Discount ?? 0),
      };
      const errors = validateSingleRecord(normalized);
      if (Object.keys(errors).length > 0) {
        res.status(400).json({ error: 'Validation failed', fieldErrors: errors });
        return;
      }

      const existing = db
        .prepare('SELECT Order_ID FROM sales_records WHERE Order_ID = ?')
        .get(normalized.Order_ID!.trim());
      if (existing) {
        res.status(409).json({
          error: `Order ID "${normalized.Order_ID}" already exists.`,
          fieldErrors: { Order_ID: 'Order ID must be unique.' },
        });
        return;
      }

      const { sales, profit } = calculateFinancials(
        normalized.Quantity!,
        normalized.Unit_Price!,
        normalized.Cost_Price!,
        normalized.Discount!
      );

      const record: SalesRecord = {
        Order_ID: normalized.Order_ID!.trim(),
        Order_Date: normalized.Order_Date!.trim(),
        Customer_ID: normalized.Customer_ID!.trim(),
        Customer_Name: normalized.Customer_Name!.trim(),
        Product_Name: normalized.Product_Name!.trim(),
        Category: normalized.Category!.trim(),
        Sub_Category: normalized.Sub_Category!.trim(),
        Quantity: Math.round(normalized.Quantity!),
        Unit_Price: Math.round(normalized.Unit_Price! * 100) / 100,
        Cost_Price: Math.round(normalized.Cost_Price! * 100) / 100,
        Discount: Math.round(normalized.Discount! * 10000) / 10000,
        Sales: sales,
        Profit: profit,
        City: normalized.City!.trim(),
        State: normalized.State!.trim(),
        Region: normalized.Region!.trim(),
        Payment_Method: normalized.Payment_Method!.trim(),
      };

      db.prepare(`
        INSERT INTO sales_records (
          Order_ID, Order_Date, Customer_ID, Customer_Name, Product_Name,
          Category, Sub_Category, Quantity, Unit_Price, Cost_Price,
          Discount, Sales, Profit, City, State, Region, Payment_Method
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        record.Order_ID,
        record.Order_Date,
        record.Customer_ID,
        record.Customer_Name,
        record.Product_Name,
        record.Category,
        record.Sub_Category,
        record.Quantity,
        record.Unit_Price,
        record.Cost_Price,
        record.Discount,
        record.Sales,
        record.Profit,
        record.City,
        record.State,
        record.Region,
        record.Payment_Method
      );

      res.status(201).json({ record });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to insert record.' });
    }
  });

  // Update an existing record
  app.put('/api/sales/:orderId', (req, res) => {
    try {
      const orderId = decodeURIComponent(req.params.orderId);
      const body = req.body as Partial<SalesRecord>;
      const normalized: Partial<SalesRecord> = {
        ...body,
        Order_ID: orderId,
        Quantity: Number(body.Quantity),
        Unit_Price: Number(body.Unit_Price),
        Cost_Price: Number(body.Cost_Price),
        Discount: Number(body.Discount ?? 0),
      };

      const errors = validateSingleRecord(normalized);
      if (Object.keys(errors).length > 0) {
        res.status(400).json({ error: 'Validation failed', fieldErrors: errors });
        return;
      }

      const { sales, profit } = calculateFinancials(
        normalized.Quantity!,
        normalized.Unit_Price!,
        normalized.Cost_Price!,
        normalized.Discount!
      );

      const record: SalesRecord = {
        Order_ID: orderId,
        Order_Date: normalized.Order_Date!.trim(),
        Customer_ID: normalized.Customer_ID!.trim(),
        Customer_Name: normalized.Customer_Name!.trim(),
        Product_Name: normalized.Product_Name!.trim(),
        Category: normalized.Category!.trim(),
        Sub_Category: normalized.Sub_Category!.trim(),
        Quantity: Math.round(normalized.Quantity!),
        Unit_Price: Math.round(normalized.Unit_Price! * 100) / 100,
        Cost_Price: Math.round(normalized.Cost_Price! * 100) / 100,
        Discount: Math.round(normalized.Discount! * 10000) / 10000,
        Sales: sales,
        Profit: profit,
        City: normalized.City!.trim(),
        State: normalized.State!.trim(),
        Region: normalized.Region!.trim(),
        Payment_Method: normalized.Payment_Method!.trim(),
      };

      const result = db.prepare(`
        UPDATE sales_records SET
          Order_Date = ?, Customer_ID = ?, Customer_Name = ?, Product_Name = ?,
          Category = ?, Sub_Category = ?, Quantity = ?, Unit_Price = ?,
          Cost_Price = ?, Discount = ?, Sales = ?, Profit = ?,
          City = ?, State = ?, Region = ?, Payment_Method = ?
        WHERE Order_ID = ?
      `).run(
        record.Order_Date,
        record.Customer_ID,
        record.Customer_Name,
        record.Product_Name,
        record.Category,
        record.Sub_Category,
        record.Quantity,
        record.Unit_Price,
        record.Cost_Price,
        record.Discount,
        record.Sales,
        record.Profit,
        record.City,
        record.State,
        record.Region,
        record.Payment_Method,
        orderId
      );

      if (result.changes === 0) {
        res.status(404).json({ error: `Order ${orderId} not found.` });
        return;
      }

      res.json({ record });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to update record.' });
    }
  });

  // Delete a record
  app.delete('/api/sales/:orderId', (req, res) => {
    try {
      const orderId = decodeURIComponent(req.params.orderId);
      const result = db.prepare('DELETE FROM sales_records WHERE Order_ID = ?').run(orderId);
      if (result.changes === 0) {
        res.status(404).json({ error: `Order ${orderId} not found.` });
        return;
      }
      res.json({ deleted: orderId });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to delete record.' });
    }
  });

  // Bulk import cleaned dataset
  app.post('/api/sales/import', (req, res) => {
    try {
      const { records, mode } = req.body as { records: SalesRecord[]; mode?: 'replace' | 'append' };
      if (!Array.isArray(records) || records.length === 0) {
        res.status(400).json({ error: 'No valid records supplied for import.' });
        return;
      }
      // Run server-side cleaning safeguard so financial invariants always hold
      const { records: sanitized, summary } = cleanSalesDataset(
        records as unknown as Array<Record<string, unknown>>
      );
      if (sanitized.length === 0) {
        res.status(400).json({ error: 'All supplied rows failed validation.' });
        return;
      }
      const savedCount = bulkSaveRecords(sanitized, mode === 'append' ? 'append' : 'replace');
      res.json({ savedCount, summary });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to import dataset.' });
    }
  });

  // Reset database back to sample_sales.csv
  app.post('/api/sales/reset', (_req, res) => {
    try {
      const count = seedFromSampleCsv();
      res.json({ restoredCount: count });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to reset dataset.' });
    }
  });

  // Download sample_sales.csv
  app.get('/api/sample-csv', (_req, res) => {
    if (!fs.existsSync(SAMPLE_CSV_PATH)) {
      res.status(404).json({ error: 'sample_sales.csv not found.' });
      return;
    }
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="sample_sales.csv"');
    res.sendFile(SAMPLE_CSV_PATH);
  });

  // Settings endpoints
  app.get('/api/settings', (_req, res) => {
    try {
      const rows = db.prepare('SELECT key, value FROM app_settings').all() as Array<{ key: string; value: string }>;
      const map: Record<string, string> = {};
      for (const r of rows) map[r.key] = r.value;
      res.json({
        theme: map.theme === 'dark' ? 'dark' : 'light',
        currency: ['INR', 'USD', 'EUR', 'GBP'].includes(map.currency) ? map.currency : 'INR',
        monthly_target: Number(map.monthly_target) || 3500000,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load settings.' });
    }
  });

  app.put('/api/settings', (req, res) => {
    try {
      const { theme, currency, monthly_target } = req.body as {
        theme?: string;
        currency?: string;
        monthly_target?: number;
      };
      const stmt = db.prepare('INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?)');
      if (theme === 'light' || theme === 'dark') stmt.run('theme', theme);
      if (currency && ['INR', 'USD', 'EUR', 'GBP'].includes(currency)) stmt.run('currency', currency);
      if (typeof monthly_target === 'number' && Number.isFinite(monthly_target) && monthly_target >= 10000) {
        stmt.run('monthly_target', String(Math.round(monthly_target)));
      }
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to save settings.' });
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.join(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SalesIQ server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
