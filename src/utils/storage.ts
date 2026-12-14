import { createSeedDatabase } from '../data/seed';
import { MediLinkDatabase, SaleRecord } from '../types';
import { addDays, toIsoDate } from './dateUtils';

export const LEGACY_DB_STORAGE_KEY = 'medilink_ai_db_v1';
export const COMPACT_DB_STORAGE_KEY = 'medilink_ai_compact_db_v2';
export const USER_STORAGE_KEY = 'medilink_ai_active_user_v1';

const IDB_NAME = 'medilink_ai_idb_v1';
const IDB_VERSION = 1;
const IDB_STORE = 'app_state';
const IDB_KEY = 'database';

export interface StorageResult {
  ok: boolean;
  quotaExceeded?: boolean;
  errorMessage?: string;
}

export interface LoadStorageResult {
  db: MediLinkDatabase;
  source: 'indexeddb' | 'migrated_localstorage' | 'compact_localstorage' | 'fresh_seed';
  storageWarning?: string;
}

export function isQuotaExceededError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { name?: string; code?: number };
  return (
    e.name === 'QuotaExceededError' ||
    e.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    e.code === 22 ||
    e.code === 1014
  );
}

export function safeLocalStorageGet(key: string): string | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function safeLocalStorageSet(key: string, value: string): StorageResult {
  try {
    if (typeof localStorage === 'undefined') {
      return { ok: false, errorMessage: 'localStorage is unavailable in this environment.' };
    }
    localStorage.setItem(key, value);
    return { ok: true };
  } catch (err) {
    const quota = isQuotaExceededError(err);
    return {
      ok: false,
      quotaExceeded: quota,
      errorMessage: quota
        ? 'Browser localStorage quota exceeded. Changes are kept in IndexedDB / active memory.'
        : 'Unable to write to browser localStorage.',
    };
  }
}

export function safeLocalStorageRemove(key: string): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(key);
    }
  } catch {
    // ignore
  }
}

function isValidDatabaseShape(candidate: unknown): candidate is MediLinkDatabase {
  if (!candidate || typeof candidate !== 'object') return false;
  const c = candidate as Partial<MediLinkDatabase>;
  return (
    Array.isArray(c.pharmacies) &&
    Array.isArray(c.medicines) &&
    Array.isArray(c.batches) &&
    Array.isArray(c.inventoryConfigs) &&
    Array.isArray(c.sales) &&
    Array.isArray(c.reservations) &&
    Array.isArray(c.purchaseOrders) &&
    Array.isArray(c.notifications)
  );
}

/**
 * Safely migrates a v1 database (which stored 21,600 verbose SaleRecords)
 * into compact v2 format without losing any user-recorded sales, reservations,
 * purchase orders, batches, or custom medicines.
 */
export function migrateToCompactDatabase(raw: MediLinkDatabase): MediLinkDatabase {
  if (raw.version >= 2 && raw.historicalDailySales) {
    return raw;
  }

  const seedParsed = new Date(raw.seededAt || Date.now());
  const seedDay = Number.isNaN(seedParsed.getTime())
    ? new Date()
    : new Date(seedParsed.getFullYear(), seedParsed.getMonth(), seedParsed.getDate());
  const startIso = toIsoDate(addDays(seedDay, -89));

  const dayIndexByIso = new Map<string, number>();
  for (let idx = 0; idx < 90; idx++) {
    dayIndexByIso.set(toIsoDate(addDays(seedDay, idx - 89)), idx);
  }

  const historicalDailySales: Record<string, number[]> = {
    ...(raw.historicalDailySales ?? {}),
  };
  const liveSales: SaleRecord[] = [];

  for (const sale of raw.sales) {
    const isLegacySeed = sale.customerNote === 'Seeded historical POS dispense';
    if (!isLegacySeed) {
      liveSales.push(sale);
      continue;
    }

    const saleDate = new Date(sale.soldAt);
    const isoDay = Number.isNaN(saleDate.getTime())
      ? sale.soldAt.slice(0, 10)
      : toIsoDate(saleDate);
    if (isoDay >= startIso && dayIndexByIso.has(isoDay)) {
      const key = `${sale.pharmacyId}:${sale.medicineId}`;
      const arr = historicalDailySales[key] ?? new Array<number>(90).fill(0);
      const dayIdx = dayIndexByIso.get(isoDay)!;
      arr[dayIdx] = (arr[dayIdx] ?? 0) + sale.quantity;
      historicalDailySales[key] = arr;
    }
  }

  return {
    ...raw,
    version: 2,
    historicalDailySales,
    sales: liveSales,
  };
}

function openIndexedDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const request = indexedDB.open(IDB_NAME, IDB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open IndexedDB'));
  });
}

export async function readFromIndexedDB(): Promise<MediLinkDatabase | null> {
  try {
    const idb = await openIndexedDB();
    return await new Promise<MediLinkDatabase | null>((resolve, reject) => {
      const tx = idb.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(IDB_KEY);
      req.onsuccess = () => {
        const val = req.result;
        resolve(isValidDatabaseShape(val) ? val : null);
      };
      req.onerror = () => reject(req.error ?? new Error('IndexedDB read error'));
      tx.oncomplete = () => idb.close();
    });
  } catch {
    return null;
  }
}

