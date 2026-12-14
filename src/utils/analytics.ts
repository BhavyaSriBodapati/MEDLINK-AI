import {
  AvailabilityStatus,
  DemandForecast,
  ExpiryBucket,
  ExpiryRecord,
  ForecastPoint,
  MediLinkDatabase,
  RiskLevel,
  ShortageAnalysis,
} from '../types';
import { addDays, diffInDays, toIsoDate } from './dateUtils';

export const FORECAST_METHOD_NAME =
  'Deterministic Weighted Moving-Average Baseline (7 / 14 / 30-Day Historical Window)';

export const FORECAST_FORMULA_DETAILS =
  'Weighted ADD = (0.20 × 7-Day Avg) + (0.50 × 14-Day Avg) + (0.30 × 30-Day Avg), adjusted by deterministic day-of-week factors (Sun 0.85×, Mon–Fri 1.00×, Sat 1.10×).';

export const FORECAST_LIMITATIONS = [
  'Prototype baseline using seeded 90-day historical sales and local POS entries — not a trained or clinically validated machine-learning model.',
  'No fabricated accuracy percentages or confidence intervals are claimed; predictions remain strictly deterministic across reloads.',
  'Cannot anticipate external shocks such as sudden epidemic spikes, local clinic closures, weather events, or distributor disruptions.',
  'Newly registered medicines with zero recorded sales yield 0.0 predicted daily demand until POS sales history accumulates.',
];

export const RISK_THRESHOLDS_DOC = [
  {
    level: 'CRITICAL' as RiskLevel,
    rule: 'Usable Stock = 0, OR Net Available Position < (Avg Daily Demand × Lead Time), OR Days of Cover ≤ 2.0',
    meaning: 'Projected stockout before supplier replenishment can arrive.',
  },
  {
    level: 'HIGH' as RiskLevel,
    rule: 'Net Available Position ≤ Reorder Point (ADD × Lead Time + Safety Stock)',
    meaning: 'Safety buffer is actively being consumed; immediate purchase order advised.',
  },
  {
    level: 'MEDIUM' as RiskLevel,
    rule: 'Net Available Position ≤ 1.35 × Reorder Point',
    meaning: 'Stock approaching reorder threshold within upcoming demand cycle.',
  },
  {
    level: 'LOW' as RiskLevel,
    rule: 'Net Available Position > 1.35 × Reorder Point (or 0 demand with stock > 0)',
    meaning: 'Healthy stock coverage above reorder threshold and safety buffer.',
  },
];

/**
 * Computes deterministic forecast demand over `periodDays` starting tomorrow.
 */
export function computeDeterministicHorizonTotal(
  avgDailyDemand: number,
  periodDays: number,
  today: Date
): number {
  if (avgDailyDemand <= 0) return 0;
  let total = 0;
  for (let offset = 1; offset <= periodDays; offset++) {
    const futureDate = addDays(today, offset);
    const dow = futureDate.getDay();
    const dowFactor = dow === 0 ? 0.85 : dow === 6 ? 1.1 : 1.0;
    total += Math.max(1, Math.round(avgDailyDemand * dowFactor));
  }
  return total;
}

/**
 * Aggregates historical daily sales over the last 90 local calendar days
 * for a given pharmacy/medicine (or all pharmacies if pharmacyId === 'ALL'),
 * combining compact seeded historicalDailySales with live SaleRecord entries.
 */
