import { ForecastPoint, ForecastResult, SalesRecord } from './types';

/**
 * Pure TypeScript Ridge Regression (L2-regularized OLS) matching Scikit-learn's Ridge(alpha=1.5)
 * with chronological 80/20 train/test split, time trend + Fourier seasonal features,
 * and MAE, RMSE, and R² evaluation.
 */

function solveLinearSystem(A: number[][], b: number[]): number[] {
  const n = A.length;
  const M = A.map((row, i) => [...row, b[i]]);

  for (let col = 0; col < n; col++) {
    let maxRow = col;
    for (let row = col + 1; row < n; row++) {
      if (Math.abs(M[row][col]) > Math.abs(M[maxRow][col])) maxRow = row;
    }
    [M[col], M[maxRow]] = [M[maxRow], M[col]];

    const pivot = M[col][col];
    if (Math.abs(pivot) < 1e-12) continue;

    for (let j = col; j <= n; j++) M[col][j] /= pivot;
    for (let row = 0; row < n; row++) {
      if (row === col) continue;
      const factor = M[row][col];
      for (let j = col; j <= n; j++) {
        M[row][j] -= factor * M[col][j];
      }
    }
  }

  return M.map((row) => row[n]);
}

function fitRidgeRegression(X: number[][], y: number[], alpha = 1.5): number[] {
  const n = X.length;
  const p = X[0].length;
  const XtX: number[][] = Array.from({ length: p }, () => new Array(p).fill(0));
  const Xty: number[] = new Array(p).fill(0);

  for (let i = 0; i < n; i++) {
    const xi = X[i];
    const yi = y[i];
    for (let j = 0; j < p; j++) {
      Xty[j] += xi[j] * yi;
      for (let k = 0; k < p; k++) {
        XtX[j][k] += xi[j] * xi[k];
      }
    }
  }

  // Regularize all features except intercept (index 0)
  for (let j = 1; j < p; j++) {
    XtX[j][j] += alpha;
  }

  return solveLinearSystem(XtX, Xty);
}

function predictRow(weights: number[], features: number[]): number {
  let sum = 0;
  for (let i = 0; i < weights.length; i++) sum += weights[i] * features[i];
  return Math.max(0, sum);
}

function dayOfYear(d: Date): number {
  const start = Date.UTC(d.getUTCFullYear(), 0, 0);
  return Math.floor((d.getTime() - start) / 86400000);
}

function buildFeatureVector(dateMs: number, originMs: number): number[] {
  const d = new Date(dateMs);
  const t = (dateMs - originMs) / 86400000;
  const doy = dayOfYear(d);
  const dow = d.getUTCDay();
  return [
    1.0, // intercept
    t / 365.25,
    (t * t) / (365.25 * 365.25),
    Math.sin((2 * Math.PI * doy) / 365.25),
    Math.cos((2 * Math.PI * doy) / 365.25),
    Math.sin((4 * Math.PI * doy) / 365.25),
    Math.cos((4 * Math.PI * doy) / 365.25),
    Math.sin((2 * Math.PI * dow) / 7),
    Math.cos((2 * Math.PI * dow) / 7),
  ];
}

