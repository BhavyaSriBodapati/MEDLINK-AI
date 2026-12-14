export type UserRole = 'patient' | 'pharmacy' | 'admin';

export interface DemoUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  location: string;
  pharmacyId?: string; // Set when role === 'pharmacy'
  avatarInitials: string;
}

export interface Supplier {
  id: string;
  name: string;
  city: string;
  contactPhone: string;
  standardLeadTimeDays: number;
  reliabilityPercent: number;
}

export interface Pharmacy {
  id: string;
  name: string;
  area: string;
  address: string;
  district: 'Guntur';
  phone: string;
  licenseCode: string;
  operatingHours: string;
  isSimulated: true;
}

export interface Medicine {
  id: string;
  name: string;
  genericName: string;
  brand: string;
  strength: string;
  dosageForm: 'Tablet' | 'Capsule' | 'Syrup' | 'Injection' | 'Inhaler' | 'Drops' | 'Ointment';
  category: string;
  unitPrice: number;
  safetyDays: number;
}

export interface MedicineBatch {
  id: string;
  pharmacyId: string;
  medicineId: string;
  batchNumber: string;
  quantity: number; // Current remaining units in this batch
  expiryDate: string; // YYYY-MM-DD
  receivedDate: string; // YYYY-MM-DD
  supplierId: string;
  isQuarantined?: boolean;
}

export interface InventoryConfig {
  id: string;
  pharmacyId: string;
  medicineId: string;
  reservedQty: number;
  supplierId: string;
  supplierLeadTimeDays: number;
  lastVerifiedAt: string; // ISO timestamp
  verificationPending?: boolean;
}

export interface SaleRecord {
  id: string;
  pharmacyId: string;
  medicineId: string;
  batchId: string;
  batchNumber: string;
  quantity: number;
  unitPrice: number;
  totalAmount: number;
  soldAt: string; // ISO timestamp
  customerNote?: string;
}

export type ReservationStatus = 'Pending' | 'Accepted' | 'Rejected' | 'Fulfilled' | 'Cancelled';

export interface Reservation {
  id: string;
  patientId: string;
  patientName: string;
  pharmacyId: string;
  medicineId: string;
  quantity: number;
  status: ReservationStatus;
  note?: string;
  createdAt: string;
  updatedAt: string;
}

export type PurchaseOrderStatus = 'Confirmed' | 'Received' | 'Cancelled';

export interface PurchaseOrder {
  id: string;
  pharmacyId: string;
  medicineId: string;
  supplierId: string;
  quantity: number;
  status: PurchaseOrderStatus;
  confirmedBy: string;
  confirmedAt: string;
  expectedDeliveryDate: string;
  reason: string;
}

export interface AppNotification {
  id: string;
  targetRole: UserRole | 'all';
  targetUserId?: string;
  targetPharmacyId?: string;
  title: string;
  message: string;
  severity: 'info' | 'success' | 'warning' | 'critical';
  read: boolean;
  createdAt: string;
}

export type AvailabilityStatus = 'Available' | 'Low Stock' | 'Out of Stock' | 'Verification Pending';
export type RiskLevel = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
export type ExpiryBucket = 'EXPIRED' | 'EXPIRING_7D' | 'EXPIRING_30D' | 'HEALTHY';

export interface ShortageAnalysis {
  id: string;
  pharmacyId: string;
  pharmacyName: string;
  pharmacyArea: string;
  medicineId: string;
  medicineName: string;
  brand: string;
  strength: string;
  dosageForm: Medicine['dosageForm'];
  supplierId: string;
  supplierName: string;
  nonExpiredStock: number;
  expiredStock: number;
  reservedQty: number;
  usableStock: number;
  confirmedIncomingStock: number;
  netAvailablePosition: number;
  avgDailyDemand: number;
  recent7dAvg: number;
  recent14dAvg: number;
  recent30dAvg: number;
  predictedDemand7d: number;
  predictedDemand15d: number;
  predictedDemand30d: number;
  supplierLeadTimeDays: number;
  leadTimeDemand: number;
  safetyStock: number;
  reorderPoint: number;
  daysOfCover: number;
  projectedBalance7d: number;
  projectedBalance15d: number;
  projectedBalance30d: number;
  riskLevel: RiskLevel;
  availabilityStatus: AvailabilityStatus;
  reason: string;
  explanation: string;
  suggestedReorderQty: number;
  lastVerifiedAt: string;
  verificationPending: boolean;
  hasActivePO: boolean;
}

export interface ExpiryRecord {
  batchId: string;
  pharmacyId: string;
  pharmacyName: string;
  medicineId: string;
  medicineName: string;
  brand: string;
  strength: string;
  batchNumber: string;
  quantity: number;
  expiryDate: string;
  daysUntilExpiry: number;
  bucket: ExpiryBucket;
  fefoPriority: number;
  fefoSuggestion: string;
  isQuarantined: boolean;
}

export interface ForecastPoint {
  dateLabel: string;
  isoDate: string;
  historicalSales: number | null;
  predictedDemand: number | null;
  movingAverage: number | null;
}

export interface DemandForecast {
  medicineId: string;
  medicineName: string;
  pharmacyId: string; // 'ALL' or specific pharmacyId
  pharmacyName: string;
  periodDays: 7 | 15 | 30;
  avgDailyDemand: number;
  recent7dAvg: number;
  recent14dAvg: number;
  recent30dAvg: number;
  total90dSales: number;
  predictedTotalDemand: number;
  predicted7dDemand: number;
  predicted15dDemand: number;
  predicted30dDemand: number;
  nonExpiredStock: number;
  expiredStock: number;
  reservedQty: number;
  currentUsableStock: number;
  confirmedIncomingStock: number;
  netAvailablePosition: number;
  supplierLeadTimeDays: number;
  safetyStock: number;
  reorderPoint: number;
  daysOfCover: number;
  projectedEndingStock: number;
  riskLevel: RiskLevel;
  suggestedReorderQty: number;
  predictionReason: string;
  methodName: string;
  series: ForecastPoint[];
}

export interface MediLinkDatabase {
  version: number;
  seededAt: string;
  users: DemoUser[];
  suppliers: Supplier[];
  pharmacies: Pharmacy[];
  medicines: Medicine[];
  batches: MedicineBatch[];
  inventoryConfigs: InventoryConfig[];
  /** Compact 90-day chronological daily sales counts keyed by `${pharmacyId}:${medicineId}` */
  historicalDailySales?: Record<string, number[]>;
  sales: SaleRecord[];
  reservations: Reservation[];
  purchaseOrders: PurchaseOrder[];
  notifications: AppNotification[];
}