export function getDailySalesMap(
  db: MediLinkDatabase,
  medicineId: string,
  pharmacyId: string | 'ALL',
  now: Date = new Date()
): Map<string, number> {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startIso = toIsoDate(addDays(today, -89));
  const map = new Map<string, number>();

  for (let i = 89; i >= 0; i--) {
    map.set(toIsoDate(addDays(today, -i)), 0);
  }

  // 1. Add compact seeded 90-day baseline if present
  if (db.historicalDailySales) {
    const seedParsed = new Date(db.seededAt);
    const seedDay = Number.isNaN(seedParsed.getTime())
      ? today
      : new Date(seedParsed.getFullYear(), seedParsed.getMonth(), seedParsed.getDate());

    const targetPharmacies =
      pharmacyId === 'ALL' ? db.pharmacies.map((p) => p.id) : [pharmacyId];

    for (const phId of targetPharmacies) {
      const series = db.historicalDailySales[`${phId}:${medicineId}`];
      if (!series || series.length === 0) continue;
      const len = series.length;
      for (let idx = 0; idx < len; idx++) {
        const offsetFromSeed = idx - (len - 1); // -89 .. 0
        const isoDay = toIsoDate(addDays(seedDay, offsetFromSeed));
        if (isoDay >= startIso && map.has(isoDay)) {
          map.set(isoDay, (map.get(isoDay) ?? 0) + (series[idx] ?? 0));
        }
      }
    }
  }

  // 2. Add live POS & reservation-pickup SaleRecords
  for (const sale of db.sales) {
    if (sale.medicineId !== medicineId) continue;
    if (pharmacyId !== 'ALL' && sale.pharmacyId !== pharmacyId) continue;
    const saleDateObj = new Date(sale.soldAt);
    const isoDay = Number.isNaN(saleDateObj.getTime())
      ? sale.soldAt.slice(0, 10)
      : toIsoDate(saleDateObj);
    if (isoDay >= startIso && map.has(isoDay)) {
      map.set(isoDay, (map.get(isoDay) ?? 0) + sale.quantity);
    }
  }

  return map;
}

/**
 * Aggregates total network-wide daily dispensing over the past `days` days
 * across all pharmacies and medicines (combining historicalDailySales + live sales).
 */
export function getNetworkDailySalesTrend(
  db: MediLinkDatabase,
  days: number = 30,
  now: Date = new Date()
): { date: string; totalUnits: number }[] {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startIso = toIsoDate(addDays(today, -(days - 1)));
  const map = new Map<string, number>();

  for (let i = days - 1; i >= 0; i--) {
    map.set(toIsoDate(addDays(today, -i)), 0);
  }

  if (db.historicalDailySales) {
    const seedParsed = new Date(db.seededAt);
    const seedDay = Number.isNaN(seedParsed.getTime())
      ? today
      : new Date(seedParsed.getFullYear(), seedParsed.getMonth(), seedParsed.getDate());

    for (const series of Object.values(db.historicalDailySales)) {
      const len = series.length;
      for (let idx = 0; idx < len; idx++) {
        const isoDay = toIsoDate(addDays(seedDay, idx - (len - 1)));
        if (isoDay >= startIso && map.has(isoDay)) {
          map.set(isoDay, (map.get(isoDay) ?? 0) + (series[idx] ?? 0));
        }
      }
    }
  }

  for (const s of db.sales) {
    const saleDateObj = new Date(s.soldAt);
    const isoDay = Number.isNaN(saleDateObj.getTime())
      ? s.soldAt.slice(0, 10)
      : toIsoDate(saleDateObj);
    if (isoDay >= startIso && map.has(isoDay)) {
      map.set(isoDay, (map.get(isoDay) ?? 0) + s.quantity);
    }
  }

  return Array.from(map.entries()).map(([iso, totalUnits]) => ({
    date: new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
    }),
    totalUnits,
  }));
}

export function computeDailyDemandStats(
  db: MediLinkDatabase,
  medicineId: string,
  pharmacyId: string | 'ALL',
  now: Date = new Date()
): {
  avgDailyDemand: number;
  recent7dAvg: number;
  recent14dAvg: number;
  recent30dAvg: number;
  total90dSales: number;
  dailyMap: Map<string, number>;
} {
  const dailyMap = getDailySalesMap(db, medicineId, pharmacyId, now);
  const values = Array.from(dailyMap.values()); // chronological, length 90
  const total90dSales = values.reduce((acc, v) => acc + v, 0);

  const sumLast = (n: number) => values.slice(-n).reduce((acc, v) => acc + v, 0);
  const recent7dAvg = sumLast(7) / 7;
  const recent14dAvg = sumLast(14) / 14;
  const recent30dAvg = sumLast(30) / 30;

  if (total90dSales === 0) {
    return {
      avgDailyDemand: 0,
      recent7dAvg: 0,
      recent14dAvg: 0,
      recent30dAvg: 0,
      total90dSales: 0,
      dailyMap,
    };
  }

  // Deterministic weighted moving average emphasizing recent 14 days while stabilizing with 30-day history
  const weighted = 0.2 * recent7dAvg + 0.5 * recent14dAvg + 0.3 * recent30dAvg;
  const avgDailyDemand = Math.max(0.1, Number(weighted.toFixed(1)));

  return {
    avgDailyDemand,
    recent7dAvg: Number(recent7dAvg.toFixed(1)),
    recent14dAvg: Number(recent14dAvg.toFixed(1)),
    recent30dAvg: Number(recent30dAvg.toFixed(1)),
    total90dSales,
    dailyMap,
  };
}

