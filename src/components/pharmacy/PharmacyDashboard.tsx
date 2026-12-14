import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookmarkCheck,
  CalendarClock,
  Check,
  CheckCircle2,
  Edit3,
  Package,
  Pill,
  Plus,
  Receipt,
  Search,
  ShieldAlert,
  ShoppingCart,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Medicine, ShortageAnalysis } from '../../types';
import { diffInDays, formatDateTime } from '../../utils/dateUtils';
import { DemandForecastModule } from '../analytics/DemandForecastModule';
import { ShortagePredictionModule } from '../analytics/ShortagePredictionModule';
import { EmptyState } from '../common/EmptyState';
import { KpiCard } from '../common/KpiCard';
import { Modal } from '../common/Modal';
import { AvailabilityBadge, ReservationBadge, RiskBadge } from '../common/StatusBadge';
import { ToastState } from '../common/ToastBanner';
import { ExpiryManagementModule } from './ExpiryManagementModule';

interface PharmacyDashboardProps {
  activeTab: string;
  onSelectTab: (tab: string) => void;
  onNotify: (toast: ToastState) => void;
}

export const PharmacyDashboard: React.FC<PharmacyDashboardProps> = ({
  activeTab,
  onSelectTab,
  onNotify,
}) => {
  const {
    db,
    currentUser,
    shortageAnalyses,
    expiryRecords,
    recordSale,
    addMedicineOrBatch,
    updateStockConfig,
    verifyStockNow,
    updateReservationStatus,
  } = useApp();

  const pharmacyId = currentUser?.pharmacyId ?? 'ph-1';
  const pharmacy = db.pharmacies.find((p) => p.id === pharmacyId) ?? db.pharmacies[0];

  const [invSearch, setInvSearch] = useState('');

  // Add Medicine / Batch Modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [addMode, setAddMode] = useState<'existing' | 'new'>('existing');
  const [existingMedId, setExistingMedId] = useState(db.medicines[0]?.id ?? 'med-01');
  const [newMedName, setNewMedName] = useState('');
  const [newMedGeneric, setNewMedGeneric] = useState('');
  const [newMedBrand, setNewMedBrand] = useState('');
  const [newMedStrength, setNewMedStrength] = useState('');
  const [newMedForm, setNewMedForm] = useState<Medicine['dosageForm']>('Tablet');
  const [newMedCategory, setNewMedCategory] = useState('General');
  const [newMedPrice, setNewMedPrice] = useState('65');
  const [batchNumber, setBatchNumber] = useState('');
  const [batchQty, setBatchQty] = useState('50');
  const [batchExpiry, setBatchExpiry] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 180);
    return d.toISOString().slice(0, 10);
  });
  const [supplierId, setSupplierId] = useState(db.suppliers[0]?.id ?? 'sup-1');
  const [leadTimeDays, setLeadTimeDays] = useState('3');
  const [addError, setAddError] = useState('');

  // Update Stock Modal
  const [editTarget, setEditTarget] = useState<ShortageAnalysis | null>(null);
  const [editBatchId, setEditBatchId] = useState('');
  const [editQty, setEditQty] = useState('0');
  const [editLeadTime, setEditLeadTime] = useState('3');
  const [editVerificationPending, setEditVerificationPending] = useState(false);
  const [editError, setEditError] = useState('');

  // Record Sale Modal
  const [saleModalOpen, setSaleModalOpen] = useState(false);
  const [saleMedId, setSaleMedId] = useState(db.medicines[0]?.id ?? 'med-01');
  const [saleQty, setSaleQty] = useState('5');
  const [saleNote, setSaleNote] = useState('');
  const [saleError, setSaleError] = useState('');

  const medicineMap = useMemo(
    () => new Map(db.medicines.map((m) => [m.id, m])),
    [db.medicines]
  );

  const pharmacyAnalyses = useMemo(
    () => shortageAnalyses.filter((a) => a.pharmacyId === pharmacy.id),
    [shortageAnalyses, pharmacy.id]
  );

  const pharmacyExpiry = useMemo(
    () => expiryRecords.filter((e) => e.pharmacyId === pharmacy.id),
    [expiryRecords, pharmacy.id]
  );

  const pharmacyReservations = useMemo(
    () => db.reservations.filter((r) => r.pharmacyId === pharmacy.id),
    [db.reservations, pharmacy.id]
  );

  const pharmacySales = useMemo(
    () =>
      db.sales
        .filter((s) => s.pharmacyId === pharmacy.id)
        .sort((a, b) => b.soldAt.localeCompare(a.soldAt)),
    [db.sales, pharmacy.id]
  );

  // KPIs
  const totalMedicinesTracked = pharmacyAnalyses.length;
  const totalUsableUnits = pharmacyAnalyses.reduce((s, a) => s + a.usableStock, 0);
  const lowStockCount = pharmacyAnalyses.filter(
    (a) => a.availabilityStatus === 'Low Stock' || a.availabilityStatus === 'Out of Stock'
  ).length;
  const criticalCount = pharmacyAnalyses.filter((a) => a.riskLevel === 'CRITICAL').length;
  const expiringSoonCount = pharmacyExpiry.filter(
    (e) => e.bucket === 'EXPIRING_7D' || e.bucket === 'EXPIRING_30D'
  ).length;
  const pendingReservationsCount = pharmacyReservations.filter((r) => r.status === 'Pending').length;

  // Map primary earliest non-expired batch per medicine for table display
  const primaryBatchByMed = useMemo(() => {
    const map = new Map<
      string,
      { batchId: string; batchNumber: string; expiryDate: string; count: number }
    >();
    const grouped = new Map<string, typeof db.batches>();

    for (const b of db.batches) {
      if (b.pharmacyId !== pharmacy.id || b.quantity <= 0) continue;
      const arr = grouped.get(b.medicineId) ?? [];
      arr.push(b);
      grouped.set(b.medicineId, arr);
    }

    for (const [medId, list] of grouped.entries()) {
      const nonExpired = list
        .filter((b) => !b.isQuarantined && diffInDays(b.expiryDate) > 0)
        .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));
      const chosen = nonExpired[0] ?? list[0];
      if (chosen) {
        map.set(medId, {
          batchId: chosen.id,
          batchNumber: chosen.batchNumber,
          expiryDate: chosen.expiryDate,
          count: list.length,
        });
      }
    }
    return map;
  }, [db.batches, pharmacy.id]);

  const filteredInventory = useMemo(() => {
    const rawQ = invSearch.trim().toLowerCase();
    const normalizedQ = rawQ.replace(/\s+(mg|mcg|ml|iu|g|w\/v|w\/w)\b/g, '$1');
    const tokens = normalizedQ.split(/\s+/).filter(Boolean);
    if (tokens.length === 0) return pharmacyAnalyses;
    return pharmacyAnalyses.filter((a) => {
      const batchNo = primaryBatchByMed.get(a.medicineId)?.batchNumber ?? '';
      const haystack = `${a.medicineName} ${a.brand} ${a.strength} ${batchNo}`.toLowerCase();
      return tokens.every((tok) => haystack.includes(tok));
    });
  }, [pharmacyAnalyses, invSearch, primaryBatchByMed]);

  const openEditStockModal = (item: ShortageAnalysis) => {
    const batches = db.batches
      .filter((b) => b.pharmacyId === pharmacy.id && b.medicineId === item.medicineId)
      .sort((a, b) => b.expiryDate.localeCompare(a.expiryDate));
    const targetBatch =
      batches.find((b) => diffInDays(b.expiryDate) > 0 && !b.isQuarantined) ?? batches[0];

    setEditTarget(item);
    setEditBatchId(targetBatch?.id ?? '');
    setEditQty(String(targetBatch?.quantity ?? 0));
    setEditLeadTime(String(item.supplierLeadTimeDays));
    setEditVerificationPending(item.verificationPending);
    setEditError('');
  };

  const handleSaveStockEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget || !editBatchId) {
      setEditError('No active batch found to update. Use Add Medicine / Batch instead.');
      return;
    }
    const qty = Number(editQty);
    const lt = Number(editLeadTime);
    if (!Number.isInteger(qty) || qty < 0) {
      setEditError('Quantity must be a non-negative whole number.');
      return;
    }
    if (!Number.isInteger(lt) || lt < 1) {
      setEditError('Supplier lead time must be at least 1 day.');
      return;
    }
    const res = updateStockConfig({
      pharmacyId: pharmacy.id,
      medicineId: editTarget.medicineId,
      batchId: editBatchId,
      newQuantity: qty,
      supplierLeadTimeDays: lt,
      verificationPending: editVerificationPending,
    });
    if (!res.ok) {
      setEditError(res.message);
      return;
    }
    setEditTarget(null);
    onNotify({ type: 'success', text: res.message });
  };

  const handleAddBatchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const qty = Number(batchQty);
    const lt = Number(leadTimeDays);
    if (!batchNumber.trim()) {
      setAddError('Batch number is required.');
      return;
    }
    if (!Number.isInteger(qty) || qty <= 0) {
      setAddError('Quantity must be a positive whole number.');
      return;
    }
    if (addMode === 'new' && (!newMedName.trim() || !newMedBrand.trim() || !newMedStrength.trim())) {
      setAddError('Please enter medicine name, brand, and strength.');
      return;
    }

    const res = addMedicineOrBatch({
      pharmacyId: pharmacy.id,
      existingMedicineId: addMode === 'existing' ? existingMedId : undefined,
      newMedicine:
        addMode === 'new'
          ? {
              name: newMedName,
              genericName: newMedGeneric || newMedName,
              brand: newMedBrand,
              strength: newMedStrength,
              dosageForm: newMedForm,
              category: newMedCategory,
              unitPrice: Number(newMedPrice) || 50,
            }
          : undefined,
      batchNumber,
      quantity: qty,
      expiryDate: batchExpiry,
      supplierId,
      supplierLeadTimeDays: lt,
    });

    if (!res.ok) {
      setAddError(res.message);
      return;
    }

    setShowAddModal(false);
    setBatchNumber('');
    setNewMedName('');
    setNewMedGeneric('');
    setNewMedBrand('');
    setNewMedStrength('');
    setAddError('');
    onNotify({ type: 'success', text: res.message });
  };

  const openSaleForMedicine = (medId: string) => {
    setSaleMedId(medId);
    setSaleQty('5');
    setSaleNote('');
    setSaleError('');
    setSaleModalOpen(true);
  };

  const handleRecordSale = (e: React.FormEvent) => {
    e.preventDefault();
    const qty = Number(saleQty);
    if (!Number.isInteger(qty) || qty <= 0) {
      setSaleError('Sale quantity must be a positive whole number.');
      return;
    }
    const res = recordSale({
      pharmacyId: pharmacy.id,
      medicineId: saleMedId,
      quantity: qty,
      customerNote: saleNote,
    });
    if (!res.ok) {
      setSaleError(res.message);
      return;
    }
    setSaleModalOpen(false);
    setSaleNote('');
    onNotify({ type: 'success', text: res.message });
  };

  const handleReservationAction = (
    id: string,
    status: 'Accepted' | 'Rejected' | 'Fulfilled'
  ) => {
    const res = updateReservationStatus(id, status);
    onNotify({ type: res.ok ? 'success' : 'error', text: res.message });
  };

  return (
    <div className="space-y-6">
      {/* Pharmacy Header Card */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-card sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-navy-900 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
              Simulated Demo Pharmacy
            </span>
            <span className="text-xs font-semibold text-teal-700">{pharmacy.licenseCode}</span>
          </div>
          <h2 className="mt-1.5 text-xl font-bold tracking-tight text-navy-900">
            {pharmacy.name}
          </h2>
          <p className="text-xs text-slate-500">
            {pharmacy.address} • {pharmacy.operatingHours}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => openSaleForMedicine(pharmacyAnalyses[0]?.medicineId ?? 'med-01')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-teal-600 bg-teal-50 px-3.5 py-2 text-xs font-semibold text-teal-800 transition hover:bg-teal-100"
          >
            <ShoppingCart className="h-4 w-4" />
            Record Sale
          </button>
          <button
            type="button"
            onClick={() => {
              setAddError('');
              setShowAddModal(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-navy-900 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-navy-800"
          >
            <Plus className="h-4 w-4" />
            Add Medicine / Batch
          </button>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <KpiCard
          title="Medicines Tracked"
          value={totalMedicinesTracked}
          subtitle="Active formulary items"
          icon={Pill}
          tone="navy"
        />
        <KpiCard
          title="Total Usable Units"
          value={totalUsableUnits.toLocaleString()}
          subtitle="Non-expired minus reserved"
          icon={Package}
          tone="teal"
        />
        <KpiCard
          title="Low / Out of Stock"
          value={lowStockCount}
          subtitle="Needs attention"
          icon={AlertTriangle}
          tone="amber"
        />
        <KpiCard
          title="Critical Shortages"
          value={criticalCount}
          subtitle="Below lead-time demand"
          icon={ShieldAlert}
          tone="rose"
        />
        <KpiCard
          title="Nearing Expiry (≤30d)"
          value={expiringSoonCount}
          subtitle={`${pendingReservationsCount} pending reservations`}
          icon={CalendarClock}
          tone="amber"
        />
      </div>

      {/* TAB 1: INVENTORY MANAGEMENT */}
      {activeTab === 'inventory' && (
        <div className="space-y-4">
          <div className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-card sm:flex-row sm:items-center">
            <div className="relative w-full sm:max-w-md">
              <Search className="pointer-events-none absolute left-3.5 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={invSearch}
                onChange={(e) => setInvSearch(e.target.value)}
                placeholder="Search inventory by medicine, brand, strength, or batch..."
                className="w-full rounded-xl border border-slate-200 bg-[#f8fafc] py-2 pl-10 pr-4 text-sm outline-none focus:border-teal-500 focus:bg-white"
              />
            </div>
            <div className="flex flex-wrap gap-2 text-xs">
              <button
                type="button"
                onClick={() => onSelectTab('shortages')}
                className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 font-semibold text-rose-700 transition hover:bg-rose-100"
              >
                View {criticalCount} Critical Alerts
              </button>
              <button
                type="button"
                onClick={() => onSelectTab('expiry')}
                className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 font-semibold text-amber-800 transition hover:bg-amber-100"
              >
                Expiry Warnings ({expiringSoonCount})
              </button>
            </div>
          </div>

          {filteredInventory.length === 0 ? (
            <EmptyState
              icon={Package}
              title="No matching inventory items"
              description="No medicines in your pharmacy ledger matched that search term. Clear the search or add a new batch."
              actionLabel="Clear Search"
              onAction={() => setInvSearch('')}
            />
          ) : (
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card">
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                  <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-4 py-3.5">Medicine &amp; Strength</th>
                      <th className="px-4 py-3.5">Brand</th>
                      <th className="px-4 py-3.5">Primary Batch</th>
                      <th className="px-4 py-3.5">Usable Stock</th>
                      <th className="px-4 py-3.5">Reserved</th>
                      <th className="px-4 py-3.5">Expiry Date</th>
                      <th className="px-4 py-3.5">Lead Time</th>
                      <th className="px-4 py-3.5">Status &amp; Risk</th>
                      <th className="px-4 py-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredInventory.map((item) => {
                      const batchInfo = primaryBatchByMed.get(item.medicineId);
                      return (
                        <tr key={item.id} className="transition hover:bg-slate-50/70">
                          <td className="px-4 py-3.5">
                            <div className="font-semibold text-navy-900">
                              {item.medicineName}{' '}
                              <span className="text-teal-700">{item.strength}</span>
                            </div>
                            <div className="text-xs text-slate-500">{item.dosageForm}</div>
                          </td>
                          <td className="px-4 py-3.5 text-xs font-medium text-slate-700">
                            {item.brand}
                          </td>
                          <td className="px-4 py-3.5">
                            <span className="font-mono text-xs text-slate-700">
                              {batchInfo?.batchNumber ?? 'No Active Batch'}
                            </span>
                            {batchInfo && batchInfo.count > 1 && (
                              <div className="text-[11px] text-slate-400">
                                +{batchInfo.count - 1} other batch(es)
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3.5 tabular-nums">
                            <div className="font-bold text-navy-900">{item.usableStock}</div>
                            {item.expiredStock > 0 && (
                              <div className="text-[11px] font-medium text-rose-600">
                                {item.expiredStock} expired excl.
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3.5 text-xs font-semibold text-slate-700 tabular-nums">
                            {item.reservedQty}
                          </td>
                          <td className="px-4 py-3.5 text-xs text-slate-700 tabular-nums">
                            {batchInfo?.expiryDate ?? '—'}
                          </td>
                          <td className="px-4 py-3.5 text-xs text-slate-700 tabular-nums">
                            {item.supplierLeadTimeDays} days
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="flex flex-col items-start gap-1">
                              <AvailabilityBadge status={item.availabilityStatus} />
                              <RiskBadge level={item.riskLevel} />
                            </div>
                          </td>
                          <td className="px-4 py-3.5 text-right">
                            <div className="flex flex-nowrap justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => openEditStockModal(item)}
                                title="Update stock or lead time"
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-navy-900 transition hover:bg-slate-100"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                                Edit
                              </button>
                              <button
                                type="button"
                                disabled={item.usableStock <= 0}
                                onClick={() => openSaleForMedicine(item.medicineId)}
                                className="rounded-lg bg-teal-600 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-teal-700 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
                              >
                                Sell
                              </button>
                              {item.verificationPending && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    verifyStockNow(pharmacy.id, item.medicineId);
                                    onNotify({
                                      type: 'success',
                                      text: `Verified stock for ${item.medicineName}.`,
                                    });
                                  }}
                                  className="rounded-lg bg-navy-900 px-2.5 py-1.5 text-xs font-semibold text-white"
                                >
                                  Verify
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: RESERVATIONS */}
      {activeTab === 'reservations' && (
        <>
          {pharmacyReservations.length === 0 ? (
            <EmptyState
              icon={BookmarkCheck}
              title="No patient reservation requests"
              description="When patients submit reservation requests for medicines at your pharmacy, they will appear here for review."
            />
          ) : (
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card">
              <div className="border-b border-slate-100 px-6 py-4">
                <h3 className="text-base font-semibold text-navy-900">
                  Patient Reservation Requests ({pharmacyReservations.length})
                </h3>
                <p className="text-xs text-slate-500">
                  Accepting a request automatically reserves usable stock and notifies the patient.
                  Fulfilling deducts stock using FEFO batch rotation.
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                  <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-5 py-3.5">Request</th>
                      <th className="px-5 py-3.5">Patient</th>
                      <th className="px-5 py-3.5">Medicine</th>
                      <th className="px-5 py-3.5">Qty</th>
                      <th className="px-5 py-3.5">Status</th>
                      <th className="px-5 py-3.5">Requested</th>
                      <th className="px-5 py-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {pharmacyReservations.map((res) => {
                      const med = medicineMap.get(res.medicineId);
                      return (
                        <tr key={res.id} className="transition hover:bg-slate-50/70">
                          <td className="px-5 py-4 font-mono text-xs text-slate-600">{res.id}</td>
                          <td className="px-5 py-4">
                            <div className="font-semibold text-navy-900">{res.patientName}</div>
                            {res.note && (
                              <div className="text-xs text-slate-500">&ldquo;{res.note}&rdquo;</div>
                            )}
                          </td>
                          <td className="px-5 py-4">
                            <div className="font-medium text-navy-900">
                              {med?.name} {med?.strength}
                            </div>
                            <div className="text-xs text-slate-500">{med?.brand}</div>
                          </td>
                          <td className="px-5 py-4 font-bold text-navy-900 tabular-nums">
                            {res.quantity}
                          </td>
                          <td className="px-5 py-4">
                            <ReservationBadge status={res.status} />
                          </td>
                          <td className="px-5 py-4 text-xs text-slate-500">
                            {formatDateTime(res.createdAt)}
                          </td>
                          <td className="px-5 py-4 text-right">
                            {res.status === 'Pending' && (
                              <div className="flex justify-end gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleReservationAction(res.id, 'Accepted')}
                                  className="inline-flex items-center gap-1 rounded-xl bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-teal-700"
                                >
                                  <Check className="h-3.5 w-3.5" />
                                  Accept
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleReservationAction(res.id, 'Rejected')}
                                  className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
                                >
                                  <X className="h-3.5 w-3.5" />
                                  Reject
                                </button>
                              </div>
                            )}
                            {res.status === 'Accepted' && (
                              <button
                                type="button"
                                onClick={() => handleReservationAction(res.id, 'Fulfilled')}
                                className="inline-flex items-center gap-1 rounded-xl bg-navy-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-navy-800"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Mark Picked Up
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {/* TAB 3: SALES & HISTORY */}
      {activeTab === 'sales' && (
        <div className="space-y-4">
          <div className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-card sm:flex-row sm:items-center">
            <div>
              <h3 className="text-base font-semibold text-navy-900">
                POS Sales &amp; FEFO Dispense Ledger
              </h3>
              <p className="text-xs text-slate-500">
                Recording a sale deducts non-expired batches in First-Expiry-First-Out order and
                immediately updates shortage alerts.
              </p>
            </div>
            <button
              type="button"
              onClick={() => openSaleForMedicine(pharmacyAnalyses[0]?.medicineId ?? 'med-01')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-teal-700"
            >
              <Receipt className="h-4 w-4" />
              New POS Sale
            </button>
          </div>

          {pharmacySales.length === 0 ? (
            <EmptyState
              icon={Receipt}
              title="No sales recorded yet"
              description="Record a counter sale to see FEFO batch deduction and automatic shortage recalculations."
              actionLabel="Record First Sale"
              onAction={() => openSaleForMedicine(pharmacyAnalyses[0]?.medicineId ?? 'med-01')}
            />
          ) : (
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card">
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                  <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-4 py-3.5">Timestamp</th>
                      <th className="px-4 py-3.5">Medicine</th>
                      <th className="px-4 py-3.5">Batch (FEFO)</th>
                      <th className="px-4 py-3.5">Qty</th>
                      <th className="px-4 py-3.5">Total (₹)</th>
                      <th className="px-4 py-3.5">Note</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {pharmacySales.slice(0, 50).map((s) => {
                      const med = medicineMap.get(s.medicineId);
                      return (
                        <tr key={s.id} className="transition hover:bg-slate-50/70">
                          <td className="px-4 py-3 text-xs text-slate-600">
                            {formatDateTime(s.soldAt)}
                          </td>
                          <td className="px-4 py-3 font-medium text-navy-900">
                            {med?.name} {med?.strength}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-slate-600">
                            {s.batchNumber}
                          </td>
                          <td className="px-4 py-3 font-bold text-navy-900 tabular-nums">
                            {s.quantity}
                          </td>
                          <td className="px-4 py-3 font-semibold text-teal-700 tabular-nums">
                            ₹{s.totalAmount.toLocaleString()}
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-500">
                            {s.customerNote ?? '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: SHORTAGE PREDICTIONS & RESTOCKING */}
      {activeTab === 'shortages' && (
        <ShortagePredictionModule pharmacyId={pharmacy.id} allowCreatePO onNotify={onNotify} />
      )}

      {/* TAB 5: AI DEMAND FORECASTING */}
      {activeTab === 'forecast' && <DemandForecastModule defaultPharmacyId={pharmacy.id} />}

      {/* TAB 6: EXPIRY MANAGEMENT */}
      {activeTab === 'expiry' && (
        <ExpiryManagementModule pharmacyId={pharmacy.id} onNotify={onNotify} />
      )}

      {/* Add Medicine / Batch Modal */}
      <Modal
        open={showAddModal}
        title="Add Medicine or Incoming Batch"
        subtitle={`Target Pharmacy: ${pharmacy.name} (${pharmacy.area})`}
        onClose={() => setShowAddModal(false)}
      >
        <form onSubmit={handleAddBatchSubmit} noValidate className="space-y-4">
          <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-1">
            <button
              type="button"
              onClick={() => setAddMode('existing')}
              className={`rounded-lg py-1.5 text-xs font-semibold transition ${
                addMode === 'existing' ? 'bg-navy-900 text-white' : 'text-slate-600'
              }`}
            >
              Add Batch to Existing
            </button>
            <button
              type="button"
              onClick={() => setAddMode('new')}
              className={`rounded-lg py-1.5 text-xs font-semibold transition ${
                addMode === 'new' ? 'bg-navy-900 text-white' : 'text-slate-600'
              }`}
            >
              Register New Medicine
            </button>
          </div>

          {addMode === 'existing' ? (
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Medicine
              </label>
              <select
                value={existingMedId}
                onChange={(e) => setExistingMedId(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-teal-500"
              >
                {db.medicines.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} {m.strength} ({m.brand})
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-600">
                  Medicine Name *
                </label>
                <input
                  type="text"
                  value={newMedName}
                  onChange={(e) => setNewMedName(e.target.value)}
                  placeholder="e.g. Diclofenac"
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600">Generic Name</label>
                <input
                  type="text"
                  value={newMedGeneric}
                  onChange={(e) => setNewMedGeneric(e.target.value)}
                  placeholder="e.g. Diclofenac Sodium"
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600">Brand *</label>
                <input
                  type="text"
                  value={newMedBrand}
                  onChange={(e) => setNewMedBrand(e.target.value)}
                  placeholder="e.g. Voveran"
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600">Strength *</label>
                <input
                  type="text"
                  value={newMedStrength}
                  onChange={(e) => setNewMedStrength(e.target.value)}
                  placeholder="e.g. 50mg"
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600">Dosage Form</label>
                <select
                  value={newMedForm}
                  onChange={(e) => setNewMedForm(e.target.value as Medicine['dosageForm'])}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                >
                  {['Tablet', 'Capsule', 'Syrup', 'Injection', 'Inhaler', 'Drops', 'Ointment'].map(
                    (f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    )
                  )}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600">
                  Unit Price (₹)
                </label>
                <input
                  type="number"
                  min={1}
                  value={newMedPrice}
                  onChange={(e) => setNewMedPrice(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-600">Category</label>
                <input
                  type="text"
                  value={newMedCategory}
                  onChange={(e) => setNewMedCategory(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-600">Batch Number *</label>
              <input
                type="text"
                value={batchNumber}
                onChange={(e) => setBatchNumber(e.target.value)}
                placeholder="e.g. ML-2026-B9"
                required
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600">
                Quantity (Units) *
              </label>
              <input
                type="number"
                min={1}
                value={batchQty}
                onChange={(e) => setBatchQty(e.target.value)}
                required
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600">Expiry Date *</label>
              <input
                type="date"
                value={batchExpiry}
                onChange={(e) => setBatchExpiry(e.target.value)}
                required
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600">
                Supplier Lead Time (Days)
              </label>
              <input
                type="number"
                min={1}
                value={leadTimeDays}
                onChange={(e) => setLeadTimeDays(e.target.value)}
                required
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600">Supplier</label>
            <select
              value={supplierId}
              onChange={(e) => setSupplierId(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            >
              {db.suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.city}) — {s.standardLeadTimeDays}d standard
                </option>
              ))}
            </select>
          </div>

          {addError && (
            <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
              {addError}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowAddModal(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
            >
              Save Batch to Inventory
            </button>
          </div>
        </form>
      </Modal>

      {/* Update Stock Modal */}
      <Modal
        open={Boolean(editTarget)}
        title="Update Stock & Lead Time"
        subtitle={
          editTarget ? `${editTarget.medicineName} ${editTarget.strength} (${editTarget.brand})` : ''
        }
        onClose={() => setEditTarget(null)}
      >
        {editTarget && (
          <form onSubmit={handleSaveStockEdit} noValidate className="space-y-4">
            <div className="rounded-xl border border-slate-200 bg-[#f8fafc] px-3.5 py-2.5 text-xs text-slate-600">
              Editing Batch:{' '}
              <strong className="font-mono text-navy-900">
                {db.batches.find((b) => b.id === editBatchId)?.batchNumber ?? 'N/A'}
              </strong>{' '}
              (Expires: {db.batches.find((b) => b.id === editBatchId)?.expiryDate ?? '—'})
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600">
                Primary Batch Quantity (Units)
              </label>
              <input
                type="number"
                min={0}
                value={editQty}
                onChange={(e) => setEditQty(e.target.value)}
                required
                className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-semibold"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600">
                Supplier Lead Time (Days)
              </label>
              <input
                type="number"
                min={1}
                value={editLeadTime}
                onChange={(e) => setEditLeadTime(e.target.value)}
                required
                className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-semibold"
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={editVerificationPending}
                onChange={(e) => setEditVerificationPending(e.target.checked)}
              />
              Mark stock status as &ldquo;Verification Pending&rdquo;
            </label>

            {editError && (
              <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {editError}
              </p>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditTarget(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-navy-900 px-4 py-2 text-xs font-semibold text-white hover:bg-navy-800"
              >
                Save Changes
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Record Sale Modal */}
      <Modal
        open={saleModalOpen}
        title="Record POS Medicine Sale (FEFO)"
        subtitle="Automatically deducts from earliest-expiring valid batch and refreshes shortage risk."
        onClose={() => setSaleModalOpen(false)}
      >
        <form onSubmit={handleRecordSale} noValidate className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600">Select Medicine</label>
            <select
              value={saleMedId}
              onChange={(e) => {
                setSaleMedId(e.target.value);
                setSaleError('');
              }}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            >
              {pharmacyAnalyses.map((a) => (
                <option key={a.medicineId} value={a.medicineId}>
                  {a.medicineName} {a.strength} — Usable: {a.usableStock} units
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600">
              Quantity Dispensed
            </label>
            <input
              type="number"
              min={1}
              value={saleQty}
              onChange={(e) => {
                setSaleQty(e.target.value);
                setSaleError('');
              }}
              required
              className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-semibold"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600">
              Customer / Prescription Note (Optional)
            </label>
            <input
              type="text"
              value={saleNote}
              onChange={(e) => setSaleNote(e.target.value)}
              placeholder="e.g. Walk-in Rx #402"
              className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
          </div>

          {saleError && (
            <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
              {saleError}
            </p>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setSaleModalOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
            >
              Confirm Sale
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
