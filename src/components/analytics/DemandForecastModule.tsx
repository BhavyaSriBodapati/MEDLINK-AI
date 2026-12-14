import React, { useMemo, useState } from 'react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertCircle,
  BookOpen,
  BrainCircuit,
  CalendarRange,
  Info,
  Package,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  FORECAST_FORMULA_DETAILS,
  FORECAST_LIMITATIONS,
  computeDemandForecast,
} from '../../utils/analytics';
import { KpiCard } from '../common/KpiCard';
import { ChartSkeleton } from '../common/LoadingSkeleton';
import { RiskBadge } from '../common/StatusBadge';

interface DemandForecastModuleProps {
  defaultPharmacyId?: string;
}

export const DemandForecastModule: React.FC<DemandForecastModuleProps> = ({
  defaultPharmacyId,
}) => {
  const { db } = useApp();
  const [selectedMedicineId, setSelectedMedicineId] = useState<string>(db.medicines[0]?.id ?? 'med-01');
  const [selectedPharmacyId, setSelectedPharmacyId] = useState<string>(defaultPharmacyId ?? 'ph-1');
  const [periodDays, setPeriodDays] = useState<7 | 15 | 30>(7);
  const [isUpdating, setIsUpdating] = useState(false);

  const triggerChartRefresh = (fn: () => void) => {
    setIsUpdating(true);
    fn();
    window.setTimeout(() => setIsUpdating(false), 140);
  };

  const forecast = useMemo(
    () => computeDemandForecast(db, selectedMedicineId, selectedPharmacyId, periodDays),
    [db, selectedMedicineId, selectedPharmacyId, periodDays]
  );

  const boundaryLabel = useMemo(() => {
    if (!forecast) return undefined;
    const lastHist = [...forecast.series].reverse().find((p) => p.historicalSales !== null);
    return lastHist?.dateLabel;
  }, [forecast]);

  return (
    <div className="space-y-6">
      {/* Prototype Forecast Disclaimer */}
      <div className="flex items-start gap-3 rounded-2xl border border-navy-200 bg-navy-50/80 px-5 py-3.5 text-navy-900">
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-teal-700" />
        <div className="text-xs leading-relaxed">
          <span className="font-bold">Prototype Forecast Disclaimer:</span> Predictions below use a
          deterministic moving-average baseline derived from 90 days of seeded historical sales plus
          live POS records. Values do not fluctuate randomly on reload, no accuracy percentages are
          fabricated, and this output is{' '}
          <span className="font-bold">not a clinically validated ML prediction</span>.
        </div>
      </div>

      {/* Controls */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
        <div className="grid gap-4 md:grid-cols-12">
          <div className="md:col-span-5">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Select Medicine
            </label>
            <select
              value={selectedMedicineId}
              onChange={(e) => triggerChartRefresh(() => setSelectedMedicineId(e.target.value))}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-[#f8fafc] px-3.5 py-2.5 text-sm font-medium text-navy-900 outline-none focus:border-teal-500 focus:bg-white"
            >
              {db.medicines.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} {m.strength} — {m.brand} ({m.dosageForm})
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-4">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Select Pharmacy Scope
            </label>
            <select
              value={selectedPharmacyId}
              onChange={(e) => triggerChartRefresh(() => setSelectedPharmacyId(e.target.value))}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-[#f8fafc] px-3.5 py-2.5 text-sm font-medium text-navy-900 outline-none focus:border-teal-500 focus:bg-white"
            >
              <option value="ALL">All 8 Guntur Pharmacies (Network)</option>
              {db.pharmacies.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.area})
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Forecast Horizon
            </label>
            <div className="mt-1.5 grid grid-cols-3 gap-1.5 rounded-xl border border-slate-200 bg-[#f8fafc] p-1">
              {([7, 15, 30] as const).map((days) => (
                <button
                  key={days}
                  type="button"
                  onClick={() => triggerChartRefresh(() => setPeriodDays(days))}
                  className={`rounded-lg py-1.5 text-xs font-semibold transition ${
                    periodDays === days
                      ? 'bg-navy-900 text-white shadow-sm'
                      : 'text-slate-600 hover:text-navy-900'
                  }`}
                >
                  {days} Days
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {forecast && (
        <>
          {/* KPI Metrics */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard
              title="Average Daily Demand"
              value={`${forecast.avgDailyDemand} / day`}
              subtitle={`7d: ${forecast.recent7dAvg} • 14d: ${forecast.recent14dAvg} • 30d: ${forecast.recent30dAvg}`}
              icon={TrendingUp}
              tone="teal"
            />
            <KpiCard
              title={`Predicted ${periodDays}-Day Demand`}
              value={`${forecast.predictedTotalDemand.toLocaleString()} units`}
              subtitle={`7d: ${forecast.predicted7dDemand} • 15d: ${forecast.predicted15dDemand} • 30d: ${forecast.predicted30dDemand}`}
              icon={CalendarRange}
              tone="navy"
            />
            <KpiCard
              title="Projected Stock Coverage"
              value={forecast.avgDailyDemand > 0 ? `${forecast.daysOfCover} days` : 'N/A (0 sales)'}
              subtitle={
                forecast.projectedEndingStock >= 0
                  ? `+${forecast.projectedEndingStock.toLocaleString()} units after ${periodDays}d`
                  : `${forecast.projectedEndingStock.toLocaleString()} unit deficit over ${periodDays}d`
              }
              icon={Package}
              tone={
                forecast.riskLevel === 'CRITICAL'
                  ? 'rose'
                  : forecast.riskLevel === 'HIGH' || forecast.riskLevel === 'MEDIUM'
                  ? 'amber'
                  : 'emerald'
              }
            />
            <KpiCard
              title="Reorder Point (ROP)"
              value={`${forecast.reorderPoint.toLocaleString()} units`}
              subtitle={`Lead Time: ${forecast.supplierLeadTimeDays}d • Safety: ${forecast.safetyStock} units`}
              icon={ShieldAlert}
              tone={forecast.riskLevel === 'CRITICAL' ? 'rose' : 'amber'}
            />
          </div>

          {/* Transparent Stock Accounting & Prediction Rationale */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
            <div className="flex flex-col justify-between gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center">
              <div className="flex items-center gap-2">
                <Info className="h-4 w-4 text-teal-600" />
                <h3 className="text-sm font-bold text-navy-900">
                  Usable Stock Accounting &amp; Prediction Rationale
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <RiskBadge level={forecast.riskLevel} />
                {forecast.suggestedReorderQty > 0 && (
                  <span className="rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1 text-xs font-bold text-teal-800 tabular-nums">
                    Recommended Restock: {forecast.suggestedReorderQty} units
                  </span>
                )}
              </div>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
              <div className="rounded-xl border border-slate-200 bg-[#f8fafc] p-3">
                <div className="text-[11px] font-medium text-slate-500">Non-Expired On-Hand</div>
                <div className="mt-1 text-lg font-bold text-navy-900 tabular-nums">
                  {forecast.nonExpiredStock.toLocaleString()}
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-[#f8fafc] p-3">
                <div className="text-[11px] font-medium text-slate-500">Reserved Units</div>
                <div className="mt-1 text-lg font-bold text-amber-700 tabular-nums">
                  −{forecast.reservedQty.toLocaleString()}
                </div>
              </div>
              <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-3">
                <div className="text-[11px] font-medium text-rose-700">Expired (Excluded)</div>
                <div className="mt-1 text-lg font-bold text-rose-700 tabular-nums">
                  {forecast.expiredStock.toLocaleString()}
                </div>
              </div>
              <div className="rounded-xl border border-teal-200 bg-teal-50/60 p-3">
                <div className="text-[11px] font-semibold text-teal-800">Usable Stock</div>
                <div className="mt-1 text-lg font-bold text-teal-900 tabular-nums">
                  {forecast.currentUsableStock.toLocaleString()}
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-[#f8fafc] p-3">
                <div className="text-[11px] font-medium text-slate-500">Confirmed Incoming</div>
                <div className="mt-1 text-lg font-bold text-teal-700 tabular-nums">
                  +{forecast.confirmedIncomingStock.toLocaleString()}
                </div>
              </div>
              <div className="rounded-xl border border-navy-200 bg-navy-50/60 p-3">
                <div className="text-[11px] font-semibold text-navy-800">Net Position</div>
                <div className="mt-1 text-lg font-bold text-navy-900 tabular-nums">
                  {forecast.netAvailablePosition.toLocaleString()}
                </div>
              </div>
            </div>

            <div className="mt-3.5 rounded-xl border border-slate-200 bg-[#f8fafc] px-4 py-3 text-xs leading-relaxed text-slate-700">
              <strong className="text-navy-900">Prediction Reason: </strong>
              {forecast.predictionReason}.{' '}
              <span className="text-slate-500">
                (ROP = {forecast.avgDailyDemand} × {forecast.supplierLeadTimeDays}d +{' '}
                {forecast.safetyStock} safety = {forecast.reorderPoint} units.)
              </span>
            </div>
          </div>

          {/* Combined Historical + Predicted Demand Chart */}
          {isUpdating ? (
            <ChartSkeleton />
          ) : (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
              <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                  <h3 className="text-base font-bold text-navy-900">
                    Historical Sales (30 Days) &amp; {periodDays}-Day Predicted Demand
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {forecast.medicineName} — {forecast.pharmacyName}
                  </p>
                </div>
                <div className="inline-flex items-center gap-1.5 self-start rounded-xl border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-800 sm:self-auto">
                  <BrainCircuit className="h-4 w-4 shrink-0" />
                  <span>{forecast.methodName}</span>
                </div>
              </div>

              <div className="h-80 min-h-[300px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart
                    data={forecast.series}
                    margin={{ top: 12, right: 16, left: 0, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="histFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#0f2942" stopOpacity={0.18} />
                        <stop offset="95%" stopColor="#0f2942" stopOpacity={0.02} />
                      </linearGradient>
                      <linearGradient id="predFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#0d9488" stopOpacity={0.28} />
                        <stop offset="95%" stopColor="#0d9488" stopOpacity={0.04} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis
                      dataKey="dateLabel"
                      tick={{ fontSize: 11, fill: '#64748b' }}
                      tickLine={false}
                      axisLine={{ stroke: '#cbd5e1' }}
                      minTickGap={18}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: '#64748b' }}
                      tickLine={false}
                      axisLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#ffffff',
                        borderRadius: '12px',
                        borderColor: '#cbd5e1',
                        boxShadow: '0 8px 20px -4px rgba(15, 41, 66, 0.12)',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                    {boundaryLabel && (
                      <ReferenceLine
                        x={boundaryLabel}
                        stroke="#94a3b8"
                        strokeDasharray="4 4"
                        label={{
                          value: 'Today',
                          position: 'top',
                          fill: '#475569',
                          fontSize: 11,
                        }}
                      />
                    )}
                    <Area
                      type="monotone"
                      dataKey="historicalSales"
                      name="Historical Daily Sales"
                      stroke="#0f2942"
                      strokeWidth={2}
                      fill="url(#histFill)"
                      connectNulls={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="movingAverage"
                      name="Moving Average Baseline"
                      stroke="#f59e0b"
                      strokeWidth={2}
                      dot={false}
                    />
                    <Area
                      type="monotone"
                      dataKey="predictedDemand"
                      name={`Predicted Demand (${periodDays}d Horizon)`}
                      stroke="#0d9488"
                      strokeWidth={2.5}
                      strokeDasharray="5 4"
                      fill="url(#predFill)"
                      connectNulls={false}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* Forecasting Method & Limitations Card */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <BookOpen className="h-4 w-4 text-teal-600" />
              <h3 className="text-sm font-bold text-navy-900">
                Forecasting Method &amp; Prototype Limitations
              </h3>
            </div>
            <p className="mt-3 rounded-xl border border-slate-200 bg-[#f8fafc] px-4 py-2.5 font-mono text-xs text-navy-900">
              {FORECAST_FORMULA_DETAILS}
            </p>
            <ul className="mt-3 space-y-2 text-xs text-slate-600">
              {FORECAST_LIMITATIONS.map((lim) => (
                <li key={lim} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-teal-600" />
                  <span>{lim}</span>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </div>
  );
};