/**
 * Computes expiry monitoring records and FEFO dispatch order across all batches.
 */
export function computeExpiryRecords(
  db: MediLinkDatabase,
  now: Date = new Date()
): ExpiryRecord[] {
  const pharmacyMap = new Map(db.pharmacies.map((p) => [p.id, p]));
  const medicineMap = new Map(db.medicines.map((m) => [m.id, m]));

  // Group non-expired batches by (pharmacyId, medicineId) for FEFO ranking
  const validGroups = new Map<string, { batchId: string; expiryDate: string }[]>();
  for (const batch of db.batches) {
    if (batch.quantity <= 0 || batch.isQuarantined) continue;
    const days = diffInDays(batch.expiryDate, now);
    if (days <= 0) continue;
    const key = `${batch.pharmacyId}:${batch.medicineId}`;
    const list = validGroups.get(key) ?? [];
    list.push({ batchId: batch.id, expiryDate: batch.expiryDate });
    validGroups.set(key, list);
  }

  const fefoRankMap = new Map<string, number>();
  for (const list of validGroups.values()) {
    list.sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));
    list.forEach((item, idx) => {
      fefoRankMap.set(item.batchId, idx + 1);
    });
  }

  const records: ExpiryRecord[] = [];
  for (const batch of db.batches) {
    if (batch.quantity <= 0) continue;
    const pharmacy = pharmacyMap.get(batch.pharmacyId);
    const medicine = medicineMap.get(batch.medicineId);
    if (!pharmacy || !medicine) continue;

    const daysUntilExpiry = diffInDays(batch.expiryDate, now);
    let bucket: ExpiryBucket = 'HEALTHY';
    if (daysUntilExpiry <= 0 || batch.isQuarantined) {
      bucket = 'EXPIRED';
    } else if (daysUntilExpiry <= 7) {
      bucket = 'EXPIRING_7D';
    } else if (daysUntilExpiry <= 30) {
      bucket = 'EXPIRING_30D';
    }

    const fefoPriority = fefoRankMap.get(batch.id) ?? 0;
    let fefoSuggestion = 'Normal FEFO rotation — hold until earlier batches clear.';
    if (bucket === 'EXPIRED') {
      fefoSuggestion =
        'EXCLUDED FROM USABLE STOCK. Quarantine immediately and initiate vendor return or biomedical disposal.';
    } else if (bucket === 'EXPIRING_7D') {
      fefoSuggestion = `URGENT FEFO Priority #${fefoPriority}: Dispense this batch first over the next ${daysUntilExpiry} day(s) or arrange inter-pharmacy transfer.`;
    } else if (bucket === 'EXPIRING_30D') {
      fefoSuggestion = `FEFO Priority #${fefoPriority}: Prioritize ahead of longer-dated stock; verify demand can absorb ${batch.quantity} units within ${daysUntilExpiry} days.`;
    } else if (fefoPriority === 1) {
      fefoSuggestion = 'FEFO Priority #1: Primary active dispensing batch.';
    }

    records.push({
      batchId: batch.id,
      pharmacyId: pharmacy.id,
      pharmacyName: pharmacy.name,
      medicineId: medicine.id,
      medicineName: medicine.name,
      brand: medicine.brand,
      strength: medicine.strength,
      batchNumber: batch.batchNumber,
      quantity: batch.quantity,
      expiryDate: batch.expiryDate,
      daysUntilExpiry,
      bucket,
      fefoPriority,
      fefoSuggestion,
      isQuarantined: Boolean(batch.isQuarantined),
    });
  }

  return records.sort((a, b) => a.daysUntilExpiry - b.daysUntilExpiry);
}

