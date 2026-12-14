import React, { useMemo, useState } from 'react';
import {
  Bell,
  BookmarkCheck,
  Building2,
  Clock,
  LayoutGrid,
  MapPin,
  PackageCheck,
  Phone,
  Pill,
  Search,
  ShoppingBag,
  Sparkles,
  TableProperties,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { AvailabilityStatus, ShortageAnalysis } from '../../types';
import { formatDateTime } from '../../utils/dateUtils';
import { EmptyState } from '../common/EmptyState';
import { KpiCard } from '../common/KpiCard';
import { CardGridSkeleton } from '../common/LoadingSkeleton';
import { Modal } from '../common/Modal';
import { NotificationsPanel } from '../common/NotificationsPanel';
import { AvailabilityBadge, ReservationBadge, RiskBadge } from '../common/StatusBadge';
import { ToastState } from '../common/ToastBanner';

interface PatientDashboardProps {
  activeTab: string;
  onSelectTab: (tab: string) => void;
  onNotify: (toast: ToastState) => void;
}

export const PatientDashboard: React.FC<PatientDashboardProps> = ({
  activeTab,
  onSelectTab,
  onNotify,
}) => {
  const {
    db,
    currentUser,
    shortageAnalyses,
    createReservation,
    updateReservationStatus,
    markNotificationRead,
    markAllNotificationsRead,
  } = useApp();

  const [query, setQuery] = useState('');
  const [areaFilter, setAreaFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | AvailabilityStatus>('ALL');
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const [isFiltering, setIsFiltering] = useState(false);

  const [selectedItem, setSelectedItem] = useState<ShortageAnalysis | null>(null);
  const [resQty, setResQty] = useState('2');
  const [resNote, setResNote] = useState('');
  const [formError, setFormError] = useState('');

  const pharmacyMap = useMemo(
    () => new Map(db.pharmacies.map((p) => [p.id, p])),
    [db.pharmacies]
  );
  const medicineMap = useMemo(
    () => new Map(db.medicines.map((m) => [m.id, m])),
    [db.medicines]
  );

  const patientNotifications = useMemo(
    () =>
      db.notifications.filter(
        (n) =>
          n.targetRole === 'all' ||
          (n.targetRole === 'patient' && (!n.targetUserId || n.targetUserId === currentUser?.id))
      ),
    [db.notifications, currentUser?.id]
  );

  const myReservations = useMemo(
    () =>
      db.reservations.filter(
        (r) => r.patientId === (currentUser?.id ?? 'usr-patient-1')
      ),
    [db.reservations, currentUser?.id]
  );

  const triggerFilterTransition = (fn: () => void) => {
    setIsFiltering(true);
    fn();
    window.setTimeout(() => setIsFiltering(false), 160);
  };

  const resetAllFilters = () => {
    triggerFilterTransition(() => {
      setQuery('');
      setAreaFilter('ALL');
      setStatusFilter('ALL');
    });
  };

  const filteredResults = useMemo(() => {
    const rawQ = query.trim().toLowerCase();
    const normalizedQ = rawQ.replace(/\s+(mg|mcg|ml|iu|g|w\/v|w\/w)\b/g, '$1');
    const tokens = normalizedQ.split(/\s+/).filter(Boolean);

    return shortageAnalyses
      .filter((item) => {
        if (areaFilter !== 'ALL' && item.pharmacyArea !== areaFilter) return false;
        if (statusFilter !== 'ALL' && item.availabilityStatus !== statusFilter) return false;
        if (tokens.length === 0) return true;
        const med = medicineMap.get(item.medicineId);
        const haystack = [
          item.medicineName,
          item.brand,
          item.strength,
          item.strength.replace(/\s+/g, ''),
          med?.genericName ?? '',
          item.dosageForm,
          item.pharmacyName,
          item.pharmacyArea,
        ]
          .join(' ')
          .toLowerCase();
        return tokens.every((tok) => haystack.includes(tok));
      })
      .sort((a, b) => {
        const order: Record<AvailabilityStatus, number> = {
          Available: 0,
          'Low Stock': 1,
          'Verification Pending': 2,
          'Out of Stock': 3,
        };
        const diff = order[a.availabilityStatus] - order[b.availabilityStatus];
        if (diff !== 0) return diff;
        return b.usableStock - a.usableStock;
      });
  }, [shortageAnalyses, query, areaFilter, statusFilter, medicineMap]);

  const areas = useMemo(
    () => Array.from(new Set(db.pharmacies.map((p) => p.area))),
    [db.pharmacies]
  );

  const availableListings = shortageAnalyses.filter((a) => a.usableStock > 0).length;
  const pendingCount = myReservations.filter((r) => r.status === 'Pending').length;
  const acceptedCount = myReservations.filter((r) => r.status === 'Accepted').length;

  const openReservationModal = (item: ShortageAnalysis) => {
    setSelectedItem(item);
    setResQty('2');
    setResNote('');
    setFormError('');
  };

  const handleSubmitReservation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItem) return;
    const qty = Number(resQty);
    if (!Number.isInteger(qty) || qty <= 0) {
      setFormError('Quantity must be a positive whole number.');
      return;
    }
    if (qty > selectedItem.usableStock) {
      setFormError(`Only ${selectedItem.usableStock} usable units are currently available.`);
      return;
    }

    const result = createReservation({
      pharmacyId: selectedItem.pharmacyId,
      medicineId: selectedItem.medicineId,
      quantity: qty,
      note: resNote,
    });

    if (!result.ok) {
      setFormError(result.message);
      return;
    }

    setSelectedItem(null);
    onNotify({ type: 'success', text: result.message });
  };

  const handleCancelReservation = (resId: string) => {
    const res = updateReservationStatus(resId, 'Cancelled');
    onNotify({ type: res.ok ? 'success' : 'error', text: res.message });
  };

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-card sm:flex-row sm:items-center">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-xs font-semibold text-teal-800">
            <Sparkles className="h-3.5 w-3.5 text-teal-600" />
            Patient Medicine Finder • Guntur Network (Simulated Demo)
          </div>
          <h2 className="mt-2 text-xl font-bold tracking-tight text-navy-900">
            Welcome back, {currentUser?.name ?? 'Patient'}
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Search verified non-expired medicine availability across 8 participating Guntur
            pharmacies and reserve stock before traveling.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onSelectTab('reservations')}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-[#f8fafc] px-4 py-2.5 text-xs font-semibold text-navy-900 transition hover:border-teal-400 hover:bg-teal-50/60"
          >
            <BookmarkCheck className="h-4 w-4 text-teal-600" />
            My Reservations ({myReservations.length})
          </button>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          title="Live In-Stock Listings"
          value={availableListings}
          subtitle={`Across ${db.pharmacies.length} Guntur pharmacies`}
          icon={PackageCheck}
          tone="teal"
        />
        <KpiCard
          title="Medicines Indexed"
          value={db.medicines.length}
          subtitle="Expired batches excluded"
          icon={Pill}
          tone="navy"
        />
        <KpiCard
          title="Pending Requests"
          value={pendingCount}
          subtitle="Awaiting pharmacy review"
          icon={Clock}
          tone="amber"
        />
        <KpiCard
          title="Ready for Pickup"
          value={acceptedCount}
          subtitle="Accepted by pharmacies"
          icon={ShoppingBag}
          tone="emerald"
        />
      </div>

      {/* Search Tab */}
      {activeTab === 'search' && (
        <div className="space-y-5">
          {/* Search & Filter Toolbar */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
            <div className="grid gap-3 md:grid-cols-12">
              <div className="relative md:col-span-6">
                <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search by medicine name, brand (e.g. Crocin, Lantus), strength (500mg), or area..."
                  className="w-full rounded-xl border border-slate-200 bg-[#f8fafc] py-2.5 pl-10 pr-4 text-sm text-navy-900 outline-none transition focus:border-teal-500 focus:bg-white focus:ring-2 focus:ring-teal-500/20"
                />
              </div>

              <div className="md:col-span-3">
                <select
                  value={areaFilter}
                  onChange={(e) => triggerFilterTransition(() => setAreaFilter(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 bg-[#f8fafc] px-3.5 py-2.5 text-sm font-medium text-navy-900 outline-none focus:border-teal-500 focus:bg-white"
                  aria-label="Filter by Guntur area"
                >
                  <option value="ALL">All Guntur Areas (8)</option>
                  {areas.map((area) => (
                    <option key={area} value={area}>
                      {area}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-3">
                <select
                  value={statusFilter}
                  onChange={(e) =>
                    triggerFilterTransition(() =>
                      setStatusFilter(e.target.value as 'ALL' | AvailabilityStatus)
                    )
                  }
                  className="w-full rounded-xl border border-slate-200 bg-[#f8fafc] px-3.5 py-2.5 text-sm font-medium text-navy-900 outline-none focus:border-teal-500 focus:bg-white"
                  aria-label="Filter by availability status"
                >
                  <option value="ALL">All Availability Statuses</option>
                  <option value="Available">Available</option>
                  <option value="Low Stock">Low Stock</option>
                  <option value="Out of Stock">Out of Stock</option>
                  <option value="Verification Pending">Verification Pending</option>
                </select>
              </div>
            </div>

            <div className="mt-4 flex flex-col justify-between gap-3 border-t border-slate-100 pt-3.5 sm:flex-row sm:items-center">
              <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                <span className="mr-1">
                  Showing{' '}
                  <strong className="text-navy-900 tabular-nums">{filteredResults.length}</strong>{' '}
                  result(s):
                </span>
                {['Paracetamol', 'Insulin', 'Amoxicillin', 'Metformin', 'Asthalin'].map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => setQuery(chip)}
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition ${
                      query.toLowerCase() === chip.toLowerCase()
                        ? 'border-teal-600 bg-teal-50 text-teal-800'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-teal-400 hover:text-teal-700'
                    }`}
                  >
                    {chip}
                  </button>
                ))}
                {(query || areaFilter !== 'ALL' || statusFilter !== 'ALL') && (
                  <button
                    type="button"
                    onClick={resetAllFilters}
                    className="rounded-full bg-navy-900 px-2.5 py-0.5 text-[11px] font-semibold text-white hover:bg-navy-800"
                  >
                    Reset All
                  </button>
                )}
              </div>

              {/* Cards / Table Switcher */}
              <div className="inline-flex self-start rounded-xl border border-slate-200 bg-[#f8fafc] p-1 sm:self-auto">
                <button
                  type="button"
                  onClick={() => setViewMode('cards')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    viewMode === 'cards'
                      ? 'bg-navy-900 text-white shadow-sm'
                      : 'text-slate-600 hover:text-navy-900'
                  }`}
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                  Cards
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('table')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    viewMode === 'table'
                      ? 'bg-navy-900 text-white shadow-sm'
                      : 'text-slate-600 hover:text-navy-900'
                  }`}
                >
                  <TableProperties className="h-3.5 w-3.5" />
                  Table
                </button>
              </div>
            </div>
          </div>

          {/* Search Results */}
          {isFiltering ? (
            <CardGridSkeleton count={4} />
          ) : filteredResults.length === 0 ? (
            <EmptyState
              icon={Search}
              title="No matching medicines found"
              description="No participating Guntur pharmacy listings matched your current search term and filters. Try broadening your query or resetting filters."
              actionLabel="Reset Search & Filters"
              onAction={resetAllFilters}
            />
          ) : viewMode === 'cards' ? (
            <div className="grid gap-4 md:grid-cols-2">
              {filteredResults.slice(0, 48).map((item) => {
                const pharmacy = pharmacyMap.get(item.pharmacyId);
                const med = medicineMap.get(item.medicineId);
                const canReserve =
                  item.usableStock > 0 && item.availabilityStatus !== 'Verification Pending';
                const stockPercent = Math.min(100, Math.round((item.usableStock / 150) * 100));

                return (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-teal-300 hover:shadow-card-hover"
                  >
                    <div>
                      {/* Card Header */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-base font-bold text-navy-900">
                              {item.medicineName}
                            </h3>
                            <span className="rounded-md bg-teal-50 px-2 py-0.5 text-xs font-semibold text-teal-800">
                              {item.strength}
                            </span>
                            <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                              {item.dosageForm}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-slate-500">
                            {item.brand}
                            {med ? ` • ${med.genericName} • ₹${med.unitPrice}/pack` : ''}
                          </p>
                        </div>

                        <div className="flex shrink-0 flex-col items-end gap-1">
                          <AvailabilityBadge status={item.availabilityStatus} />
                          <RiskBadge level={item.riskLevel} />
                        </div>
                      </div>

                      {/* Stock Telemetry Strip */}
                      <div className="mt-4 rounded-xl border border-slate-100 bg-[#f8fafc] p-3.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-slate-600">
                            Verified Usable Stock
                          </span>
                          <div className="flex items-baseline gap-1.5">
                            <span className="text-lg font-bold text-navy-900 tabular-nums">
                              {item.usableStock}
                            </span>
                            <span className="text-slate-500">units</span>
                            {item.reservedQty > 0 && (
                              <span className="text-[11px] text-slate-400 tabular-nums">
                                ({item.reservedQty} reserved)
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                          <div
                            className={`h-full rounded-full transition-all ${
                              item.usableStock <= 0
                                ? 'bg-rose-500'
                                : item.availabilityStatus === 'Low Stock'
                                ? 'bg-amber-500'
                                : 'bg-teal-600'
                            }`}
                            style={{ width: `${item.usableStock > 0 ? Math.max(8, stockPercent) : 0}%` }}
                          />
                        </div>
                      </div>

                      {/* Participating Pharmacy Details */}
                      <div className="mt-3.5 space-y-1.5 text-xs text-slate-600">
                        <div className="flex items-center gap-2 font-semibold text-navy-900">
                          <Building2 className="h-3.5 w-3.5 shrink-0 text-teal-600" />
                          <span className="truncate">{item.pharmacyName}</span>
                        </div>
                        <div className="flex items-start gap-2">
                          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                          <span>{pharmacy?.address ?? `${item.pharmacyArea}, Guntur`}</span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500">
                          {pharmacy && (
                            <span className="inline-flex items-center gap-1">
                              <Clock className="h-3 w-3 text-slate-400" />
                              {pharmacy.operatingHours}
                            </span>
                          )}
                          {pharmacy && (
                            <span className="inline-flex items-center gap-1">
                              <Phone className="h-3 w-3 text-slate-400" />
                              {pharmacy.phone}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Footer Action */}
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3.5">
                      <span className="text-[11px] text-slate-500">
                        Verified: {formatDateTime(item.lastVerifiedAt)}
                      </span>

                      <button
                        type="button"
                        disabled={!canReserve}
                        onClick={() => openReservationModal(item)}
                        className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition ${
                          canReserve
                            ? 'bg-teal-600 text-white shadow-sm hover:bg-teal-700'
                            : 'cursor-not-allowed bg-slate-100 text-slate-400'
                        }`}
                      >
                        <BookmarkCheck className="h-3.5 w-3.5" />
                        {item.availabilityStatus === 'Verification Pending'
                          ? 'Verification Pending'
                          : item.usableStock <= 0
                          ? 'Out of Stock'
                          : 'Request Reservation'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card">
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                  <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-5 py-3.5">Medicine &amp; Strength</th>
                      <th className="px-5 py-3.5">Participating Pharmacy</th>
                      <th className="px-5 py-3.5">Usable Stock</th>
                      <th className="px-5 py-3.5">Status &amp; Risk</th>
                      <th className="px-5 py-3.5">Last Verified</th>
                      <th className="px-5 py-3.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredResults.slice(0, 48).map((item) => {
                      const pharmacy = pharmacyMap.get(item.pharmacyId);
                      const canReserve =
                        item.usableStock > 0 &&
                        item.availabilityStatus !== 'Verification Pending';
                      return (
                        <tr key={item.id} className="transition hover:bg-slate-50/80">
                          <td className="px-5 py-4">
                            <div className="font-semibold text-navy-900">
                              {item.medicineName}{' '}
                              <span className="font-semibold text-teal-700">{item.strength}</span>
                            </div>
                            <div className="mt-0.5 text-xs text-slate-500">
                              {item.brand} • {item.dosageForm}
                            </div>
                          </td>
                          <td className="px-5 py-4">
                            <div className="font-medium text-navy-900">{item.pharmacyName}</div>
                            <div className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
                              <MapPin className="h-3 w-3 text-teal-600" />
                              <span>
                                {item.pharmacyArea}, Guntur
                                {pharmacy ? ` • ${pharmacy.operatingHours}` : ''}
                              </span>
                            </div>
                          </td>
                          <td className="px-5 py-4 tabular-nums">
                            <span className="text-base font-bold text-navy-900">
                              {item.usableStock}
                            </span>{' '}
                            <span className="text-xs text-slate-500">units</span>
                            {item.reservedQty > 0 && (
                              <div className="text-[11px] text-slate-400">
                                {item.reservedQty} reserved
                              </div>
                            )}
                          </td>
                          <td className="px-5 py-4">
                            <div className="flex flex-col items-start gap-1">
                              <AvailabilityBadge status={item.availabilityStatus} />
                              <RiskBadge level={item.riskLevel} />
                            </div>
                          </td>
                          <td className="px-5 py-4 text-xs text-slate-500">
                            {formatDateTime(item.lastVerifiedAt)}
                          </td>
                          <td className="px-5 py-4 text-right">
                            <button
                              type="button"
                              disabled={!canReserve}
                              onClick={() => openReservationModal(item)}
                              className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                                canReserve
                                  ? 'bg-teal-600 text-white shadow-sm hover:bg-teal-700'
                                  : 'cursor-not-allowed bg-slate-100 text-slate-400'
                              }`}
                            >
                              {item.availabilityStatus === 'Verification Pending'
                                ? 'Pending Check'
                                : item.usableStock <= 0
                                ? 'Unavailable'
                                : 'Request Reservation'}
                            </button>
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

      {/* My Reservations Tab */}
      {activeTab === 'reservations' && (
        <>
          {myReservations.length === 0 ? (
            <EmptyState
              icon={BookmarkCheck}
              title="No reservation requests yet"
              description="Search for available medicines across Guntur pharmacies and submit a reservation request to hold stock for pickup."
              actionLabel="Search Medicines"
              onAction={() => onSelectTab('search')}
            />
          ) : (
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card">
              <div className="border-b border-slate-100 px-6 py-4">
                <h3 className="text-base font-semibold text-navy-900">My Reservation Requests</h3>
                <p className="text-xs text-slate-500">
                  Requests submitted here appear immediately in the target pharmacy&apos;s dashboard.
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                  <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-5 py-3.5">Request ID</th>
                      <th className="px-5 py-3.5">Medicine</th>
                      <th className="px-5 py-3.5">Pharmacy</th>
                      <th className="px-5 py-3.5">Qty</th>
                      <th className="px-5 py-3.5">Status</th>
                      <th className="px-5 py-3.5">Updated</th>
                      <th className="px-5 py-3.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {myReservations.map((res) => {
                      const med = medicineMap.get(res.medicineId);
                      const pharm = pharmacyMap.get(res.pharmacyId);
                      return (
                        <tr key={res.id} className="transition hover:bg-slate-50/70">
                          <td className="px-5 py-4 font-mono text-xs text-slate-600">{res.id}</td>
                          <td className="px-5 py-4">
                            <div className="font-semibold text-navy-900">
                              {med?.name} {med?.strength}
                            </div>
                            <div className="text-xs text-slate-500">
                              {med?.brand} {res.note ? `• "${res.note}"` : ''}
                            </div>
                          </td>
                          <td className="px-5 py-4">
                            <div className="font-medium text-navy-900">{pharm?.name}</div>
                            <div className="text-xs text-slate-500">{pharm?.area}, Guntur</div>
                          </td>
                          <td className="px-5 py-4 font-bold text-navy-900 tabular-nums">
                            {res.quantity}
                          </td>
                          <td className="px-5 py-4">
                            <ReservationBadge status={res.status} />
                          </td>
                          <td className="px-5 py-4 text-xs text-slate-500">
                            {formatDateTime(res.updatedAt)}
                          </td>
                          <td className="px-5 py-4 text-right">
                            {(res.status === 'Pending' || res.status === 'Accepted') && (
                              <button
                                type="button"
                                onClick={() => handleCancelReservation(res.id)}
                                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
                              >
                                Cancel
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

      {/* Notifications Tab */}
      {activeTab === 'notifications' && (
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-sm text-slate-600">
            <Bell className="h-4 w-4 text-teal-600" />
            <span>Updates from pharmacies regarding your reservation status appear here.</span>
          </div>
          <NotificationsPanel
            notifications={patientNotifications}
            onMarkRead={markNotificationRead}
            onMarkAllRead={markAllNotificationsRead}
          />
        </div>
      )}

      {/* Request Reservation Modal */}
      <Modal
        open={Boolean(selectedItem)}
        title="Request Medicine Reservation"
        subtitle={
          selectedItem
            ? `${selectedItem.medicineName} ${selectedItem.strength} (${selectedItem.brand}) • ${selectedItem.pharmacyName}`
            : ''
        }
        onClose={() => setSelectedItem(null)}
      >
        {selectedItem && (
          <form onSubmit={handleSubmitReservation} noValidate className="space-y-4">
            <div className="rounded-xl border border-slate-200 bg-[#f8fafc] p-3.5 text-xs text-slate-700">
              <div className="flex items-center justify-between">
                <span>Currently Usable Stock:</span>
                <strong className="text-navy-900 tabular-nums">
                  {selectedItem.usableStock} units
                </strong>
              </div>
              <div className="mt-1.5 flex items-center justify-between">
                <span>Location:</span>
                <span>{selectedItem.pharmacyArea}, Guntur</span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Quantity to Reserve
              </label>
              <input
                type="number"
                min={1}
                max={selectedItem.usableStock}
                value={resQty}
                onChange={(e) => {
                  setResQty(e.target.value);
                  setFormError('');
                }}
                required
                className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-semibold text-navy-900 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Pickup Note (Optional)
              </label>
              <input
                type="text"
                value={resNote}
                onChange={(e) => setResNote(e.target.value)}
                placeholder="e.g. Pickup by 7:00 PM today"
                className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-navy-900 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20"
              />
            </div>

            {formError && (
              <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                {formError}
              </p>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
              >
                Submit Pending Request
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};
