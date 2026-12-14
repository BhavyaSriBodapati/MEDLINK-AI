import {
  AvailabilityStatus,
  ExpiryRecord,
  MediLinkDatabase,
  Medicine,
  RiskLevel,
  ShortageAnalysis,
} from '../types';
import { computeDemandForecast } from './analytics';

export interface StructuredAssistantItem {
  id: string;
  title: string;
  subtitle: string;
  quantityLabel: string;
  riskLevel?: RiskLevel;
  availabilityStatus?: AvailabilityStatus;
  explanation: string;
}

export interface AssistantHighlight {
  label: string;
  value: string;
  tone?: 'critical' | 'warning' | 'good' | 'neutral';
}

export interface AssistantReply {
  intent:
    | 'urgent_restock'
    | 'critical_reason'
    | 'inventory_lookup'
    | 'expiry_monitoring'
    | 'demand_forecast'
    | 'regional_availability'
    | 'medical_guardrail'
    | 'overview';
  answer: string;
  highlights: AssistantHighlight[];
  structuredItems: StructuredAssistantItem[];
  sourceNote: string;
  engineMode: 'local' | 'gemini';
  groundedPayload?: Record<string, unknown>;
}

export const SUGGESTED_QUESTIONS = [
  'Which medicines require urgent restocking?',
  'Why is Paracetamol marked critical?',
  'What is the current inventory of Insulin Glargine?',
  'Which batches are expiring soon?',
  'What is the predicted demand for the next 7, 15 or 30 days?',
  'Which pharmacies have the highest reported availability?',
];

const MEDICAL_ADVICE_KEYWORDS = [
  'dosage',
  'dose',
  'should i take',
  'prescribe',
  'prescription',
  'side effect',
  'symptoms',
  'diagnose',
  'diagnosis',
  'treat my',
  'cure',
  'pregnant',
  'overdose',
  'interaction',
];

function matchMedicineFromQuery(query: string, medicines: Medicine[]): Medicine | undefined {
  const q = query.toLowerCase();
  // Match longer / more specific names first (e.g., "Paracetamol Syrup" before "Paracetamol")
  const sorted = [...medicines].sort((a, b) => b.name.length - a.name.length);
  return sorted.find(
    (m) =>
      q.includes(m.name.toLowerCase()) ||
      q.includes(m.brand.toLowerCase()) ||
      q.includes(m.genericName.toLowerCase())
  );
}

/**
 * 1. Dedicated Inventory Lookup Function
 */
export function getInventoryLookup(
  medicine: Medicine,
  analyses: ShortageAnalysis[],
  activePharmacyId?: string
): {
  totalUsable: number;
  totalReserved: number;
  totalExpiredExcluded: number;
  totalIncomingPO: number;
  rows: ShortageAnalysis[];
} {
  const rows = analyses
    .filter(
      (a) =>
        a.medicineId === medicine.id &&
        (!activePharmacyId || a.pharmacyId === activePharmacyId)
    )
    .sort((a, b) => b.usableStock - a.usableStock);

  return {
    totalUsable: rows.reduce((s, r) => s + r.usableStock, 0),
    totalReserved: rows.reduce((s, r) => s + r.reservedQty, 0),
    totalExpiredExcluded: rows.reduce((s, r) => s + r.expiredStock, 0),
    totalIncomingPO: rows.reduce((s, r) => s + r.confirmedIncomingStock, 0),
    rows,
  };
}

/**
 * 2. Dedicated Shortage Alerts Retrieval Function
 */
export function getShortageAlertsSummary(
  analyses: ShortageAnalysis[],
  activePharmacyId?: string
): {
  urgent: ShortageAnalysis[];
  critical: ShortageAnalysis[];
  high: ShortageAnalysis[];
} {
  const scoped = activePharmacyId
    ? analyses.filter((a) => a.pharmacyId === activePharmacyId)
    : analyses;
  const critical = scoped.filter((a) => a.riskLevel === 'CRITICAL');
  const high = scoped.filter((a) => a.riskLevel === 'HIGH');
  return {
    urgent: [...critical, ...high],
    critical,
    high,
  };
}

/**
 * 3. Dedicated Forecasting Retrieval Function (7, 15, and 30 days)
 */