/**
 * Evaluates transparent risk classification and restocking recommendation
 * from exact inventory and demand parameters.
 */
function classifyShortageRisk(params: {
  usableStock: number;
  expiredStock: number;
  confirmedIncomingStock: number;
  netAvailablePosition: number;
  avgDailyDemand: number;
  leadTime: number;
  safetyStock: number;
  reorderPoint: number;
}): {
  riskLevel: RiskLevel;
  leadTimeDemand: number;
  daysOfCover: number;
  reason: string;
  suggestedReorderQty: number;
} {
  const {
    usableStock,
    expiredStock,
    netAvailablePosition,
    avgDailyDemand,
    leadTime,
    safetyStock,
    reorderPoint,
  } = params;

  const leadTimeDemand = Math.ceil(avgDailyDemand * leadTime);
  const daysOfCover =
    avgDailyDemand > 0 ? Number((netAvailablePosition / avgDailyDemand).toFixed(1)) : 999;

  let riskLevel: RiskLevel = 'LOW';
  let reason = 'Stock above reorder threshold';

  if (usableStock <= 0) {
    riskLevel = 'CRITICAL';
    reason =
      expiredStock > 0
        ? `Zero usable stock (${expiredStock} expired unit(s) excluded from usable inventory)`
        : 'Usable stock depleted (0 units remaining after reservations)';
  } else if (avgDailyDemand <= 0) {
    riskLevel = 'LOW';
    reason = 'No historical sales recorded yet; usable stock is available';
  } else if (netAvailablePosition < leadTimeDemand || daysOfCover <= 2) {
    riskLevel = 'CRITICAL';
    reason =
      netAvailablePosition < leadTimeDemand
        ? `Net position (${netAvailablePosition}) is below ${leadTime}-day lead-time demand (${leadTimeDemand} units)`
        : `Projected coverage (${daysOfCover} days) is at or below 2.0-day critical threshold`;
  } else if (netAvailablePosition <= reorderPoint) {
    riskLevel = 'HIGH';
    reason = `Net position (${netAvailablePosition}) fell at or below Reorder Point (${reorderPoint} units)`;
  } else if (netAvailablePosition <= Math.ceil(reorderPoint * 1.35)) {
    riskLevel = 'MEDIUM';
    reason = `Coverage (${daysOfCover} days) is approaching Reorder Point (${reorderPoint} units)`;
  } else {
    riskLevel = 'LOW';
    reason = `Healthy stock buffer (${daysOfCover} days of cover above ${reorderPoint}-unit ROP)`;
  }

  const targetCycleDays = 14;
  const suggestedReorderQty =
    riskLevel === 'LOW' || avgDailyDemand <= 0
      ? 0
      : Math.max(
          10,
          Math.ceil(
            avgDailyDemand * (leadTime + targetCycleDays) + safetyStock - netAvailablePosition
          )
        );

  return {
    riskLevel,
    leadTimeDemand,
    daysOfCover,
    reason,
    suggestedReorderQty,
  };
}

/**
 * Core deterministic Medicine Shortage Prediction Engine.
 * Evaluates every (pharmacy, medicine) pair in inventoryConfigs.
 */