function toIsoDate(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

export function runSalesForecast(records: SalesRecord[], horizonDays: 30 | 60 | 90 = 30): ForecastResult {
  if (!records || records.length === 0) {
    return {
      status: 'insufficient_data',
      message: 'No sales records available for the selected filters. Reset filters or upload a dataset to run forecasting.',
      horizonDays,
      trainSize: 0,
      testSize: 0,
      mae: 0,
      rmse: 0,
      r2: 0,
      projectedTotal: 0,
      projectedDailyAvg: 0,
      historicalDailyAvg: 0,
      projectedChangePct: 0,
      points: [],
      futureOnly: [],
    };
  }

  const dailyMap = new Map<string, number>();
  for (const r of records) {
    dailyMap.set(r.Order_Date, (dailyMap.get(r.Order_Date) ?? 0) + r.Sales);
  }

  const uniqueDates = Array.from(dailyMap.keys()).sort();
  if (uniqueDates.length < 30) {
    return {
      status: 'insufficient_data',
      message: `At least 30 distinct sales dates are required for reliable chronological ML forecasting (currently ${uniqueDates.length} dates). Widen the date range or clear restrictive filters.`,
      horizonDays,
      trainSize: 0,
      testSize: 0,
      mae: 0,
      rmse: 0,
      r2: 0,
      projectedTotal: 0,
      projectedDailyAvg: 0,
      historicalDailyAvg: 0,
      projectedChangePct: 0,
      points: [],
      futureOnly: [],
    };
  }

  const originMs = Date.parse(`${uniqueDates[0]}T00:00:00Z`);
  const lastMs = Date.parse(`${uniqueDates[uniqueDates.length - 1]}T00:00:00Z`);
  const totalDays = Math.floor((lastMs - originMs) / 86400000) + 1;

  // Build continuous daily series
  const timeline: Array<{ ms: number; date: string; actual: number; smoothed: number }> = [];
  for (let i = 0; i < totalDays; i++) {
    const ms = originMs + i * 86400000;
    const date = toIsoDate(ms);
    timeline.push({ ms, date, actual: dailyMap.get(date) ?? 0, smoothed: 0 });
  }

  // 7-day rolling mean target to model demand curve cleanly
  for (let i = 0; i < timeline.length; i++) {
    const start = Math.max(0, i - 6);
    let sum = 0;
    for (let j = start; j <= i; j++) sum += timeline[j].actual;
    timeline[i].smoothed = sum / (i - start + 1);
  }

  const X = timeline.map((pt) => buildFeatureVector(pt.ms, originMs));
  const y = timeline.map((pt) => pt.smoothed);

  const splitIdx = Math.max(14, Math.floor(timeline.length * 0.8));
  const XTrain = X.slice(0, splitIdx);
  const yTrain = y.slice(0, splitIdx);
  const XTest = X.slice(splitIdx);
  const yTest = y.slice(splitIdx);

  const evalWeights = fitRidgeRegression(XTrain, yTrain, 1.5);
  const testPreds = XTest.map((row) => predictRow(evalWeights, row));

  let absErrSum = 0;
  let sqErrSum = 0;
  let testMean = 0;
  for (let i = 0; i < yTest.length; i++) testMean += yTest[i];
  testMean /= Math.max(1, yTest.length);

  let ssTot = 0;
  const residuals: number[] = [];
  for (let i = 0; i < yTest.length; i++) {
    const err = yTest[i] - testPreds[i];
    residuals.push(err);
    absErrSum += Math.abs(err);
    sqErrSum += err * err;
    ssTot += (yTest[i] - testMean) ** 2;
  }

  const mae = absErrSum / Math.max(1, yTest.length);
  const rmse = Math.sqrt(sqErrSum / Math.max(1, yTest.length));
  const r2 = ssTot > 1e-6 ? 1 - sqErrSum / ssTot : 0;

  const meanResidual = residuals.reduce((s, v) => s + v, 0) / Math.max(1, residuals.length);
  const residualStd = Math.sqrt(
    residuals.reduce((s, v) => s + (v - meanResidual) ** 2, 0) / Math.max(1, residuals.length)
  );

  // Refit on full historical dataset for future horizon prediction
  const fullWeights = fitRidgeRegression(X, y, 1.5);

  const recentStart = Math.max(0, timeline.length - 180);
  const points: ForecastPoint[] = [];

  for (let i = recentStart; i < timeline.length; i++) {
    const testPos = i - splitIdx;
    const isLastHistorical = i === timeline.length - 1;
    const smoothedRounded = Math.round(timeline[i].smoothed * 100) / 100;
    points.push({
      date: timeline[i].date,
      actual: Math.round(timeline[i].actual * 100) / 100,
      smoothed: smoothedRounded,
      testPredicted: testPos >= 0 ? Math.round(testPreds[testPos] * 100) / 100 : null,
      forecast: isLastHistorical ? smoothedRounded : null,
      lowerBound: isLastHistorical ? smoothedRounded : null,
      upperBound: isLastHistorical ? smoothedRounded : null,
    });
  }

  const futureOnly: ForecastResult['futureOnly'] = [];
  let projectedTotal = 0;
  for (let d = 1; d <= horizonDays; d++) {
    const ms = lastMs + d * 86400000;
    const date = toIsoDate(ms);
    const pred = predictRow(fullWeights, buildFeatureVector(ms, originMs));
    const lower = Math.max(0, pred - 1.28 * residualStd);
    const upper = pred + 1.28 * residualStd;
    projectedTotal += pred;

    const entry = {
      date,
      predicted: Math.round(pred * 100) / 100,
      lowerBound: Math.round(lower * 100) / 100,
      upperBound: Math.round(upper * 100) / 100,
    };
    futureOnly.push(entry);
    points.push({
      date,
      actual: null,
      smoothed: null,
      testPredicted: null,
      forecast: entry.predicted,
      lowerBound: entry.lowerBound,
      upperBound: entry.upperBound,
    });
  }

  const lastWindow = timeline.slice(-horizonDays);
  const historicalDailyAvg =
    lastWindow.reduce((s, p) => s + p.actual, 0) / Math.max(1, lastWindow.length);
  const projectedDailyAvg = projectedTotal / horizonDays;
  const projectedChangePct =
    historicalDailyAvg > 0 ? ((projectedDailyAvg - historicalDailyAvg) / historicalDailyAvg) * 100 : 0;

  return {
    status: 'ok',
    horizonDays,
    trainSize: XTrain.length,
    testSize: XTest.length,
    mae: Math.round(mae * 100) / 100,
    rmse: Math.round(rmse * 100) / 100,
    r2: Math.round(r2 * 10000) / 10000,
    projectedTotal: Math.round(projectedTotal * 100) / 100,
    projectedDailyAvg: Math.round(projectedDailyAvg * 100) / 100,
    historicalDailyAvg: Math.round(historicalDailyAvg * 100) / 100,
    projectedChangePct: Math.round(projectedChangePct * 10) / 10,
    points,
    futureOnly,
  };
}
