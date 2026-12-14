import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  DemoUser,
  ExpiryRecord,
  MediLinkDatabase,
  Medicine,
  MedicineBatch,
  PurchaseOrder,
  Reservation,
  ReservationStatus,
  SaleRecord,
  ShortageAnalysis,
  UserRole,
} from '../types';
import { computeAllShortageAnalyses, computeExpiryRecords } from '../utils/analytics';
import { addDays, diffInDays, toIsoDate } from '../utils/dateUtils';
import {
  USER_STORAGE_KEY,
  getInitialInMemoryDatabase,
  hydrateOrInitializeDatabase,
  persistDatabase,
  resetPersistedDatabase,
  safeLocalStorageGet,
  safeLocalStorageRemove,
  safeLocalStorageSet,
} from '../utils/storage';

let idSequence = 0;
function nextUniqueId(prefix: string): string {
  idSequence += 1;
  return `${prefix}-${Date.now().toString(36)}-${idSequence}`;
}

export interface ActionResult {
  ok: boolean;
  message: string;
}

interface NewMedicineOrBatchInput {
  pharmacyId: string;
  existingMedicineId?: string;
  newMedicine?: {
    name: string;
    genericName: string;
    brand: string;
    strength: string;
    dosageForm: Medicine['dosageForm'];
    category: string;
    unitPrice: number;
  };
  batchNumber: string;
  quantity: number;
  expiryDate: string;
  supplierId: string;
  supplierLeadTimeDays: number;
}

