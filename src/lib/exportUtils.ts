import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { CurrencyCode, InsightItem, KpiSummary, SalesRecord, TimeSeriesPoint } from './types';
import { formatCurrencyFull, formatPercent } from './formatters';
import { computeCategoryMetrics, computeRegionalMetrics } from './analytics';

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportRecordsToCsv(records: SalesRecord[], filename = 'salesiq_data.csv') {
  const ws = XLSX.utils.json_to_sheet(records);
  const csv = XLSX.utils.sheet_to_csv(ws);
  triggerDownload(new Blob([csv], { type: 'text/csv;charset=utf-8;' }), filename);
}

export function exportSummaryToExcel(
  records: SalesRecord[],
  summary: TimeSeriesPoint[],
  periodLabel: string,
  filename = 'salesiq_report.xlsx'
) {
  const wb = XLSX.utils.book_new();
  const salesSheet = XLSX.utils.json_to_sheet(records);
  const summaryRows = summary.map((s) => ({
    Period: s.period,
    Label: s.label,
    Revenue_INR: s.sales,
    Profit_INR: s.profit,
    Cost_INR: s.cost,
    Orders: s.orders,
    Quantity: s.quantity,
    Margin_Pct: s.marginPct,
    Growth_Pct: s.growthPct,
  }));
  const summarySheet = XLSX.utils.json_to_sheet(summaryRows);
  XLSX.utils.book_append_sheet(wb, summarySheet, `${periodLabel}_Summary`.slice(0, 31));
  XLSX.utils.book_append_sheet(wb, salesSheet, 'Filtered_Sales_Data');
  const buf = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  triggerDownload(
    new Blob([buf], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }),
    filename
  );
}

export function generateExecutivePdf(options: {
  records: SalesRecord[];
  kpis: KpiSummary;
  summary: TimeSeriesPoint[];
  insights: InsightItem[];
  currency: CurrencyCode;
  periodLabel: string;
}) {
  const { records, kpis, summary, insights, currency, periodLabel } = options;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const navy: [number, number, number] = [15, 37, 68];
  const teal: [number, number, number] = [13, 148, 136];

  // Header band
  doc.setFillColor(...navy);
  doc.rect(0, 0, 210, 32, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('SalesIQ — Executive Sales Analytics Report', 14, 15);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(
    `Generated: ${new Date().toISOString().slice(0, 16).replace('T', ' ')}  |  Records: ${records.length.toLocaleString()}  |  Cadence: ${periodLabel}  |  Currency: ${currency}`,
    14,
    24
  );

  // KPI Table
  doc.setTextColor(...navy);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('1. Executive KPI Summary', 14, 42);

  autoTable(doc, {
    startY: 46,
    head: [['Key Metric', 'Value', 'Key Metric', 'Value']],
    body: [
      [
        'Total Revenue',
        formatCurrencyFull(kpis.totalRevenue, currency),
        'Total Profit',
        formatCurrencyFull(kpis.totalProfit, currency),
      ],
      [
        'Total Orders',
        kpis.totalOrders.toLocaleString(),
        'Quantity Sold',
        kpis.quantitySold.toLocaleString(),
      ],
      [
        'Average Order Value',
        formatCurrencyFull(kpis.avgOrderValue, currency),
        'Profit Margin',
        formatPercent(kpis.profitMargin),
      ],
    ],
    headStyles: { fillColor: navy, textColor: 255, fontSize: 9 },
    bodyStyles: { fontSize: 9 },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    margin: { left: 14, right: 14 },
  });

  // Category Breakdown
  const cats = computeCategoryMetrics(records, 'Category');
  const afterKpiY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 85;
  doc.setTextColor(...navy);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('2. Category Performance Breakdown', 14, afterKpiY + 10);

  autoTable(doc, {
    startY: afterKpiY + 14,
    head: [['Category', 'Revenue', 'Profit', 'Orders', 'Margin %', 'Share %']],
    body: cats.map((c) => [
      c.name,
      formatCurrencyFull(c.sales, currency),
      formatCurrencyFull(c.profit, currency),
      c.orders.toLocaleString(),
      formatPercent(c.marginPct),
      formatPercent(c.sharePct),
    ]),
    headStyles: { fillColor: teal, textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8.5 },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    margin: { left: 14, right: 14 },
  });

  // Regional Breakdown
  const regions = computeRegionalMetrics(records, 'Region');
  const afterCatY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 135;
  doc.setTextColor(...navy);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('3. Regional Profitability Summary', 14, afterCatY + 10);

  autoTable(doc, {
    startY: afterCatY + 14,
    head: [['Region', 'Revenue', 'Profit', 'Orders', 'Margin %', 'Share %']],
    body: regions.map((r) => [
      r.name,
      formatCurrencyFull(r.sales, currency),
      formatCurrencyFull(r.profit, currency),
      r.orders.toLocaleString(),
      formatPercent(r.marginPct),
      formatPercent(r.sharePct),
    ]),
    headStyles: { fillColor: navy, textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8.5 },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    margin: { left: 14, right: 14 },
  });

  // Period Summary (new page if needed)
  doc.addPage();
  doc.setTextColor(...navy);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(`4. ${periodLabel} Sales & Profit Summary`, 14, 18);

  autoTable(doc, {
    startY: 22,
    head: [['Period', 'Revenue', 'Profit', 'Orders', 'Margin %', 'Growth %']],
    body: summary.slice(-18).map((s) => [
      s.label,
      formatCurrencyFull(s.sales, currency),
      formatCurrencyFull(s.profit, currency),
      s.orders.toLocaleString(),
      formatPercent(s.marginPct),
      formatPercent(s.growthPct, true),
    ]),
    headStyles: { fillColor: teal, textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8 },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    margin: { left: 14, right: 14 },
  });

  // Dynamic Business Insights
  const afterPeriodY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 150;
  let y = afterPeriodY + 12;
  if (y > 240) {
    doc.addPage();
    y = 18;
  }
  doc.setTextColor(...navy);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('5. Dynamic Business Insights & Recommendations', 14, y);
  y += 7;

  doc.setFontSize(8.5);
  for (const item of insights.slice(0, 6)) {
    if (y > 268) {
      doc.addPage();
      y = 18;
    }
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...navy);
    doc.text(`[${item.category}] ${item.title}`, 14, y, { maxWidth: 182 });
    y += 5;
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(51, 65, 85);
    const detailLines = doc.splitTextToSize(`${item.detail} Action: ${item.recommendation}`, 182);
    doc.text(detailLines, 14, y);
    y += detailLines.length * 4.2 + 4;
  }

  doc.save(`salesiq_${periodLabel.toLowerCase()}_report.pdf`);
}

