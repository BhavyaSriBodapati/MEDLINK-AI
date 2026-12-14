import React, { useMemo, useState } from 'react';
import {
  ClipboardCheck,
  Info,
  PackagePlus,
  Search,
  ShieldAlert,
  Truck,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { RiskLevel, ShortageAnalysis } from '../../types';
import { RISK_THRESHOLDS_DOC } from '../../utils/analytics';
import { EmptyState } from '../common/EmptyState';
import { Modal } from '../common/Modal';
import { RiskBadge } from '../common/StatusBadge';
import { ToastState } from '../common/ToastBanner';

interface ShortagePredictionModuleProps {
  pharmacyId?: string;
  allowCreatePO?: boolean;
  onNotify: (toast: ToastState) => void;
}

export const ShortagePredictionModule: React.FC<ShortagePredictionModuleProps> = ({
  pharmacyId,
  allowCreatePO = true,
  onNotify,
}) => {
  const { db, shortageAnalyses, confirmPurchaseOrder, receivePurchaseOrder } = useApp();
  const [riskFilter, setRiskFilter] = useState<'ALL' | RiskLevel>('ALL');
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // Human-confirmed Purchase Order modal state
  const [poTarget, setPoTarget] = useState<ShortageAnalysis | null>(null);
  const [poQty, setPoQty] = useState('100');
  const [poReason, setPoReason] = useState('');
  const [humanConfirmed, setHumanConfirmed] = useState(false);
  const [poError, setPoError] = useState('');

  const scoped = useMemo(() => {
    const rawQ = search.trim().toLowerCase();
    const normalizedQ = rawQ.replace(/\s+(mg|mcg|ml|iu|g|w\/v|w\/w)\b/g, '$1');
    const tokens = normalizedQ.split(/\s+/).filter(Boolean);
    return shortageAnalyses.filter((a) => {
      if (pharmacyId && a.pharmacyId !== pharmacyId) return false;
      if (riskFilter !== 'ALL' && a.riskLevel !== riskFilter) return false;
      if (tokens.length > 0) {
        const haystack = `${a.medicineName} ${a.strength} ${a.brand} ${a.pharmacyName} ${a.pharmacyArea}`.toLowerCase();
        if (!tokens.every((tok) => haystack.includes(tok))) return false;
      }
      return true;
    });
  }, [shortageAnalyses, pharmacyId, riskFilter, search]);

  const activePOs = useMemo(
    () =>
      db.purchaseOrders.filter(
        (po) => (!pharmacyId || po.pharmacyId === pharmacyId) && po.status === 'Confirmed'
      ),
    [db.purchaseOrders, pharmacyId]
  );

  const medicineMap = useMemo(
    () => new Map(db.medicines.map((m) => [m.id, m])),
    [db.medicines]
  );
  const supplierMap = useMemo(
    () => new Map(db.suppliers.map((s) => [s.id, s])),
    [db.suppliers]
  );
  const pharmacyMap = useMemo(
    () => new Map(db.pharmacies.map((p) => [p.id, p])),
    [db.pharmacies]
  );

  const openPoModal = (item: ShortageAnalysis) => {
    setPoTarget(item);
    setPoQty(String(item.suggestedReorderQty > 0 ? item.suggestedReorderQty : 60));
    setPoReason(item.reason);
    setHumanConfirmed(false);
    setPoError('');
  };

  const handleConfirmPO = (e: React.FormEvent) => {
    e.preventDefault();
    if (!poTarget) return;
    const qty = Number(poQty);
    if (!Number.isInteger(qty) || qty <= 0) {
      setPoError('Reorder quantity must be a positive whole number.');
      return;
    }
    if (!humanConfirmed) {
      setPoError('Human verification checkbox is required before creating any Purchase Order.');
      return;
    }

    const res = confirmPurchaseOrder({
      pharmacyId: poTarget.pharmacyId,
      medicineId: poTarget.medicineId,
      supplierId: poTarget.supplierId,
      quantity: qty,
      reason: poReason || poTarget.reason,
    });

    if (!res.ok) {
      setPoError(res.message);
      return;
    }

    setPoTarget(null);
    onNotify({ type: 'success', text: res.message });
  };

  const handleReceivePO = (poId: string) => {
    const res = receivePurchaseOrder(poId);
    onNotify({ type: res.ok ? 'success' : 'error', text: res.message });
  };

  return (
    <div className="space-y-6">
      {/* Formula & Threshold Transparency Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
        <div className="flex flex-col justify-between gap-3 border-b border-slate-100 pb-4 lg:flex-row lg:items-center">
          <div className="flex items-start gap-2.5 sm:items-center">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-navy-900">
                Shortage Prediction Formula &amp; Risk Thresholds
              </h3>
              <p className="text-xs text-slate-500">
                Usable Stock = Non-Expired On-Hand − Reserved Units • Net Position = Usable Stock +
                Confirmed Incoming PO
              </p>
            </div>
          </div>
          <div className="rounded-xl border border-teal-200 bg-teal-50 px-3.5 py-2 font-mono text-xs font-semibold text-teal-900">
            Reorder Point = (Avg Daily Demand × Lead Time) + Safety Stock
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {RISK_THRESHOLDS_DOC.map((doc) => (
            <div key={doc.level} className="rounded-xl border border-slate-200 bg-[#f8fafc] p-3.5">
              <RiskBadge level={doc.level} />
              <p className="mt-2 text-[11px] font-semibold text-navy-900">{doc.rule}</p>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-500">{doc.meaning}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Confirmed Incoming Purchase Orders */}
      {activePOs.length > 0 && (
        <div className="rounded-2xl border border-teal-200 bg-teal-50/40 p-5 shadow-card">
          <div className="flex items-center gap-2">
            <Truck className="h-4 w-4 text-teal-700" />
            <h3 className="text-sm font-bold text-navy-900">
              Confirmed Incoming Purchase Orders ({activePOs.length})
            </h3>
          </div>
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            {activePOs.map((po) => {
              const med = medicineMap.get(po.medicineId);
              const sup = supplierMap.get(po.supplierId);
              const pharm = pharmacyMap.get(po.pharmacyId);
              return (
                <div
                  key={po.id}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-teal-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-teal-800">{po.id}</span>
                      <span className="rounded-full bg-teal-100 px-2 py-0.5 text-[10px] font-semibold text-teal-800">
                        Confirmed by {po.confirmedBy}
                      </span>
                    </div>
                    <p className="mt-1 text-sm font-bold text-navy-900">
                      {med?.name} {med?.strength} —{' '}
                      <span className="tabular-nums">{po.quantity}</span> units
                    </p>
                    <p className="text-xs text-slate-500">
                      {pharm?.name} • Supplier: {sup?.name} • ETA: {po.expectedDeliveryDate}
                    </p>
                  </div>
                  {allowCreatePO && (
                    <button
                      type="button"
                      onClick={() => handleReceivePO(po.id)}
                      className="shrink-0 rounded-xl bg-navy-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-navy-800"
                    >
                      Mark Stock Received
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Filter & Search Bar */}
      <div className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-card sm:flex-row sm:items-center">
        <div className="flex flex-wrap gap-1.5">
          {(['ALL', 'CRITICAL', 'HIGH', 'MEDIUM', 'LOW'] as const).map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => setRiskFilter(lvl)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                riskFilter === lvl
                  ? 'bg-navy-900 text-white shadow-sm'
                  : 'border border-slate-200 bg-[#f8fafc] text-slate-600 hover:bg-slate-100'
              }`}
            >
              {lvl === 'ALL' ? 'All Risk Levels' : lvl}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by medicine or pharmacy..."
            className="w-full rounded-xl border border-slate-200 bg-[#f8fafc] py-2 pl-9 pr-3.5 text-sm outline-none focus:border-teal-500 focus:bg-white"
          />
        </div>
      </div>

      {/* Shortage Alerts Table */}
      {scoped.length === 0 ? (
        <EmptyState
          icon={ShieldAlert}
          title="No shortage alerts match this filter"
          description="Try selecting a different risk level or clearing the search input to view all evaluated stock positions."
          actionLabel="Show All Risk Levels"
          onAction={() => {
            setRiskFilter('ALL');
            setSearch('');
          }}
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3.5">Medicine</th>
                  {!pharmacyId && <th className="px-4 py-3.5">Pharmacy</th>}
                  <th className="px-4 py-3.5">Usable Stock</th>
                  <th className="px-4 py-3.5">7d Demand</th>
                  <th className="px-4 py-3.5">Lead Time</th>
                  <th className="px-4 py-3.5">Reorder Point</th>
                  <th className="px-4 py-3.5">Risk Level</th>
                  <th className="px-4 py-3.5">Alert Reason</th>
                  <th className="px-4 py-3.5">Suggested Reorder</th>
                  {allowCreatePO && <th className="px-4 py-3.5 text-right">Replenishment</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {scoped.slice(0, 50).map((row) => (
                  <React.Fragment key={row.id}>
                    <tr className="transition hover:bg-slate-50/80">
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-navy-900">
                          {row.medicineName} <span className="text-teal-700">{row.strength}</span>
                        </div>
                        <div className="text-xs text-slate-500">{row.brand}</div>
                      </td>
                      {!pharmacyId && (
                        <td className="px-4 py-3.5">
                          <div className="font-medium text-navy-900">{row.pharmacyName}</div>
                          <div className="text-xs text-slate-500">{row.pharmacyArea}</div>
                        </td>
                      )}
                      <td className="px-4 py-3.5 tabular-nums">
                        <div className="font-bold text-navy-900">{row.usableStock}</div>
                        <div className="text-[11px] text-slate-500">
                          {row.reservedQty > 0 ? `−${row.reservedQty} res.` : '0 res.'}
                          {row.confirmedIncomingStock > 0
                            ? ` • +${row.confirmedIncomingStock} PO`
                            : ''}
                        </div>
                        {row.expiredStock > 0 && (
                          <div className="text-[10px] font-semibold text-rose-600">
                            {row.expiredStock} exp. excl.
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3.5 tabular-nums">
                        <div className="font-semibold text-navy-900">{row.predictedDemand7d}</div>
                        <div className="text-[11px] text-slate-500">{row.avgDailyDemand}/day</div>
                      </td>
                      <td className="px-4 py-3.5 text-xs font-medium text-slate-700 tabular-nums">
                        {row.supplierLeadTimeDays} days
                      </td>
                      <td className="px-4 py-3.5 tabular-nums">
                        <div className="font-semibold text-navy-900">{row.reorderPoint}</div>
                        <div className="text-[11px] text-slate-500">Safety: {row.safetyStock}</div>
                      </td>
                      <td className="px-4 py-3.5">
                        <RiskBadge level={row.riskLevel} />
                        <div className="mt-1 text-[11px] text-slate-500 tabular-nums">
                          {row.avgDailyDemand > 0 ? `${row.daysOfCover}d cover` : 'No sales'}
                        </div>
                      </td>
                      <td className="max-w-xs px-4 py-3.5">
                        <p className="text-xs leading-relaxed text-slate-700">{row.reason}</p>
                        <button
                          type="button"
                          onClick={() => setExpandedId(expandedId === row.id ? null : row.id)}
                          className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700 hover:text-teal-800"
                        >
                          <Info className="h-3 w-3" />
                          {expandedId === row.id ? 'Hide calculation' : 'Why this alert?'}
                        </button>
                      </td>
                      <td className="px-4 py-3.5 font-semibold text-navy-900 tabular-nums">
                        {row.suggestedReorderQty > 0 ? `${row.suggestedReorderQty} units` : '—'}
                      </td>
                      {allowCreatePO && (
                        <td className="px-4 py-3.5 text-right">
                          <button
                            type="button"
                            onClick={() => openPoModal(row)}
                            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                              row.riskLevel === 'CRITICAL' || row.riskLevel === 'HIGH'
                                ? 'bg-teal-600 text-white shadow-sm hover:bg-teal-700'
                                : 'border border-slate-200 bg-white text-navy-900 hover:bg-slate-50'
                            }`}
                          >
                            <PackagePlus className="h-3.5 w-3.5" />
                            Order Stock
                          </button>
                        </td>
                      )}
                    </tr>
                    {expandedId === row.id && (
                      <tr className="bg-teal-50/40">
                        <td colSpan={10} className="px-5 py-3.5 text-xs leading-relaxed text-navy-900">
                          <span className="font-semibold text-teal-800">Calculation Breakdown: </span>
                          {row.explanation}
                          <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-slate-600 tabular-nums">
                            <span>
                              7d Forecast: <strong>{row.predictedDemand7d}</strong> (Proj. Balance:{' '}
                              <strong>{row.projectedBalance7d}</strong>)
                            </span>
                            <span>
                              15d Forecast: <strong>{row.predictedDemand15d}</strong> (Proj. Balance:{' '}
                              <strong>{row.projectedBalance15d}</strong>)
                            </span>
                            <span>
                              30d Forecast: <strong>{row.predictedDemand30d}</strong> (Proj. Balance:{' '}
                              <strong>{row.projectedBalance30d}</strong>)
                            </span>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Human-Confirmed Purchase Order Modal */}
      <Modal
        open={Boolean(poTarget)}
        title="Human-Confirmed Purchase Order"
        subtitle={
          poTarget
            ? `${poTarget.medicineName} ${poTarget.strength} • ${poTarget.pharmacyName}`
            : ''
        }
        onClose={() => setPoTarget(null)}
      >
        {poTarget && (
          <form onSubmit={handleConfirmPO} noValidate className="space-y-4">
            <div className="rounded-xl border border-slate-200 bg-[#f8fafc] p-4 text-xs leading-relaxed text-slate-700">
              <p className="font-semibold text-navy-900">Shortage Engine Summary</p>
              <p className="mt-1">{poTarget.explanation}</p>
              <div className="mt-2 grid grid-cols-2 gap-2 border-t border-slate-200 pt-2">
                <div>
                  Supplier: <strong className="text-navy-900">{poTarget.supplierName}</strong>
                </div>
                <div>
                  Lead Time:{' '}
                  <strong className="text-navy-900 tabular-nums">
                    {poTarget.supplierLeadTimeDays} days
                  </strong>
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Purchase Order Quantity (Units)
              </label>
              <input
                type="number"
                min={1}
                value={poQty}
                onChange={(e) => {
                  setPoQty(e.target.value);
                  setPoError('');
                }}
                required
                className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-semibold text-navy-900 outline-none focus:border-teal-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Justification / Procurement Note
              </label>
              <input
                type="text"
                value={poReason}
                onChange={(e) => setPoReason(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-navy-900 outline-none focus:border-teal-500"
              />
            </div>

            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              <input
                type="checkbox"
                checked={humanConfirmed}
                onChange={(e) => {
                  setHumanConfirmed(e.target.checked);
                  setPoError('');
                }}
                className="mt-0.5 h-4 w-4 rounded border-amber-400 text-teal-600"
              />
              <span>
                <strong className="block">Human Confirmation Required:</strong>I have reviewed the
                usable stock, supplier lead time, and reorder calculation, and authorize creating
                this Purchase Order.
              </span>
            </label>

            {poError && (
              <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                {poError}
              </p>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPoTarget(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
              >
                <ClipboardCheck className="h-4 w-4" />
                Confirm Purchase Order
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};