export function computeAllShortageAnalyses(
  db: MediLinkDatabase,
  now: Date = new Date()
): ShortageAnalysis[] {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const pharmacyMap = new Map(db.pharmacies.map((p) => [p.id, p]));
  const medicineMap = new Map(db.medicines.map((m) => [m.id, m]));
  const supplierMap = new Map(db.suppliers.map((s) => [s.id, s]));

  // Pre-index batches by pharmacy:medicine
  const batchGroups = new Map<string, { nonExpired: number; expired: number }>();
  for (const batch of db.batches) {
    if (batch.quantity <= 0) continue;
    const key = `${batch.pharmacyId}:${batch.medicineId}`;
    const curr = batchGroups.get(key) ?? { nonExpired: 0, expired: 0 };
    const days = diffInDays(batch.expiryDate, now);
    if (days > 0 && !batch.isQuarantined) {
      curr.nonExpired += batch.quantity;
    } else {
      curr.expired += batch.quantity;
    }
    batchGroups.set(key, curr);
  }

  // Pre-index confirmed incoming purchase orders
  const poIncomingMap = new Map<string, number>();
  for (const po of db.purchaseOrders) {
    if (po.status !== 'Confirmed') continue;
    const key = `${po.pharmacyId}:${po.medicineId}`;
    poIncomingMap.set(key, (poIncomingMap.get(key) ?? 0) + po.quantity);
  }

  const results: ShortageAnalysis[] = [];

  for (const cfg of db.inventoryConfigs) {
    const pharmacy = pharmacyMap.get(cfg.pharmacyId);
    const medicine = medicineMap.get(cfg.medicineId);
    const supplier = supplierMap.get(cfg.supplierId);
    if (!pharmacy || !medicine) continue;

    const key = `${cfg.pharmacyId}:${cfg.medicineId}`;
    const stockTotals = batchGroups.get(key) ?? { nonExpired: 0, expired: 0 };
    const nonExpiredStock = stockTotals.nonExpired;
    const expiredStock = stockTotals.expired;

    // Usable stock excludes expired batches and reserved units
    const usableStock = Math.max(0, nonExpiredStock - cfg.reservedQty);
    const confirmedIncomingStock = poIncomingMap.get(key) ?? 0;
    const netAvailablePosition = usableStock + confirmedIncomingStock;

    const demandStats = computeDailyDemandStats(db, medicine.id, pharmacy.id, now);
    const avgDailyDemand = demandStats.avgDailyDemand;
    const predictedDemand7d = computeDeterministicHorizonTotal(avgDailyDemand, 7, today);
    const predictedDemand15d = computeDeterministicHorizonTotal(avgDailyDemand, 15, today);
    const predictedDemand30d = computeDeterministicHorizonTotal(avgDailyDemand, 30, today);

    const leadTime = cfg.supplierLeadTimeDays;
    const safetyStock = Math.ceil(avgDailyDemand * medicine.safetyDays);
    const reorderPoint = Math.ceil(avgDailyDemand * leadTime + safetyStock);

    const classified = classifyShortageRisk({
      usableStock,
      expiredStock,
      confirmedIncomingStock,
      netAvailablePosition,
      avgDailyDemand,
      leadTime,
      safetyStock,
      reorderPoint,
    });

    const projectedBalance7d = netAvailablePosition - predictedDemand7d;
    const projectedBalance15d = netAvailablePosition - predictedDemand15d;
    const projectedBalance30d = netAvailablePosition - predictedDemand30d;

    // Patient-facing availability status
    let availabilityStatus: AvailabilityStatus = 'Available';
    if (cfg.verificationPending) {
      availabilityStatus = 'Verification Pending';
    } else if (usableStock <= 0) {
      availabilityStatus = 'Out of Stock';
    } else if (
      classified.riskLevel === 'CRITICAL' ||
      classified.riskLevel === 'HIGH' ||
      usableStock <= 15
    ) {
      availabilityStatus = 'Low Stock';
    }

    const expiredNote =
      expiredStock > 0
        ? ` Note: ${expiredStock} expired unit(s) were automatically excluded from usable inventory.`
        : '';

    const incomingNote =
      confirmedIncomingStock > 0
        ? ` Includes ${confirmedIncomingStock} confirmed incoming unit(s) on open PO.`
        : '';

    const restockNote =
      classified.suggestedReorderQty > 0
        ? ` Recommended restock: ${classified.suggestedReorderQty} units (covers ${leadTime}d lead time + 14d cycle + ${safetyStock} safety stock − ${netAvailablePosition} net position).`
        : ' No restock required currently.';

    const explanation =
      `Usable stock is ${usableStock} units (${nonExpiredStock} non-expired − ${cfg.reservedQty} reserved).${incomingNote}${expiredNote} ` +
      `Weighted moving-average demand is ${avgDailyDemand} units/day (7d: ${demandStats.recent7dAvg}, 14d: ${demandStats.recent14dAvg}, 30d: ${demandStats.recent30dAvg}). ` +
      `With a ${leadTime}-day supplier lead time and ${safetyStock} safety stock (${medicine.safetyDays}d buffer), ` +
      `Reorder Point = (${avgDailyDemand} × ${leadTime}) + ${safetyStock} = ${reorderPoint} units. ` +
      `Net position (${netAvailablePosition} units) gives ${
        avgDailyDemand > 0 ? `${classified.daysOfCover} days` : 'N/A (no sales history)'
      } of projected coverage — classified ${classified.riskLevel}.${restockNote}`;

    results.push({
      id: cfg.id,
      pharmacyId: pharmacy.id,
      pharmacyName: pharmacy.name,
      pharmacyArea: pharmacy.area,
      medicineId: medicine.id,
      medicineName: medicine.name,
      brand: medicine.brand,
      strength: medicine.strength,
      dosageForm: medicine.dosageForm,
      supplierId: cfg.supplierId,
      supplierName: supplier?.name ?? 'Assigned Distributor',
      nonExpiredStock,
      expiredStock,
      reservedQty: cfg.reservedQty,
      usableStock,
      confirmedIncomingStock,
      netAvailablePosition,
      avgDailyDemand,
      recent7dAvg: demandStats.recent7dAvg,
      recent14dAvg: demandStats.recent14dAvg,
      recent30dAvg: demandStats.recent30dAvg,
      predictedDemand7d,
      predictedDemand15d,
      predictedDemand30d,
      supplierLeadTimeDays: leadTime,
      leadTimeDemand: classified.leadTimeDemand,
      safetyStock,
      reorderPoint,
      daysOfCover: classified.daysOfCover,
      projectedBalance7d,
      projectedBalance15d,
      projectedBalance30d,
      riskLevel: classified.riskLevel,
      availabilityStatus,
      reason: classified.reason,
      explanation,
      suggestedReorderQty: classified.suggestedReorderQty,
      lastVerifiedAt: cfg.lastVerifiedAt,
      verificationPending: Boolean(cfg.verificationPending),
      hasActivePO: confirmedIncomingStock > 0,
    });
  }

  const priorityOrder: Record<RiskLevel, number> = {
    CRITICAL: 0,
    HIGH: 1,
    MEDIUM: 2,
    LOW: 3,
  };

  return results.sort((a, b) => {
    const pDiff = priorityOrder[a.riskLevel] - priorityOrder[b.riskLevel];
    if (pDiff !== 0) return pDiff;
    return a.daysOfCover - b.daysOfCover;
  });
}