export async function downloadChartContainerAsPng(
  container: HTMLElement | null,
  filename: string,
  isDark: boolean
): Promise<boolean> {
  if (!container) return false;
  const svg = container.querySelector('svg');
  if (!svg) return false;

  const rect = svg.getBoundingClientRect();
  const width = Math.max(640, Math.round(rect.width * 2));
  const height = Math.max(320, Math.round(rect.height * 2));

  const cloned = svg.cloneNode(true) as SVGSVGElement;
  cloned.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  cloned.setAttribute('width', String(rect.width));
  cloned.setAttribute('height', String(rect.height));

  const serializer = new XMLSerializer();
  const svgString = serializer.serializeToString(cloned);
  const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        URL.revokeObjectURL(url);
        resolve(false);
        return;
      }
      ctx.fillStyle = isDark ? '#111C33' : '#FFFFFF';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);
      URL.revokeObjectURL(url);
      canvas.toBlob((blob) => {
        if (blob) {
          triggerDownload(blob, filename);
          resolve(true);
        } else {
          resolve(false);
        }
      }, 'image/png');
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(false);
    };
    img.src = url;
  });
}

export async function parseUploadedSpreadsheet(
  file: File
): Promise<{ headers: string[]; rows: Array<Record<string, unknown>> }> {
  const lower = file.name.toLowerCase();
  if (!lower.endsWith('.csv') && !lower.endsWith('.xlsx') && !lower.endsWith('.xls')) {
    throw new Error('Unsupported file type. Please upload a .csv, .xlsx, or .xls file.');
  }
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array', cellDates: false });
  const firstSheetName = wb.SheetNames[0];
  if (!firstSheetName) {
    throw new Error('The uploaded workbook contains no worksheets.');
  }
  const sheet = wb.Sheets[firstSheetName];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
  if (!rows.length) {
    throw new Error('The uploaded file contains no data rows.');
  }
  const headers = Object.keys(rows[0]);
  return { headers, rows };
}