interface AppContextValue {
  db: MediLinkDatabase;
  currentUser: DemoUser | null;
  shortageAnalyses: ShortageAnalysis[];
  expiryRecords: ExpiryRecord[];
  storageWarning: string | null;
  dismissStorageWarning: () => void;
  loginAsUser: (userId: string) => void;
  loginAsRole: (role: UserRole) => void;
  logout: () => void;
  resetDemoData: () => void;
  createReservation: (input: {
    pharmacyId: string;
    medicineId: string;
    quantity: number;
    note?: string;
  }) => ActionResult;
  updateReservationStatus: (reservationId: string, status: ReservationStatus) => ActionResult;
  recordSale: (input: {
    pharmacyId: string;
    medicineId: string;
    quantity: number;
    customerNote?: string;
  }) => ActionResult;
  addMedicineOrBatch: (input: NewMedicineOrBatchInput) => ActionResult;
  updateStockConfig: (input: {
    pharmacyId: string;
    medicineId: string;
    batchId: string;
    newQuantity: number;
    supplierLeadTimeDays: number;
    verificationPending?: boolean;
  }) => ActionResult;
  verifyStockNow: (pharmacyId: string, medicineId: string) => void;
  quarantineBatch: (batchId: string) => ActionResult;
  confirmPurchaseOrder: (input: {
    pharmacyId: string;
    medicineId: string;
    supplierId: string;
    quantity: number;
    reason: string;
  }) => ActionResult;
  receivePurchaseOrder: (poId: string) => ActionResult;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

function loadInitialUser(db: MediLinkDatabase): DemoUser | null {
  const userId = safeLocalStorageGet(USER_STORAGE_KEY);
  if (userId) {
    return db.users.find((u) => u.id === userId) ?? null;
  }
  return null;
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [db, setDb] = useState<MediLinkDatabase>(() => getInitialInMemoryDatabase().db);
  const [currentUser, setCurrentUser] = useState<DemoUser | null>(() => loadInitialUser(db));
  const [storageWarning, setStorageWarning] = useState<string | null>(null);

  const hasHydratedRef = useRef(false);
  const skipNextPersistRef = useRef(true);

  // Hydrate or migrate once from IndexedDB / legacy localStorage
  useEffect(() => {
    let active = true;
    hydrateOrInitializeDatabase()
      .then((res) => {
        if (!active) return;
        hasHydratedRef.current = true;
        skipNextPersistRef.current = true;
        setDb(res.db);
        setCurrentUser((prev) => {
          const savedUserId = safeLocalStorageGet(USER_STORAGE_KEY);
          if (savedUserId) {
            return res.db.users.find((u) => u.id === savedUserId) ?? prev;
          }
          return prev;
        });
        if (res.storageWarning) {
          setStorageWarning(res.storageWarning);
        }
      })
      .catch((err) => {
        console.error('Storage hydration fallback to in-memory database:', err);
        if (active) {
          hasHydratedRef.current = true;
          setStorageWarning('Browser storage could not be opened; running in-memory for this session.');
        }
      });

    return () => {
      active = false;
    };
  }, []);

  // Debounced async persistence to IndexedDB (only after hydration & actual mutations)
  useEffect(() => {
    if (!hasHydratedRef.current) return;
    if (skipNextPersistRef.current) {
      skipNextPersistRef.current = false;
      return;
    }

    const timer = window.setTimeout(() => {
      void persistDatabase(db).then((res) => {
        if (!res.ok && res.errorMessage) {
          setStorageWarning(res.errorMessage);
        }
      });
    }, 150);

    return () => window.clearTimeout(timer);
  }, [db]);

  useEffect(() => {
    if (currentUser) {
      const res = safeLocalStorageSet(USER_STORAGE_KEY, currentUser.id);
      if (!res.ok && res.errorMessage) {
        setStorageWarning(res.errorMessage);
      }
    } else {
      safeLocalStorageRemove(USER_STORAGE_KEY);
    }
  }, [currentUser]);

  const dismissStorageWarning = () => setStorageWarning(null);

  const shortageAnalyses = useMemo(() => computeAllShortageAnalyses(db), [db]);
  const expiryRecords = useMemo(() => computeExpiryRecords(db), [db]);

  const loginAsUser = (userId: string) => {
    const found = db.users.find((u) => u.id === userId) ?? null;
    setCurrentUser(found);
  };

  const loginAsRole = (role: UserRole) => {
    const found = db.users.find((u) => u.role === role) ?? null;
    setCurrentUser(found);
  };

  const logout = () => {
    setCurrentUser(null);
  };

  const resetDemoData = () => {
    void resetPersistedDatabase().then(({ db: fresh, storageWarning: warn }) => {
      skipNextPersistRef.current = true;
      setDb(fresh);
      if (warn) setStorageWarning(warn);
      if (currentUser) {
        const matched = fresh.users.find((u) => u.id === currentUser.id) ?? null;
        setCurrentUser(matched);
      }
    });
  };

  const createReservation: AppContextValue['createReservation'] = ({
    pharmacyId,
    medicineId,
    quantity,
    note,
  }) => {
    if (!Number.isInteger(quantity) || quantity <= 0) {
      return { ok: false, message: 'Please enter a valid positive whole-number quantity.' };
    }

    const analysis = shortageAnalyses.find(
      (a) => a.pharmacyId === pharmacyId && a.medicineId === medicineId
    );
    if (!analysis) {
      return { ok: false, message: 'Selected medicine inventory record was not found.' };
    }
    if (analysis.usableStock < quantity) {
      return {
        ok: false,
        message: `Requested quantity (${quantity}) exceeds current usable stock (${analysis.usableStock} units).`,
      };
    }

    const patient = currentUser?.role === 'patient' ? currentUser : db.users.find((u) => u.role === 'patient')!;
    const nowIso = new Date().toISOString();
    const newRes: Reservation = {
      id: nextUniqueId('res'),
      patientId: patient.id,
      patientName: patient.name,
      pharmacyId,
      medicineId,
      quantity,
      status: 'Pending',
      note: note?.trim() || undefined,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    setDb((prev) => ({
      ...prev,
      reservations: [newRes, ...prev.reservations],
      notifications: [
        {
          id: nextUniqueId('notif'),
          targetRole: 'pharmacy',
          targetPharmacyId: pharmacyId,
          title: `New Reservation Request: ${analysis.medicineName}`,
          message: `${patient.name} requested ${quantity} unit(s) of ${analysis.medicineName} ${analysis.strength}.`,
          severity: 'info',
          read: false,
          createdAt: nowIso,
        },
        ...prev.notifications,
      ],
    }));

    return {
      ok: true,
      message: `Reservation request (${newRes.id}) submitted to ${analysis.pharmacyName} with status Pending.`,
    };
  };

  const updateReservationStatus: AppContextValue['updateReservationStatus'] = (
    reservationId,
    nextStatus
  ) => {
    const existing = db.reservations.find((r) => r.id === reservationId);
    if (!existing) {
      return { ok: false, message: 'Reservation not found.' };
    }

    const pharmacy = db.pharmacies.find((p) => p.id === existing.pharmacyId);
    const medicine = db.medicines.find((m) => m.id === existing.medicineId);
    const analysis = shortageAnalyses.find(
      (a) => a.pharmacyId === existing.pharmacyId && a.medicineId === existing.medicineId
    );

    if (existing.status === 'Rejected' || existing.status === 'Fulfilled' || existing.status === 'Cancelled') {
      return {
        ok: false,
        message: `Reservation ${reservationId} is already ${existing.status} and cannot be modified.`,
      };
    }

    if (nextStatus === 'Accepted' && existing.status === 'Pending') {
      if (!analysis || analysis.usableStock < existing.quantity) {
        return {
          ok: false,
          message: `Cannot accept: usable stock (${analysis?.usableStock ?? 0}) is below requested ${existing.quantity} units.`,
        };
      }
    }

    const nowIso = new Date().toISOString();

    setDb((prev) => {
      let nextBatches = prev.batches.map((b) => ({ ...b }));
      let nextConfigs = prev.inventoryConfigs.map((c) => ({ ...c }));
      let nextSales = [...prev.sales];

      const cfg = nextConfigs.find(
        (c) => c.pharmacyId === existing.pharmacyId && c.medicineId === existing.medicineId
      );

      if (cfg) {
        if (existing.status === 'Pending' && nextStatus === 'Accepted') {
          cfg.reservedQty += existing.quantity;
        } else if (
          existing.status === 'Accepted' &&
          (nextStatus === 'Rejected' || nextStatus === 'Cancelled')
        ) {
          cfg.reservedQty = Math.max(0, cfg.reservedQty - existing.quantity);
        } else if (existing.status === 'Accepted' && nextStatus === 'Fulfilled') {
          cfg.reservedQty = Math.max(0, cfg.reservedQty - existing.quantity);
          // Deduct from non-expired batches in FEFO order and record sale
          let toDeduct = existing.quantity;
          const fefoBatches = nextBatches
            .filter(
              (b) =>
                b.pharmacyId === existing.pharmacyId &&
                b.medicineId === existing.medicineId &&
                b.quantity > 0 &&
                !b.isQuarantined &&
                diffInDays(b.expiryDate) > 0
            )
            .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));

          for (const batch of fefoBatches) {
            if (toDeduct <= 0) break;
            const take = Math.min(batch.quantity, toDeduct);
            batch.quantity -= take;
            toDeduct -= take;

            const unitPrice = medicine?.unitPrice ?? 50;
            nextSales.unshift({
              id: nextUniqueId('sale'),
              pharmacyId: existing.pharmacyId,
              medicineId: existing.medicineId,
              batchId: batch.id,
              batchNumber: batch.batchNumber,
              quantity: take,
              unitPrice,
              totalAmount: take * unitPrice,
              soldAt: nowIso,
              customerNote: `Reservation Pickup (${existing.patientName})`,
            });
          }
          cfg.lastVerifiedAt = nowIso;
        }
      }

      const nextReservations = prev.reservations.map((r) =>
        r.id === reservationId ? { ...r, status: nextStatus, updatedAt: nowIso } : r
      );

      const notifSeverity =
        nextStatus === 'Accepted' || nextStatus === 'Fulfilled'
          ? 'success'
          : nextStatus === 'Rejected'
          ? 'warning'
          : 'info';

      return {
        ...prev,
        batches: nextBatches,
        inventoryConfigs: nextConfigs,
        sales: nextSales,
        reservations: nextReservations,
        notifications: [
          {
            id: nextUniqueId('notif'),
            targetRole: 'patient',
            targetUserId: existing.patientId,
            title: `Reservation ${nextStatus} — ${pharmacy?.name ?? 'Pharmacy'}`,
            message: `Your request for ${existing.quantity} unit(s) of ${medicine?.name ?? 'medicine'} (${medicine?.strength ?? ''}) is now ${nextStatus}.`,
            severity: notifSeverity,
            read: false,
            createdAt: nowIso,
          },
          ...prev.notifications,
        ],
      };
    });

    return { ok: true, message: `Reservation ${reservationId} updated to ${nextStatus}.` };
  };