export function getDemandForecastSummary(
  db: MediLinkDatabase,
  analyses: ShortageAnalysis[],
  medicine?: Medicine,
  activePharmacyId?: string
) {
  const scopeId = activePharmacyId ?? 'ALL';
  if (medicine) {
    const fc7 = computeDemandForecast(db, medicine.id, scopeId, 7);
    const fc15 = computeDemandForecast(db, medicine.id, scopeId, 15);
    const fc30 = computeDemandForecast(db, medicine.id, scopeId, 30);
    return { mode: 'single' as const, fc7, fc15, fc30 };
  }

  const scoped = activePharmacyId
    ? analyses.filter((a) => a.pharmacyId === activePharmacyId)
    : analyses;
  const total7d = scoped.reduce((s, a) => s + a.predictedDemand7d, 0);
  const total15d = scoped.reduce((s, a) => s + a.predictedDemand15d, 0);
  const total30d = scoped.reduce((s, a) => s + a.predictedDemand30d, 0);
  const topVelocity = [...scoped].sort((a, b) => b.avgDailyDemand - a.avgDailyDemand).slice(0, 5);

  return {
    mode: 'network' as const,
    total7d,
    total15d,
    total30d,
    topVelocity,
  };
}

/**
 * 4. Dedicated Expiry Monitoring Retrieval Function
 */
export function getExpiryMonitoringSummary(
  expiryRecords: ExpiryRecord[],
  activePharmacyId?: string
) {
  const scoped = activePharmacyId
    ? expiryRecords.filter((e) => e.pharmacyId === activePharmacyId)
    : expiryRecords;
  const expired = scoped.filter((e) => e.bucket === 'EXPIRED');
  const expiring7d = scoped.filter((e) => e.bucket === 'EXPIRING_7D');
  const expiring30d = scoped.filter((e) => e.bucket === 'EXPIRING_30D');
  return {
    expired,
    expiring7d,
    expiring30d,
    soonList: [...expiring7d, ...expiring30d],
  };
}

/**
 * 5. Dedicated Regional Availability Retrieval Function
 */
export function getRegionalAvailabilitySummary(
  db: MediLinkDatabase,
  analyses: ShortageAnalysis[]
) {
  return db.pharmacies
    .map((ph) => {
      const rows = analyses.filter((a) => a.pharmacyId === ph.id);
      const availableCount = rows.filter((a) => a.availabilityStatus === 'Available').length;
      const inStockCount = rows.filter((a) => a.usableStock > 0).length;
      const totalUsableUnits = rows.reduce((s, a) => s + a.usableStock, 0);
      const criticalCount = rows.filter((a) => a.riskLevel === 'CRITICAL').length;
      const availabilityRate =
        rows.length > 0 ? Math.round((availableCount / rows.length) * 100) : 0;
      return {
        pharmacy: ph,
        trackedSkus: rows.length,
        availableCount,
        inStockCount,
        totalUsableUnits,
        criticalCount,
        availabilityRate,
      };
    })
    .sort((a, b) => {
      if (b.availabilityRate !== a.availabilityRate) {
        return b.availabilityRate - a.availabilityRate;
      }
      return b.totalUsableUnits - a.totalUsableUnits;
    });
}

/**
 * Synchronous deterministic local assistant engine.
 * Always executes dedicated data-retrieval functions before composing explanations.
 */
