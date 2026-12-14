import React, { useMemo, useState } from 'react';
import { AlertOctagon, CalendarClock, ShieldBan, ShieldCheck } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ExpiryBucket } from '../../types';
import { EmptyState } from '../common/EmptyState';
import { KpiCard } from '../common/KpiCard';
import { ExpiryBadge } from '../common/StatusBadge';
import { ToastState } from '../common/ToastBanner';

interface ExpiryManagementModuleProps {
  pharmacyId?: string;
  onNotify: (toast: ToastState) => void;
}

export const ExpiryManagementModule: React.FC<ExpiryManagementModuleProps> = ({
  pharmacyId,
  onNotify,
}) => {
  const { expiryRecords, quarantineBatch } = useApp();
  const [bucketFilter, setBucketFilter] = useState<'URGENT' | ExpiryBucket | 'ALL'>('URGENT');

  const scoped = useMemo(
    () => expiryRecords.filter((r) => !pharmacyId || r.pharmacyId === pharmacyId),
    [expiryRecords, pharmacyId]
  );

  const expiredList = scoped.filter((r) => r.bucket === 'EXPIRED');
  const exp7List = scoped.filter((r) => r.bucket === 'EXPIRING_7D');
  const exp30List = scoped.filter((r) => r.bucket === 'EXPIRING_30D');

  const filtered = useMemo(() => {
    if (bucketFilter === 'ALL') return scoped;
    if (bucketFilter === 'URGENT') {
      return scoped.filter((r) => r.bucket !== 'HEALTHY');
    }
    return scoped.filter((r) => r.bucket === bucketFilter);
  }, [scoped, bucketFilter]);

  const handleQuarantine = (batchId: string) => {
    const res = quarantineBatch(batchId);
    onNotify({ type: res.ok ? 'success' : 'error', text: res.message });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-3.5 text-rose-900">
        <ShieldBan className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
        <div className="text-xs leading-relaxed">
          <span className="font-bold">Zero Expired-Stock Policy:</span> Expired or quarantined
          batches are automatically excluded from usable inventory, patient search availability, and
          FEFO dispensing order.
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <KpiCard
          title="Expiring Within 7 Days"
          value={exp7List.length}
          subtitle={`${exp7List.reduce((s, r) => s + r.quantity, 0)} units require immediate FEFO priority`}
          icon={CalendarClock}
          tone="amber"
        />
        <KpiCard
          title="Expiring in 8–30 Days"
          value={exp30List.length}
          subtitle={`${exp30List.reduce((s, r) => s + r.quantity, 0)} units in 30-day watch`}
          icon={CalendarClock}
          tone="navy"
        />
        <KpiCard
          title="Expired Batches (Excluded)"
          value={expiredList.length}
          subtitle={`${expiredList.reduce((s, r) => s + r.quantity, 0)} units blocked from usable stock`}
          icon={AlertOctagon}
          tone="rose"
        />
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-card">
        {[
          {
            id: 'URGENT',
            label: `All Attention Batches (${expiredList.length + exp7List.length + exp30List.length})`,
          },
          { id: 'EXPIRING_7D', label: `Expiring ≤ 7 Days (${exp7List.length})` },
          { id: 'EXPIRING_30D', label: `Expiring ≤ 30 Days (${exp30List.length})` },
          { id: 'EXPIRED', label: `Expired (${expiredList.length})` },
          { id: 'ALL', label: `Full FEFO Ledger (${scoped.length})` },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setBucketFilter(tab.id as typeof bucketFilter)}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
              bucketFilter === tab.id
                ? 'bg-navy-900 text-white shadow-sm'
                : 'border border-slate-200 bg-[#f8fafc] text-slate-600 hover:bg-slate-100'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Expiry & FEFO Table */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={ShieldCheck}
          title="No batches in this expiry category"
          description="There are currently no batches matching the selected expiry window. Switch to the Full FEFO Ledger to inspect all healthy batches."
          actionLabel="View Full FEFO Ledger"
          onAction={() => setBucketFilter('ALL')}
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3.5">Medicine &amp; Batch</th>
                  {!pharmacyId && <th className="px-4 py-3.5">Pharmacy</th>}
                  <th className="px-4 py-3.5">Qty</th>
                  <th className="px-4 py-3.5">Expiry Date</th>
                  <th className="px-4 py-3.5">Window</th>
                  <th className="px-4 py-3.5">FEFO Suggestion</th>
                  <th className="px-4 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.slice(0, 60).map((row) => (
                  <tr
                    key={row.batchId}
                    className={
                      row.bucket === 'EXPIRED'
                        ? 'bg-rose-50/40 transition hover:bg-rose-50/70'
                        : 'transition hover:bg-slate-50/80'
                    }
                  >
                    <td className="px-4 py-3.5">
                      <div className="font-semibold text-navy-900">
                        {row.medicineName} <span className="text-teal-700">{row.strength}</span>
                      </div>
                      <div className="font-mono text-xs text-slate-500">
                        Batch: {row.batchNumber} • {row.brand}
                      </div>
                    </td>
                    {!pharmacyId && (
                      <td className="px-4 py-3.5 text-xs font-medium text-navy-900">
                        {row.pharmacyName}
                      </td>
                    )}
                    <td className="px-4 py-3.5 font-bold text-navy-900 tabular-nums">
                      {row.quantity}
                    </td>
                    <td className="px-4 py-3.5 text-xs font-medium text-slate-700 tabular-nums">
                      {row.expiryDate}
                    </td>
                    <td className="px-4 py-3.5">
                      <ExpiryBadge bucket={row.bucket} days={row.daysUntilExpiry} />
                    </td>
                    <td className="max-w-sm px-4 py-3.5 text-xs leading-relaxed text-slate-700">
                      {row.fefoSuggestion}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      {row.bucket === 'EXPIRED' && !row.isQuarantined ? (
                        <button
                          type="button"
                          onClick={() => handleQuarantine(row.batchId)}
                          className="rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-rose-700"
                        >
                          Quarantine
                        </button>
                      ) : row.isQuarantined ? (
                        <span className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-semibold text-rose-700">
                          <ShieldBan className="h-3.5 w-3.5" />
                          Quarantined
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-semibold text-teal-700">
                          <ShieldCheck className="h-3.5 w-3.5" />
                          FEFO #{row.fefoPriority}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