export async function writeToIndexedDB(db: MediLinkDatabase): Promise<StorageResult> {
  try {
    const idb = await openIndexedDB();
    return await new Promise<StorageResult>((resolve) => {
      const tx = idb.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      const req = store.put(db, IDB_KEY);
      req.onerror = () => {
        const err = req.error;
        resolve({
          ok: false,
          quotaExceeded: isQuotaExceededError(err),
          errorMessage: 'Failed to save data to IndexedDB.',
        });
      };
      tx.oncomplete = () => {
        idb.close();
        resolve({ ok: true });
      };
      tx.onerror = () => {
        const err = tx.error;
        resolve({
          ok: false,
          quotaExceeded: isQuotaExceededError(err),
          errorMessage: 'IndexedDB transaction failed.',
        });
      };
    });
  } catch (err) {
    return {
      ok: false,
      quotaExceeded: isQuotaExceededError(err),
      errorMessage: 'IndexedDB is unavailable in this browser session.',
    };
  }
}

/**
 * Synchronous fast initial read used only for zero-crash initial React render.
 * Never calls localStorage.setItem synchronously during render.
 */
export function getInitialInMemoryDatabase(): {
  db: MediLinkDatabase;
  needsAsyncHydration: boolean;
} {
  try {
    const compactRaw = safeLocalStorageGet(COMPACT_DB_STORAGE_KEY);
    if (compactRaw) {
      const parsed = JSON.parse(compactRaw);
      if (isValidDatabaseShape(parsed)) {
        return { db: migrateToCompactDatabase(parsed), needsAsyncHydration: true };
      }
    }

    const legacyRaw = safeLocalStorageGet(LEGACY_DB_STORAGE_KEY);
    if (legacyRaw) {
      const parsed = JSON.parse(legacyRaw);
      if (isValidDatabaseShape(parsed)) {
        return { db: migrateToCompactDatabase(parsed), needsAsyncHydration: true };
      }
    }
  } catch {
    // Fall back safely to fresh in-memory seed
  }

  return { db: createSeedDatabase(), needsAsyncHydration: true };
}

let activeLoadPromise: Promise<LoadStorageResult> | null = null;

/**
 * Idempotent database hydration & legacy migration.
 * Priority: IndexedDB -> Compact localStorage -> Legacy localStorage -> Fresh Seed.
 */
export function hydrateOrInitializeDatabase(): Promise<LoadStorageResult> {
  if (activeLoadPromise) return activeLoadPromise;

  activeLoadPromise = (async (): Promise<LoadStorageResult> => {
    // 1. Check IndexedDB first
    const idbData = await readFromIndexedDB();
    if (idbData) {
      const compacted = migrateToCompactDatabase(idbData);
      if (compacted !== idbData) {
        await writeToIndexedDB(compacted);
      }
      // Clean bloated v1 localStorage key if it still lingers
      if (safeLocalStorageGet(LEGACY_DB_STORAGE_KEY)) {
        safeLocalStorageRemove(LEGACY_DB_STORAGE_KEY);
      }
      return { db: compacted, source: 'indexeddb' };
    }

    // 2. Check compact or legacy localStorage and migrate to IndexedDB
    for (const key of [COMPACT_DB_STORAGE_KEY, LEGACY_DB_STORAGE_KEY]) {
      const raw = safeLocalStorageGet(key);
      if (!raw) continue;
      try {
        const parsed = JSON.parse(raw);
        if (isValidDatabaseShape(parsed)) {
          const migrated = migrateToCompactDatabase(parsed);
          const idbWrite = await writeToIndexedDB(migrated);
          if (key === LEGACY_DB_STORAGE_KEY) {
            safeLocalStorageRemove(LEGACY_DB_STORAGE_KEY);
          }
          if (!idbWrite.ok) {
            const lsWrite = safeLocalStorageSet(
              COMPACT_DB_STORAGE_KEY,
              JSON.stringify(migrated)
            );
            return {
              db: migrated,
              source: 'migrated_localstorage',
              storageWarning: lsWrite.ok ? undefined : lsWrite.errorMessage,
            };
          }
          return { db: migrated, source: 'migrated_localstorage' };
        }
      } catch {
        // Ignore corrupted JSON and continue
      }
    }

    // 3. First-time clean initialization (single idempotent seed)
    const fresh = createSeedDatabase();
    const idbRes = await writeToIndexedDB(fresh);
    if (idbRes.ok) {
      return { db: fresh, source: 'fresh_seed' };
    }

    // Fallback to compact localStorage if IndexedDB is blocked (e.g. private mode)
    const lsRes = safeLocalStorageSet(COMPACT_DB_STORAGE_KEY, JSON.stringify(fresh));
    if (lsRes.ok) {
      return { db: fresh, source: 'compact_localstorage' };
    }

    return {
      db: fresh,
      source: 'fresh_seed',
      storageWarning:
        lsRes.errorMessage ??
        'Browser storage is restricted; demo changes will persist for this session only.',
    };
  })();

  return activeLoadPromise;
}

/**
 * Persists database updates primarily to IndexedDB, falling back safely to
 * compact localStorage only if IndexedDB is unavailable.
 */
export async function persistDatabase(db: MediLinkDatabase): Promise<StorageResult> {
  const idbRes = await writeToIndexedDB(db);
  if (idbRes.ok) {
    return idbRes;
  }

  // Fallback to compact localStorage with QuotaExceededError guard
  return safeLocalStorageSet(COMPACT_DB_STORAGE_KEY, JSON.stringify(db));
}

export async function resetPersistedDatabase(): Promise<{
  db: MediLinkDatabase;
  storageWarning?: string;
}> {
  activeLoadPromise = null;
  safeLocalStorageRemove(LEGACY_DB_STORAGE_KEY);
  safeLocalStorageRemove(COMPACT_DB_STORAGE_KEY);

  const fresh = createSeedDatabase();
  const res = await persistDatabase(fresh);
  return {
    db: fresh,
    storageWarning: res.ok ? undefined : res.errorMessage,
  };
}