export function generateAssistantReply(
  question: string,
  db: MediLinkDatabase,
  analyses: ShortageAnalysis[],
  expiryRecords: ExpiryRecord[],
  activePharmacyId?: string
): AssistantReply {
  const q = question.trim().toLowerCase();

  // Safety guardrail against clinical / medical advice requests
  if (MEDICAL_ADVICE_KEYWORDS.some((kw) => q.includes(kw))) {
    return {
      intent: 'medical_guardrail',
      answer:
        'I cannot provide medical advice, diagnoses, or dosage recommendations. MEDILINK AI Assistant only reports live inventory, deterministic demand forecasts, shortage calculations, and batch expiry tracking stored in this platform. Please consult a licensed physician or pharmacist for clinical guidance.',
      highlights: [],
      structuredItems: [],
      sourceNote: 'Safety Guardrail — Supply Analytics Only (No Medical Advice)',
      engineMode: 'local',
    };
  }

  const scopeLabel = activePharmacyId
    ? db.pharmacies.find((p) => p.id === activePharmacyId)?.name ?? 'Selected Pharmacy'
    : 'All 8 Participating Guntur Pharmacies (Simulated Demo Data)';

  const matchedMed = matchMedicineFromQuery(q, db.medicines);

  // Intent A: Why is a particular medicine marked critical / at risk / alert explanation?
  if (
    matchedMed &&
    (q.includes('why') ||
      q.includes('critical') ||
      q.includes('shortage') ||
      q.includes('alert') ||
      q.includes('risk') ||
      q.includes('explain'))
  ) {
    const lookup = getInventoryLookup(matchedMed, analyses);
    const criticalOnes = lookup.rows.filter((r) => r.riskLevel === 'CRITICAL');
    const focusList = criticalOnes.length > 0 ? criticalOnes : lookup.rows.slice(0, 4);
    const lead = focusList[0];

    if (criticalOnes.length > 0 && lead) {
      const structuredItems: StructuredAssistantItem[] = criticalOnes.map((c) => ({
        id: c.id,
        title: `${c.medicineName} ${c.strength} (${c.brand})`,
        subtitle: `${c.pharmacyName} • ${c.pharmacyArea}`,
        quantityLabel: `${c.usableStock} usable (${c.confirmedIncomingStock} PO)`,
        riskLevel: c.riskLevel,
        availabilityStatus: c.availabilityStatus,
        explanation: c.explanation,
      }));

      return {
        intent: 'critical_reason',
        answer: `${matchedMed.name} ${matchedMed.strength} (${matchedMed.brand}) is marked CRITICAL at ${criticalOnes.length} pharmacy location(s) because usable or net stock is below lead-time demand or depleted.`,
        highlights: [
          {
            label: 'Critical Pharmacies',
            value: `${criticalOnes.length} / ${lookup.rows.length}`,
            tone: 'critical',
          },
          { label: 'Usable Stock (Lead)', value: `${lead.usableStock} units`, tone: 'critical' },
          { label: 'Reorder Point (ROP)', value: `${lead.reorderPoint} units`, tone: 'warning' },
          {
            label: 'Suggested Restock',
            value: `${lead.suggestedReorderQty} units`,
            tone: 'neutral',
          },
        ],
        structuredItems,
        sourceNote: `Shortage Prediction Engine • ${matchedMed.name}`,
        engineMode: 'local',
        groundedPayload: {
          medicine: `${matchedMed.name} ${matchedMed.strength}`,
          criticalCount: criticalOnes.length,
          entries: structuredItems,
        },
      };
    }

    if (lead) {
      const atRiskOnes = lookup.rows.filter(
        (r) => r.riskLevel === 'HIGH' || r.riskLevel === 'MEDIUM'
      );
      const shownRows = (atRiskOnes.length > 0 ? atRiskOnes : focusList).slice(0, 4);
      const highest = shownRows[0];
      return {
        intent: 'critical_reason',
        answer:
          atRiskOnes.length > 0
            ? `${matchedMed.name} ${matchedMed.strength} is not marked CRITICAL, but it is flagged ${highest.riskLevel} risk at ${atRiskOnes.length} pharmacy location(s) based on usable stock vs. Reorder Point.`
            : `${matchedMed.name} ${matchedMed.strength} is not currently marked CRITICAL in the 8 participating Guntur pharmacies. The tightest stock position is at ${highest.pharmacyName} (${highest.riskLevel}).`,
        highlights: [
          {
            label: 'Highest Risk Found',
            value: highest.riskLevel,
            tone: highest.riskLevel === 'HIGH' ? 'warning' : 'good',
          },
          { label: 'Network Usable Stock', value: `${lookup.totalUsable} units`, tone: 'good' },
          { label: 'Lead ROP', value: `${highest.reorderPoint} units`, tone: 'neutral' },
        ],
        structuredItems: shownRows.map((r) => ({
          id: r.id,
          title: `${r.medicineName} ${r.strength}`,
          subtitle: `${r.pharmacyName} • ${r.pharmacyArea}`,
          quantityLabel: `${r.usableStock} usable (ROP: ${r.reorderPoint})`,
          riskLevel: r.riskLevel,
          availabilityStatus: r.availabilityStatus,
          explanation: r.explanation,
        })),
        sourceNote: `Shortage Prediction Engine • ${matchedMed.name}`,
        engineMode: 'local',
      };
    }
  }

  // Intent B: Current inventory of a selected medicine
  if (
    matchedMed &&
    (q.includes('inventory') ||
      q.includes('current') ||
      q.includes('stock') ||
      q.includes('how much') ||
      q.includes('how many') ||
      q.includes('available') ||
      q.includes('where')) &&
    !q.includes('demand') &&
    !q.includes('forecast') &&
    !q.includes('predict')
  ) {
    const lookup = getInventoryLookup(matchedMed, analyses, activePharmacyId);
    const structuredItems: StructuredAssistantItem[] = lookup.rows.slice(0, 6).map((r) => ({
      id: r.id,
      title: `${r.pharmacyName} (${r.pharmacyArea})`,
      subtitle: `${r.medicineName} ${r.strength} • Lead Time: ${r.supplierLeadTimeDays}d`,
      quantityLabel: `${r.usableStock} usable (${r.reservedQty} reserved)`,
      riskLevel: r.riskLevel,
      availabilityStatus: r.availabilityStatus,
      explanation: `${r.nonExpiredStock} non-expired − ${r.reservedQty} reserved${
        r.expiredStock > 0 ? ` (${r.expiredStock} expired excluded)` : ''
      }${
        r.confirmedIncomingStock > 0 ? ` + ${r.confirmedIncomingStock} incoming PO` : ''
      }. Coverage: ${r.avgDailyDemand > 0 ? `${r.daysOfCover} days` : 'N/A'}.`,
    }));

    return {
      intent: 'inventory_lookup',
      answer: `Current inventory for ${matchedMed.name} ${matchedMed.strength} (${matchedMed.brand}) across ${
        activePharmacyId ? scopeLabel : `${lookup.rows.length} participating Guntur pharmacies`
      }: ${lookup.totalUsable.toLocaleString()} usable units (${lookup.totalReserved} reserved, ${lookup.totalExpiredExcluded} expired excluded, ${lookup.totalIncomingPO} confirmed incoming PO units).`,
      highlights: [
        { label: 'Total Usable Stock', value: `${lookup.totalUsable} units`, tone: lookup.totalUsable > 0 ? 'good' : 'critical' },
        { label: 'Reserved Units', value: `${lookup.totalReserved}`, tone: 'neutral' },
        { label: 'Expired Excluded', value: `${lookup.totalExpiredExcluded}`, tone: lookup.totalExpiredExcluded > 0 ? 'warning' : 'good' },
        { label: 'Confirmed Incoming PO', value: `+${lookup.totalIncomingPO}`, tone: 'neutral' },
      ],
      structuredItems,
      sourceNote: `Live Inventory Lookup • ${matchedMed.name}`,
      engineMode: 'local',
      groundedPayload: {
        medicine: `${matchedMed.name} ${matchedMed.strength}`,
        totalUsable: lookup.totalUsable,
        totalReserved: lookup.totalReserved,
        totalExpiredExcluded: lookup.totalExpiredExcluded,
        locations: structuredItems,
      },
    };
  }

  // Intent C: Urgent restocking / shortage alerts
  if (q.includes('urgent') || q.includes('restock') || q.includes('reorder') || q.includes('shortage')) {
    const alerts = getShortageAlertsSummary(analyses, activePharmacyId);
    if (alerts.urgent.length === 0) {
      return {
        intent: 'urgent_restock',
        answer: `No medicines currently require urgent restocking in ${scopeLabel}. All tracked items exceed their calculated Reorder Points.`,
        highlights: [{ label: 'Urgent Alerts', value: '0', tone: 'good' }],
        structuredItems: [],
        sourceNote: `Shortage Prediction Engine • ${scopeLabel}`,
        engineMode: 'local',
      };
    }

    const structuredItems: StructuredAssistantItem[] = alerts.urgent.slice(0, 6).map((u) => ({
      id: u.id,
      title: `${u.medicineName} ${u.strength} (${u.brand})`,
      subtitle: `${u.pharmacyName} • ${u.pharmacyArea}`,
      quantityLabel: `Usable: ${u.usableStock} | Order: ${u.suggestedReorderQty}`,
      riskLevel: u.riskLevel,
      availabilityStatus: u.availabilityStatus,
      explanation: `${u.reason}. ROP = ${u.reorderPoint} units (${u.avgDailyDemand}/day × ${u.supplierLeadTimeDays}d + ${u.safetyStock} safety).`,
    }));

    return {
      intent: 'urgent_restock',
      answer: `Identified ${alerts.urgent.length} urgent restocking alert(s) (${alerts.critical.length} CRITICAL, ${alerts.high.length} HIGH) in ${scopeLabel}. Immediate action is recommended on the top items below.`,
      highlights: [
        { label: 'Critical Alerts', value: `${alerts.critical.length}`, tone: 'critical' },
        { label: 'High Risk Alerts', value: `${alerts.high.length}`, tone: 'warning' },
        {
          label: 'Top Priority Item',
          value: `${alerts.urgent[0].medicineName}`,
          tone: 'neutral',
        },
        {
          label: 'Top Suggested Order',
          value: `${alerts.urgent[0].suggestedReorderQty} units`,
          tone: 'neutral',
        },
      ],
      structuredItems,
      sourceNote: `Shortage Prediction Engine • ${scopeLabel}`,
      engineMode: 'local',
      groundedPayload: {
        scope: scopeLabel,
        criticalCount: alerts.critical.length,
        highCount: alerts.high.length,
        topItems: structuredItems,
      },
    };
  }

  // Intent D: Expiry monitoring
  if (q.includes('expir') || q.includes('fefo')) {
    const exp = getExpiryMonitoringSummary(expiryRecords, activePharmacyId);
    const total7Units = exp.expiring7d.reduce((s, e) => s + e.quantity, 0);
    const total30Units = exp.expiring30d.reduce((s, e) => s + e.quantity, 0);
    const totalExpUnits = exp.expired.reduce((s, e) => s + e.quantity, 0);

    const structuredItems: StructuredAssistantItem[] = [...exp.soonList, ...exp.expired]
      .slice(0, 6)
      .map((e) => ({
        id: e.batchId,
        title: `${e.medicineName} ${e.strength} • Batch ${e.batchNumber}`,
        subtitle: `${e.pharmacyName} • Expires ${e.expiryDate}`,
        quantityLabel: `${e.quantity} units (${
          e.daysUntilExpiry <= 0 ? 'EXPIRED' : `${e.daysUntilExpiry}d left`
        })`,
        riskLevel:
          e.bucket === 'EXPIRED' || e.bucket === 'EXPIRING_7D' ? 'CRITICAL' : 'MEDIUM',
        explanation: e.fefoSuggestion,
      }));

    return {
      intent: 'expiry_monitoring',
      answer: `Expiry & FEFO scan in ${scopeLabel}: ${exp.expiring7d.length} batch(es) (${total7Units} units) expire within 7 days, ${exp.expiring30d.length} batch(es) (${total30Units} units) expire in 8–30 days, and ${exp.expired.length} expired batch(es) (${totalExpUnits} units) are excluded from usable inventory.`,
      highlights: [
        {
          label: 'Expiring ≤ 7 Days',
          value: `${exp.expiring7d.length} batches`,
          tone: exp.expiring7d.length > 0 ? 'critical' : 'good',
        },
        {
          label: 'Expiring 8–30 Days',
          value: `${exp.expiring30d.length} batches`,
          tone: exp.expiring30d.length > 0 ? 'warning' : 'good',
        },
        {
          label: 'Expired (Excluded)',
          value: `${exp.expired.length} batches`,
          tone: exp.expired.length > 0 ? 'critical' : 'good',
        },
      ],
      structuredItems,
      sourceNote: `Batch Expiry & FEFO Monitor • ${scopeLabel}`,
      engineMode: 'local',
      groundedPayload: {
        scope: scopeLabel,
        expiring7dCount: exp.expiring7d.length,
        expiring30dCount: exp.expiring30d.length,
        expiredCount: exp.expired.length,
        batches: structuredItems,
      },
    };
  }

  // Intent E: Demand forecasting (7, 15, or 30 days)
  if (q.includes('demand') || q.includes('forecast') || q.includes('predict')) {
    const fcSummary = getDemandForecastSummary(db, analyses, matchedMed, activePharmacyId);

    if (fcSummary.mode === 'single' && fcSummary.fc7 && fcSummary.fc15 && fcSummary.fc30) {
      const { fc7, fc15, fc30 } = fcSummary;
      return {
        intent: 'demand_forecast',
        answer: `Deterministic moving-average demand forecast for ${fc7.medicineName} (${fc7.pharmacyName}): 7-day demand = ${fc7.predictedTotalDemand} units, 15-day demand = ${fc15.predictedTotalDemand} units, and 30-day demand = ${fc30.predictedTotalDemand} units at ${fc7.avgDailyDemand} units/day.`,
        highlights: [
          { label: '7-Day Forecast', value: `${fc7.predictedTotalDemand} units`, tone: 'neutral' },
          { label: '15-Day Forecast', value: `${fc15.predictedTotalDemand} units`, tone: 'neutral' },
          { label: '30-Day Forecast', value: `${fc30.predictedTotalDemand} units`, tone: 'neutral' },
          {
            label: 'Usable Stock',
            value: `${fc7.currentUsableStock} units`,
            tone: fc7.currentUsableStock < fc7.predictedTotalDemand ? 'warning' : 'good',
          },
        ],
        structuredItems: [
          {
            id: fc7.medicineId,
            title: fc7.medicineName,
            subtitle: fc7.pharmacyName,
            quantityLabel: `${fc7.avgDailyDemand}/day ADD • Cover: ${fc7.daysOfCover}d`,
            riskLevel: fc7.riskLevel,
            explanation: `Method: ${fc7.methodName}. Net Position = ${fc7.netAvailablePosition} units vs ROP ${fc7.reorderPoint} units. Prototype baseline only (not clinically validated).`,
          },
        ],
        sourceNote: 'Deterministic Moving-Average Forecast Engine',
        engineMode: 'local',
        groundedPayload: {
          medicine: fc7.medicineName,
          avgDailyDemand: fc7.avgDailyDemand,
          forecast7d: fc7.predictedTotalDemand,
          forecast15d: fc15.predictedTotalDemand,
          forecast30d: fc30.predictedTotalDemand,
          usableStock: fc7.currentUsableStock,
        },
      };
    }

    if (fcSummary.mode === 'network') {
      const structuredItems: StructuredAssistantItem[] = fcSummary.topVelocity.map((a) => ({
        id: a.id,
        title: `${a.medicineName} ${a.strength}`,
        subtitle: `${a.pharmacyName} (${a.pharmacyArea})`,
        quantityLabel: `7d: ${a.predictedDemand7d} | 15d: ${a.predictedDemand15d} | 30d: ${a.predictedDemand30d}`,
        riskLevel: a.riskLevel,
        availabilityStatus: a.availabilityStatus,
        explanation: `Weighted ADD = ${a.avgDailyDemand}/day. Current Usable Stock = ${a.usableStock} units (${a.daysOfCover}d cover).`,
      }));

      return {
        intent: 'demand_forecast',
        answer: `Aggregate predicted demand across ${scopeLabel} using the deterministic 7/14/30-day weighted moving-average baseline: ${fcSummary.total7d.toLocaleString()} units (7 days), ${fcSummary.total15d.toLocaleString()} units (15 days), and ${fcSummary.total30d.toLocaleString()} units (30 days).`,
        highlights: [
          { label: '7-Day Total', value: `${fcSummary.total7d.toLocaleString()} units`, tone: 'neutral' },
          { label: '15-Day Total', value: `${fcSummary.total15d.toLocaleString()} units`, tone: 'neutral' },
          { label: '30-Day Total', value: `${fcSummary.total30d.toLocaleString()} units`, tone: 'neutral' },
        ],
        structuredItems,
        sourceNote: `Deterministic Forecast Engine • ${scopeLabel}`,
        engineMode: 'local',
        groundedPayload: {
          scope: scopeLabel,
          total7d: fcSummary.total7d,
          total15d: fcSummary.total15d,
          total30d: fcSummary.total30d,
          topVelocity: structuredItems,
        },
      };
    }
  }

  // Intent F: Pharmacies with highest reported availability / regional availability
  if (
    q.includes('pharmac') ||
    q.includes('highest') ||
    q.includes('availability') ||
    q.includes('available') ||
    q.includes('region') ||
    q.includes('guntur')
  ) {
    const regional = getRegionalAvailabilitySummary(db, analyses);
    const structuredItems: StructuredAssistantItem[] = regional.map((r, idx) => ({
      id: r.pharmacy.id,
      title: `#${idx + 1} ${r.pharmacy.name} (${r.pharmacy.area})`,
      subtitle: `${r.availableCount}/${r.trackedSkus} SKUs Available • ${r.criticalCount} Critical`,
      quantityLabel: `${r.availabilityRate}% (${r.totalUsableUnits.toLocaleString()} units)`,
      riskLevel: r.criticalCount >= 3 ? 'CRITICAL' : r.criticalCount > 0 ? 'HIGH' : 'LOW',
      explanation: `${r.inStockCount} of ${r.trackedSkus} medicines have usable non-expired stock. Simulated Guntur demo pharmacy; unreported locations are not implied to have shortages.`,
    }));

    const top = regional[0];
    return {
      intent: 'regional_availability',
      answer: `Reported availability ranking across all ${regional.length} participating Guntur pharmacies (Simulated Demo Data): ${top.pharmacy.name} (${top.pharmacy.area}) leads with ${top.availabilityRate}% SKU availability and ${top.totalUsableUnits.toLocaleString()} usable units.`,
      highlights: [
        { label: 'Top Pharmacy', value: top.pharmacy.name, tone: 'good' },
        { label: 'Top Availability', value: `${top.availabilityRate}%`, tone: 'good' },
        { label: 'Participating Hubs', value: `${regional.length} (Guntur)`, tone: 'neutral' },
      ],
      structuredItems: structuredItems.slice(0, 6),
      sourceNote: 'Regional Availability Monitor (Simulated Guntur Demo Data)',
      engineMode: 'local',
      groundedPayload: {
        topPharmacy: top.pharmacy.name,
        rankings: structuredItems.slice(0, 6),
      },
    };
  }

  // Fallback Overview using live retrieval functions
  const alerts = getShortageAlertsSummary(analyses, activePharmacyId);
  const exp = getExpiryMonitoringSummary(expiryRecords, activePharmacyId);
  const regional = getRegionalAvailabilitySummary(db, analyses);

  return {
    intent: 'overview',
    answer: `Live supply snapshot for ${scopeLabel}: tracking ${db.medicines.length} medicines across ${db.pharmacies.length} simulated Guntur pharmacies with ${alerts.critical.length} CRITICAL alerts, ${alerts.high.length} HIGH alerts, and ${exp.soonList.length} batches expiring within 30 days. Ask any of the suggested questions below to inspect exact records.`,
    highlights: [
      {
        label: 'Critical Alerts',
        value: `${alerts.critical.length}`,
        tone: alerts.critical.length > 0 ? 'critical' : 'good',
      },
      {
        label: 'High Risk Alerts',
        value: `${alerts.high.length}`,
        tone: alerts.high.length > 0 ? 'warning' : 'good',
      },
      {
        label: 'Expiring ≤ 30d',
        value: `${exp.soonList.length} batches`,
        tone: exp.soonList.length > 0 ? 'warning' : 'good',
      },
      {
        label: 'Top Availability Hub',
        value: regional[0]?.pharmacy.area ?? 'Guntur',
        tone: 'good',
      },
    ],
    structuredItems: [],
    sourceNote: `Live Platform State • ${scopeLabel}`,
    engineMode: 'local',
  };
}