  const recordSale: AppContextValue['recordSale'] = ({
    pharmacyId,
    medicineId,
    quantity,
    customerNote,
  }) => {
    if (!Number.isInteger(quantity) || quantity <= 0) {
      return { ok: false, message: 'Sale quantity must be a positive whole number.' };
    }

    const analysis = shortageAnalyses.find(
      (a) => a.pharmacyId === pharmacyId && a.medicineId === medicineId
    );
    if (!analysis) {
      return { ok: false, message: 'Inventory record not found for selected medicine.' };
    }
    if (quantity > analysis.usableStock) {
      return {
        ok: false,
        message: `Cannot dispense ${quantity} units. Only ${analysis.usableStock} usable non-expired units available (${analysis.reservedQty} reserved).`,
      };
    }

    const medicine = db.medicines.find((m) => m.id === medicineId);
    const unitPrice = medicine?.unitPrice ?? 50;
    const nowIso = new Date().toISOString();

    setDb((prev) => {
      const nextBatches = prev.batches.map((b) => ({ ...b }));
      const fefoBatches = nextBatches
        .filter(
          (b) =>
            b.pharmacyId === pharmacyId &&
            b.medicineId === medicineId &&
            b.quantity > 0 &&
            !b.isQuarantined &&
            diffInDays(b.expiryDate) > 0
        )
        .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));

      let remaining = quantity;
      const newSales: SaleRecord[] = [];

      for (const batch of fefoBatches) {
        if (remaining <= 0) break;
        const deduct = Math.min(batch.quantity, remaining);
        batch.quantity -= deduct;
        remaining -= deduct;
        newSales.push({
          id: nextUniqueId('sale'),
          pharmacyId,
          medicineId,
          batchId: batch.id,
          batchNumber: batch.batchNumber,
          quantity: deduct,
          unitPrice,
          totalAmount: deduct * unitPrice,
          soldAt: nowIso,
          customerNote: customerNote?.trim() || 'Counter POS Dispense (FEFO)',
        });
      }

      const nextConfigs = prev.inventoryConfigs.map((c) =>
        c.pharmacyId === pharmacyId && c.medicineId === medicineId
          ? { ...c, lastVerifiedAt: nowIso, verificationPending: false }
          : c
      );

      const postUsable = analysis.usableStock - quantity;
      const extraNotifications =
        postUsable <= analysis.reorderPoint
          ? [
              {
                id: nextUniqueId('notif'),
                targetRole: 'pharmacy' as const,
                targetPharmacyId: pharmacyId,
                title: `Restock Alert Triggered: ${analysis.medicineName}`,
                message: `After dispensing ${quantity} unit(s), usable stock dropped to ${postUsable} units (ROP: ${analysis.reorderPoint}).`,
                severity: postUsable < analysis.avgDailyDemand * analysis.supplierLeadTimeDays ? ('critical' as const) : ('warning' as const),
                read: false,
                createdAt: nowIso,
              },
            ]
          : [];

      return {
        ...prev,
        batches: nextBatches,
        inventoryConfigs: nextConfigs,
        sales: [...newSales, ...prev.sales],
        notifications: [...extraNotifications, ...prev.notifications],
      };
    });

    return {
      ok: true,
      message: `Recorded sale of ${quantity} unit(s) of ${analysis.medicineName} using FEFO batch deduction.`,
    };
  };

  const addMedicineOrBatch: AppContextValue['addMedicineOrBatch'] = (input) => {
    const cleanBatch = input.batchNumber.trim().toUpperCase();
    if (!cleanBatch) {
      return { ok: false, message: 'Batch number is required.' };
    }
    if (!Number.isInteger(input.quantity) || input.quantity <= 0) {
      return { ok: false, message: 'Quantity must be a positive whole number.' };
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.expiryDate)) {
      return { ok: false, message: 'Please provide a valid expiry date (YYYY-MM-DD).' };
    }
    if (!Number.isInteger(input.supplierLeadTimeDays) || input.supplierLeadTimeDays < 1) {
      return { ok: false, message: 'Supplier lead time must be at least 1 day.' };
    }

    if (input.newMedicine) {
      if (
        !input.newMedicine.name.trim() ||
        !input.newMedicine.brand.trim() ||
        !input.newMedicine.strength.trim()
      ) {
        return { ok: false, message: 'Medicine name, brand, and strength are required.' };
      }
      if (!Number.isFinite(input.newMedicine.unitPrice) || input.newMedicine.unitPrice <= 0) {
        return { ok: false, message: 'Unit price must be greater than 0.' };
      }
      const duplicateMed = db.medicines.find(
        (m) =>
          m.name.trim().toLowerCase() === input.newMedicine!.name.trim().toLowerCase() &&
          m.strength.trim().toLowerCase() === input.newMedicine!.strength.trim().toLowerCase()
      );
      if (duplicateMed) {
        return {
          ok: false,
          message: `${duplicateMed.name} ${duplicateMed.strength} already exists. Switch to "Add Batch to Existing" to avoid duplicate medicine records.`,
        };
      }
    }

    const duplicateBatch = db.batches.find(
      (b) =>
        b.pharmacyId === input.pharmacyId &&
        b.batchNumber.toUpperCase() === cleanBatch &&
        (!input.existingMedicineId || b.medicineId === input.existingMedicineId)
    );
    if (duplicateBatch) {
      return {
        ok: false,
        message: `Batch ${cleanBatch} already exists in this pharmacy. Use Edit to adjust its quantity.`,
      };
    }

    const nowIso = new Date().toISOString();
    const todayIso = toIsoDate(new Date());

    setDb((prev) => {
      let targetMedId = input.existingMedicineId;
      let nextMedicines = [...prev.medicines];

      if (!targetMedId && input.newMedicine) {
        const medId = nextUniqueId('med');
        targetMedId = medId;
        nextMedicines.push({
          id: medId,
          name: input.newMedicine.name.trim(),
          genericName: input.newMedicine.genericName.trim() || input.newMedicine.name.trim(),
          brand: input.newMedicine.brand.trim(),
          strength: input.newMedicine.strength.trim(),
          dosageForm: input.newMedicine.dosageForm,
          category: input.newMedicine.category.trim() || 'General',
          unitPrice: Math.max(1, input.newMedicine.unitPrice || 50),
          safetyDays: 3,
        });
      }

      if (!targetMedId) return prev;

      const newBatch: MedicineBatch = {
        id: nextUniqueId('bat'),
        pharmacyId: input.pharmacyId,
        medicineId: targetMedId,
        batchNumber: cleanBatch,
        quantity: input.quantity,
        expiryDate: input.expiryDate,
        receivedDate: todayIso,
        supplierId: input.supplierId,
      };

      const hasCfg = prev.inventoryConfigs.some(
        (c) => c.pharmacyId === input.pharmacyId && c.medicineId === targetMedId
      );

      const nextConfigs = hasCfg
        ? prev.inventoryConfigs.map((c) =>
            c.pharmacyId === input.pharmacyId && c.medicineId === targetMedId
              ? {
                  ...c,
                  supplierId: input.supplierId,
                  supplierLeadTimeDays: input.supplierLeadTimeDays,
                  lastVerifiedAt: nowIso,
                  verificationPending: false,
                }
              : c
          )
        : [
            ...prev.inventoryConfigs,
            {
              id: `cfg-${input.pharmacyId}-${targetMedId}`,
              pharmacyId: input.pharmacyId,
              medicineId: targetMedId,
              reservedQty: 0,
              supplierId: input.supplierId,
              supplierLeadTimeDays: input.supplierLeadTimeDays,
              lastVerifiedAt: nowIso,
              verificationPending: false,
            },
          ];

      return {
        ...prev,
        medicines: nextMedicines,
        batches: [newBatch, ...prev.batches],
        inventoryConfigs: nextConfigs,
      };
    });

    return {
      ok: true,
      message: `Added batch ${input.batchNumber.trim().toUpperCase()} (${input.quantity} units) to inventory.`,
    };
  };

  const updateStockConfig: AppContextValue['updateStockConfig'] = ({
    pharmacyId,
    medicineId,
    batchId,
    newQuantity,
    supplierLeadTimeDays,
    verificationPending,
  }) => {
    if (!Number.isInteger(newQuantity) || newQuantity < 0) {
      return { ok: false, message: 'Stock quantity cannot be negative.' };
    }
    if (!Number.isInteger(supplierLeadTimeDays) || supplierLeadTimeDays < 1) {
      return { ok: false, message: 'Lead time must be at least 1 day.' };
    }

    const nowIso = new Date().toISOString();
    setDb((prev) => ({
      ...prev,
      batches: prev.batches.map((b) => (b.id === batchId ? { ...b, quantity: newQuantity } : b)),
      inventoryConfigs: prev.inventoryConfigs.map((c) =>
        c.pharmacyId === pharmacyId && c.medicineId === medicineId
          ? {
              ...c,
              supplierLeadTimeDays,
              lastVerifiedAt: nowIso,
              verificationPending: Boolean(verificationPending),
            }
          : c
      ),
    }));

    return { ok: true, message: 'Inventory batch and lead time updated successfully.' };
  };

  const verifyStockNow = (pharmacyId: string, medicineId: string) => {
    const nowIso = new Date().toISOString();
    setDb((prev) => ({
      ...prev,
      inventoryConfigs: prev.inventoryConfigs.map((c) =>
        c.pharmacyId === pharmacyId && c.medicineId === medicineId
          ? { ...c, lastVerifiedAt: nowIso, verificationPending: false }
          : c
      ),
    }));
  };

  const quarantineBatch: AppContextValue['quarantineBatch'] = (batchId) => {
    setDb((prev) => ({
      ...prev,
      batches: prev.batches.map((b) => (b.id === batchId ? { ...b, isQuarantined: true } : b)),
    }));
    return { ok: true, message: 'Batch quarantined and excluded from dispensing.' };
  };

  const confirmPurchaseOrder: AppContextValue['confirmPurchaseOrder'] = ({
    pharmacyId,
    medicineId,
    supplierId,
    quantity,
    reason,
  }) => {
    if (!Number.isInteger(quantity) || quantity <= 0) {
      return { ok: false, message: 'Order quantity must be a positive whole number.' };
    }

    const cfg = db.inventoryConfigs.find(
      (c) => c.pharmacyId === pharmacyId && c.medicineId === medicineId
    );
    const leadDays = cfg?.supplierLeadTimeDays ?? 3;
    const nowIso = new Date().toISOString();
    const medicine = db.medicines.find((m) => m.id === medicineId);

    const newPO: PurchaseOrder = {
      id: nextUniqueId('po'),
      pharmacyId,
      medicineId,
      supplierId,
      quantity,
      status: 'Confirmed',
      confirmedBy: currentUser?.name ?? 'Pharmacy Manager',
      confirmedAt: nowIso,
      expectedDeliveryDate: toIsoDate(addDays(new Date(), leadDays)),
      reason,
    };

    setDb((prev) => ({
      ...prev,
      purchaseOrders: [newPO, ...prev.purchaseOrders],
      notifications: [
        {
          id: nextUniqueId('notif'),
          targetRole: 'pharmacy',
          targetPharmacyId: pharmacyId,
          title: `Purchase Order Confirmed (${newPO.id})`,
          message: `Human-confirmed PO for ${quantity} units of ${medicine?.name ?? 'medicine'} arriving by ${newPO.expectedDeliveryDate}.`,
          severity: 'success',
          read: false,
          createdAt: nowIso,
        },
        ...prev.notifications,
      ],
    }));

    return {
      ok: true,
      message: `Purchase Order ${newPO.id} confirmed for ${quantity} units. Shortage metrics refreshed.`,
    };
  };

  const receivePurchaseOrder: AppContextValue['receivePurchaseOrder'] = (poId) => {
    const po = db.purchaseOrders.find((p) => p.id === poId && p.status === 'Confirmed');
    if (!po) return { ok: false, message: 'Confirmed Purchase Order not found.' };

    const nowIso = new Date().toISOString();
    const today = new Date();
    const newBatch: MedicineBatch = {
      id: nextUniqueId('bat'),
      pharmacyId: po.pharmacyId,
      medicineId: po.medicineId,
      batchNumber: `PO-${po.id.slice(-4).toUpperCase()}`,
      quantity: po.quantity,
      expiryDate: toIsoDate(addDays(today, 365)),
      receivedDate: toIsoDate(today),
      supplierId: po.supplierId,
    };

    setDb((prev) => ({
      ...prev,
      purchaseOrders: prev.purchaseOrders.map((p) =>
        p.id === poId ? { ...p, status: 'Received' } : p
      ),
      batches: [newBatch, ...prev.batches],
      inventoryConfigs: prev.inventoryConfigs.map((c) =>
        c.pharmacyId === po.pharmacyId && c.medicineId === po.medicineId
          ? { ...c, lastVerifiedAt: nowIso, verificationPending: false }
          : c
      ),
    }));

    return {
      ok: true,
      message: `PO ${poId} received! Added ${po.quantity} units (Batch ${newBatch.batchNumber}) to active stock.`,
    };
  };

  const markNotificationRead = (id: string) => {
    setDb((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
    }));
  };

  const markAllNotificationsRead = () => {
    setDb((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
  };

  const value: AppContextValue = {
    db,
    currentUser,
    shortageAnalyses,
    expiryRecords,
    storageWarning,
    dismissStorageWarning,
    loginAsUser,
    loginAsRole,
    logout,
    resetDemoData,
    createReservation,
    updateReservationStatus,
    recordSale,
    addMedicineOrBatch,
    updateStockConfig,
    verifyStockNow,
    quarantineBatch,
    confirmPurchaseOrder,
    receivePurchaseOrder,
    markNotificationRead,
    markAllNotificationsRead,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
