import React, { useMemo } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  Building2,
  Database,
  MapPin,
  Pill,
  ShieldAlert,
  TrendingDown,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { getNetworkDailySalesTrend } from '../../utils/analytics';
import { DemandForecastModule } from '../analytics/DemandForecastModule';
import { ShortagePredictionModule } from '../analytics/ShortagePredictionModule';
import { KpiCard } from '../common/KpiCard';
import { ToastState } from '../common/ToastBanner';
import { ExpiryManagementModule } from '../pharmacy/ExpiryManagementModule';

interface AdminDashboardProps {
  activeTab: string;
  onNotify: (toast: ToastState) => void;
}

const tooltipStyle = {
  backgroundColor: '#ffffff',
  borderRadius: '12px',
  borderColor: '#cbd5e1',
  boxShadow: '0 8px 20px -4px rgba(15, 41, 66, 0.12)',
  fontSize: '12px',
};

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ activeTab, onNotify }) => {
  const { db, shortageAnalyses, expiryRecords } = useApp();

  const totalPharmacies = db.pharmacies.length;
  const totalMedicines = db.medicines.length;
  const criticalCount = shortageAnalyses.filter((a) => a.riskLevel === 'CRITICAL').length;
  const lowStockCount = shortageAnalyses.filter(
    (a) => a.availabilityStatus === 'Low Stock' || a.availabilityStatus === 'Out of Stock'
  ).length;

  const availabilityStats = useMemo(() => {
    const counts = {
      Available: 0,
      'Low Stock': 0,
      'Out of Stock': 0,
      'Verification Pending': 0,
    };
    for (const a of shortageAnalyses) {
      counts[a.availabilityStatus] += 1;
    }
    return [
      { name: 'Available', count: counts.Available, color: '#0d9488' },
      { name: 'Low Stock', count: counts['Low Stock'], color: '#f59e0b' },
      { name: 'Out of Stock', count: counts['Out of Stock'], color: '#e11d48' },
      { name: 'Verification Pending', count: counts['Verification Pending'], color: '#64748b' },
    ];
  }, [shortageAnalyses]);

  const pharmacyStats = useMemo(() => {
    return db.pharmacies.map((ph) => {
      const rows = shortageAnalyses.filter((a) => a.pharmacyId === ph.id);
      const exp = expiryRecords.filter(
        (e) =>
          e.pharmacyId === ph.id &&
          (e.bucket === 'EXPIRING_7D' || e.bucket === 'EXPIRING_30D' || e.bucket === 'EXPIRED')
      );
      const usableUnits = rows.reduce((s, r) => s + r.usableStock, 0);
      const availableSkus = rows.filter((r) => r.availabilityStatus === 'Available').length;
      const lowOrOutSkus = rows.filter(
        (r) => r.availabilityStatus === 'Low Stock' || r.availabilityStatus === 'Out of Stock'
      ).length;
      const criticalAlerts = rows.filter((r) => r.riskLevel === 'CRITICAL').length;
      const availabilityPct = rows.length > 0 ? Math.round((availableSkus / rows.length) * 100) : 0;

      return {
        ...ph,
        trackedSkus: rows.length,
        usableUnits,
        availableSkus,
        lowOrOutSkus,
        criticalAlerts,
        expiringCount: exp.length,
        availabilityPct,
      };
    });
  }, [db.pharmacies, shortageAnalyses, expiryRecords]);

  const regionalChartData = useMemo(
    () =>
      pharmacyStats.map((p) => ({
        area: p.area,
        Available: p.availableSkus,
        'Low/Out': p.lowOrOutSkus,
        Critical: p.criticalAlerts,
      })),
    [pharmacyStats]
  );

  const networkDemandTrend = useMemo(
    () => getNetworkDailySalesTrend(db, 30),
    [db]
  );

  return (
    <div className="space-y-6">
      {/* SIMULATED DEMO DATA Banner */}
      <div className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-5 py-4 text-amber-950 shadow-sm">
        <Database className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
        <div className="text-xs leading-relaxed">
          <span className="inline-block rounded bg-amber-200/80 px-1.5 py-0.5 font-bold uppercase tracking-wider text-amber-950">
            SIMULATED DEMO DATA
          </span>{' '}
          All 8 Guntur district pharmacies, batch quantities, regional availability figures, and
          demand trends below are simulated prototype records.{' '}
          <strong className="font-semibold">
            Unreported Guntur locations or non-participating pharmacies are not tracked and are
            never implied to have confirmed shortages.
          </strong>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          title="Participating Pharmacies"
          value={totalPharmacies}
          subtitle="Guntur District (Simulated)"
          icon={Building2}
          tone="navy"
        />
        <KpiCard
          title="Medicines Tracked"
          value={totalMedicines}
          subtitle={`${shortageAnalyses.length} pharmacy-SKU records`}
          icon={Pill}
          tone="teal"
        />
        <KpiCard
          title="Critical Shortage Alerts"
          value={criticalCount}
          subtitle="Immediate replenishment risk"
          icon={ShieldAlert}
          tone="rose"
        />
        <KpiCard
          title="Low / Out-of-Stock SKUs"
          value={lowStockCount}
          subtitle="Across participating hubs"
          icon={TrendingDown}
          tone="amber"
        />
      </div>

      {/* TAB 1: NETWORK OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Medicine Availability Pie / Donut */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card lg:col-span-5">
              <h3 className="text-base font-bold text-navy-900">
                Network Medicine Availability Statistics
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Distribution across {shortageAnalyses.length} reported pharmacy-medicine records
              </p>

              <div className="mt-4 h-64 min-h-[256px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={availabilityStats}
                      dataKey="count"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={56}
                      outerRadius={88}
                      paddingAngle={3}
                    >
                      {availabilityStats.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={tooltipStyle} />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Regional Availability Visualization (Guntur Areas) */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card lg:col-span-7">
              <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                <div>
                  <h3 className="text-base font-bold text-navy-900">
                    Regional Availability — Guntur District Areas (Simulated)
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Reported SKU health per participating zone; non-participating zones have no data.
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 self-start rounded-full border border-slate-200 bg-[#f8fafc] px-2.5 py-1 text-[11px] font-semibold text-slate-700 sm:self-auto">
                  <MapPin className="h-3 w-3 text-teal-600" />
                  8 Reported Zones
                </span>
              </div>

              <div className="mt-4 h-64 min-h-[256px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={regionalChartData}
                    margin={{ top: 8, right: 10, left: -10, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis
                      dataKey="area"
                      tick={{ fontSize: 10, fill: '#475569' }}
                      tickLine={false}
                      axisLine={{ stroke: '#cbd5e1' }}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: '#475569' }}
                      tickLine={false}
                      axisLine={false}
                    />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Bar dataKey="Available" stackId="a" fill="#0d9488" radius={[0, 0, 0, 0]} />
                    <Bar dataKey="Low/Out" stackId="a" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* 30-Day Network Demand Trend */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
            <h3 className="text-base font-bold text-navy-900">
              30-Day Aggregate Dispensing &amp; Demand Trend (Guntur Demo Network)
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Combined daily units dispensed across all 30 medicines and 8 simulated pharmacies
            </p>
            <div className="mt-4 h-64 min-h-[256px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={networkDemandTrend}
                  margin={{ top: 10, right: 16, left: 0, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="adminTrendFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0f2942" stopOpacity={0.2} />
                      <stop offset="95%" stopColor="#0f2942" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis
                    dataKey="date"
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    tickLine={false}
                    axisLine={{ stroke: '#cbd5e1' }}
                    minTickGap={14}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Area
                    type="monotone"
                    dataKey="totalUnits"
                    name="Total Units Dispensed"
                    stroke="#0f2942"
                    strokeWidth={2.5}
                    fill="url(#adminTrendFill)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Pharmacy Inventory Status Table */}
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card">
            <div className="flex flex-col justify-between gap-2 border-b border-slate-100 px-6 py-4 sm:flex-row sm:items-center">
              <div>
                <h3 className="text-base font-bold text-navy-900">
                  Participating Guntur Pharmacies — Inventory Status (Simulated Demo Data)
                </h3>
                <p className="text-xs text-slate-500">
                  Unreported Guntur pharmacies outside these 8 demo sites are marked outside network
                  coverage.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 self-start rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 sm:self-auto">
                <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                Unreported Areas: No Coverage Data
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5">Pharmacy (Simulated)</th>
                    <th className="px-5 py-3.5">Guntur Area</th>
                    <th className="px-5 py-3.5">Usable Units</th>
                    <th className="px-5 py-3.5">Availability Rate</th>
                    <th className="px-5 py-3.5">Critical Shortages</th>
                    <th className="px-5 py-3.5">Low / Out SKUs</th>
                    <th className="px-5 py-3.5">Expiry Attention</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pharmacyStats.map((ph) => (
                    <tr key={ph.id} className="transition hover:bg-slate-50/70">
                      <td className="px-5 py-3.5">
                        <div className="font-semibold text-navy-900">{ph.name}</div>
                        <div className="font-mono text-xs text-slate-500">{ph.licenseCode}</div>
                      </td>
                      <td className="px-5 py-3.5 text-xs font-medium text-slate-700">{ph.area}</td>
                      <td className="px-5 py-3.5 font-bold text-navy-900 tabular-nums">
                        {ph.usableUnits.toLocaleString()}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2">
                          <div className="h-2 w-20 overflow-hidden rounded-full bg-slate-100">
                            <div
                              className="h-full rounded-full bg-teal-600"
                              style={{ width: `${ph.availabilityPct}%` }}
                            />
                          </div>
                          <span className="text-xs font-bold text-navy-900 tabular-nums">
                            {ph.availabilityPct}%
                          </span>
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`inline-flex rounded-md px-2 py-0.5 text-xs font-bold tabular-nums ${
                            ph.criticalAlerts > 0
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-emerald-50 text-emerald-700'
                          }`}
                        >
                          {ph.criticalAlerts}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-xs font-semibold text-amber-700 tabular-nums">
                        {ph.lowOrOutSkus}
                      </td>
                      <td className="px-5 py-3.5 text-xs font-medium text-slate-700 tabular-nums">
                        {ph.expiringCount} batch(es)
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: NETWORK SHORTAGES */}
      {activeTab === 'shortages' && (
        <ShortagePredictionModule allowCreatePO onNotify={onNotify} />
      )}

      {/* TAB 3: NETWORK AI DEMAND FORECASTING */}
      {activeTab === 'forecast' && <DemandForecastModule />}

      {/* TAB 4: NETWORK EXPIRY LEDGER */}
      {activeTab === 'expiry' && <ExpiryManagementModule onNotify={onNotify} />}
    </div>
  );
};