/**
 * Builds deterministic AI demand forecast series (historical + future horizon)
 * for a selected medicine, pharmacy (or 'ALL'), and horizon (7, 15, or 30 days).
 */
export function computeDemandForecast(
  db: MediLinkDatabase,
  medicineId: string,
  pharmacyId: string | 'ALL',
  periodDays: 7 | 15 | 30,
  now: Date = new Date()
): DemandForecast | null {
  const medicine = db.medicines.find((m) => m.id === medicineId);
  if (!medicine) return null;

  const pharmacy =
    pharmacyId === 'ALL' ? null : db.pharmacies.find((p) => p.id === pharmacyId) ?? null;
  const pharmacyName = pharmacy
    ? `${pharmacy.name} (${pharmacy.area})`
    : 'All 8 Guntur Pharmacies (Network)';

  const stats = computeDailyDemandStats(db, medicineId, pharmacyId, now);
  const analyses = computeAllShortageAnalyses(db, now).filter(
    (a) => a.medicineId === medicineId && (pharmacyId === 'ALL' || a.pharmacyId === pharmacyId)
  );

  const nonExpiredStock = analyses.reduce((sum, a) => sum + a.nonExpiredStock, 0);
  const expiredStock = analyses.reduce((sum, a) => sum + a.expiredStock, 0);
  const reservedQty = analyses.reduce((sum, a) => sum + a.reservedQty, 0);
  const currentUsableStock = analyses.reduce((sum, a) => sum + a.usableStock, 0);
  const confirmedIncomingStock = analyses.reduce((sum, a) => sum + a.confirmedIncomingStock, 0);
  const netAvailablePosition = currentUsableStock + confirmedIncomingStock;

  const avgLeadTime =
    analyses.length > 0
      ? Math.round(analyses.reduce((sum, a) => sum + a.supplierLeadTimeDays, 0) / analyses.length)
      : 3;

  const safetyStock = Math.ceil(stats.avgDailyDemand * medicine.safetyDays);
  const reorderPoint = Math.ceil(stats.avgDailyDemand * avgLeadTime + safetyStock);

  const classified =
    analyses.length === 1
      ? {
          riskLevel: analyses[0].riskLevel,
          daysOfCover: analyses[0].daysOfCover,
          reason: analyses[0].reason,
          suggestedReorderQty: analyses[0].suggestedReorderQty,
        }
      : classifyShortageRisk({
          usableStock: currentUsableStock,
          expiredStock,
          confirmedIncomingStock,
          netAvailablePosition,
          avgDailyDemand: stats.avgDailyDemand,
          leadTime: avgLeadTime,
          safetyStock,
          reorderPoint,
        });

  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const series: ForecastPoint[] = [];

  // Last 30 days of historical sales + 7-day rolling moving average
  const entries = Array.from(stats.dailyMap.entries()); // 90 entries
  const last30StartIdx = entries.length - 30;
  for (let i = last30StartIdx; i < entries.length; i++) {
    const [isoDate, qty] = entries[i];
    const windowStart = Math.max(0, i - 6);
    const windowSlice = entries.slice(windowStart, i + 1);
    const ma7 =
      windowSlice.reduce((acc, [, val]) => acc + val, 0) / Math.max(1, windowSlice.length);

    const d = new Date(`${isoDate}T00:00:00`);
    const label = d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
    series.push({
      dateLabel: label,
      isoDate,
      historicalSales: qty,
      predictedDemand: null,
      movingAverage: Number(ma7.toFixed(1)),
    });
  }

  // Deterministic future horizon using weighted moving average + weekday factor
  let predictedTotalDemand = 0;
  for (let offset = 1; offset <= periodDays; offset++) {
    const futureDate = addDays(today, offset);
    const dow = futureDate.getDay();
    const dowFactor = dow === 0 ? 0.85 : dow === 6 ? 1.1 : 1.0;
    const predictedDay =
      stats.avgDailyDemand <= 0 ? 0 : Math.max(1, Math.round(stats.avgDailyDemand * dowFactor));
    predictedTotalDemand += predictedDay;

    series.push({
      dateLabel: futureDate.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }),
      isoDate: toIsoDate(futureDate),
      historicalSales: null,
      predictedDemand: predictedDay,
      movingAverage: stats.avgDailyDemand,
    });
  }

  const predicted7dDemand = computeDeterministicHorizonTotal(stats.avgDailyDemand, 7, today);
  const predicted15dDemand = computeDeterministicHorizonTotal(stats.avgDailyDemand, 15, today);
  const predicted30dDemand = computeDeterministicHorizonTotal(stats.avgDailyDemand, 30, today);
  const projectedEndingStock = netAvailablePosition - predictedTotalDemand;

  return {
    medicineId: medicine.id,
    medicineName: `${medicine.name} ${medicine.strength} (${medicine.brand})`,
    pharmacyId,
    pharmacyName,
    periodDays,
    avgDailyDemand: stats.avgDailyDemand,
    recent7dAvg: stats.recent7dAvg,
    recent14dAvg: stats.recent14dAvg,
    recent30dAvg: stats.recent30dAvg,
    total90dSales: stats.total90dSales,
    predictedTotalDemand,
    predicted7dDemand,
    predicted15dDemand,
    predicted30dDemand,
    nonExpiredStock,
    expiredStock,
    reservedQty,
    currentUsableStock,
    confirmedIncomingStock,
    netAvailablePosition,
    supplierLeadTimeDays: avgLeadTime,
    safetyStock,
    reorderPoint,
    daysOfCover: classified.daysOfCover,
    projectedEndingStock,
    riskLevel: classified.riskLevel,
    suggestedReorderQty: classified.suggestedReorderQty,
    predictionReason: classified.reason,
    methodName: FORECAST_METHOD_NAME,
    series,
  };
}