/**
 * Optional natural-language layer over retrieved deterministic facts.
 * Calls the server-only /api/gemini-narrate middleware; falls back cleanly to local
 * deterministic phrasing if no server GEMINI_API_KEY is configured or on static hosting.
 */
export async function generateConversationalReply(
  question: string,
  db: MediLinkDatabase,
  analyses: ShortageAnalysis[],
  expiryRecords: ExpiryRecord[],
  activePharmacyId?: string
): Promise<AssistantReply> {
  // Step 1: ALWAYS retrieve verified facts & deterministic reply first
  const localReply = generateAssistantReply(
    question,
    db,
    analyses,
    expiryRecords,
    activePharmacyId
  );

  // Never override safety guardrail or empty overview
  if (localReply.intent === 'medical_guardrail' || !localReply.groundedPayload) {
    return localReply;
  }

  // Step 2: Optional server-side Gemini NLG over verified facts only
  try {
    const resp = await fetch('/api/gemini-narrate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        question,
        groundedFacts: localReply.groundedPayload,
        fallbackAnswer: localReply.answer,
      }),
    });
    if (!resp.ok) return localReply;
    const data = (await resp.json()) as { mode?: 'gemini' | 'local'; text?: string };
    if (data.mode === 'gemini' && data.text) {
      return {
        ...localReply,
        answer: data.text,
        engineMode: 'gemini',
        sourceNote: `${localReply.sourceNote} • Gemini NLG over Verified Data`,
      };
    }
  } catch {
    // Graceful fallback when running as static build without proxy
  }

  return localReply;
}
