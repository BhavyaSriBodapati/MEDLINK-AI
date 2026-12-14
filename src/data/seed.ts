import {
  AppNotification,
  DemoUser,
  InventoryConfig,
  MediLinkDatabase,
  Medicine,
  MedicineBatch,
  Pharmacy,
  PurchaseOrder,
  Reservation,
  SaleRecord,
  Supplier,
} from '../types';
import { addDays, toIsoDate } from '../utils/dateUtils';

/**
 * Deterministic PRNG (Mulberry32) so seeded sales and stock patterns
 * are 100% reproducible and never random on reload.
 */
function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createSeedDatabase(now: Date = new Date()): MediLinkDatabase {
  const rng = createSeededRng(20261214);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  const suppliers: Supplier[] = [
    {
      id: 'sup-1',
      name: 'Andhra Pharma Distributors',
      city: 'Vijayawada',
      contactPhone: '+91 866 248 9102',
      standardLeadTimeDays: 3,
      reliabilityPercent: 96,
    },
    {
      id: 'sup-2',
      name: 'Krishna MedLogistics Pvt Ltd',
      city: 'Hyderabad',
      contactPhone: '+91 40 2784 5510',
      standardLeadTimeDays: 4,
      reliabilityPercent: 93,
    },
    {
      id: 'sup-3',
      name: 'Coastal ColdChain Pharma',
      city: 'Guntur',
      contactPhone: '+91 863 223 4188',
      standardLeadTimeDays: 2,
      reliabilityPercent: 98,
    },
    {
      id: 'sup-4',
      name: 'Deccan Lifesciences Supply',
      city: 'Hyderabad',
      contactPhone: '+91 40 2321 7740',
      standardLeadTimeDays: 5,
      reliabilityPercent: 90,
    },
  ];

  const pharmacies: Pharmacy[] = [
    {
      id: 'ph-1',
      name: 'Apex Care Pharmacy',
      area: 'Brodipet',
      address: '4th Line, Brodipet Main Rd, Guntur, AP 522002',
      district: 'Guntur',
      phone: '+91 863 224 1091',
      licenseCode: 'AP-GNT-2024-0118',
      operatingHours: '07:30 AM – 11:00 PM',
      isSimulated: true,
    },
    {
      id: 'ph-2',
      name: 'Sri Sai Medicals & Surgicals',
      area: 'Arundelpet',
      address: '12th Cross, Arundelpet, Guntur, AP 522002',
      district: 'Guntur',
      phone: '+91 863 225 4820',
      licenseCode: 'AP-GNT-2024-0204',
      operatingHours: '08:00 AM – 10:30 PM',
      isSimulated: true,
    },
    {
      id: 'ph-3',
      name: 'Vijaya Health Mart',
      area: 'Lakshmipuram',
      address: 'Main Road, Lakshmipuram, Guntur, AP 522007',
      district: 'Guntur',
      phone: '+91 863 235 8812',
      licenseCode: 'AP-GNT-2024-0315',
      operatingHours: '24 Hours',
      isSimulated: true,
    },
    {
      id: 'ph-4',
      name: 'Nagarjuna Wellness Pharmacy',
      area: 'Pattabhipuram',
      address: 'Pattabhipuram Main Rd, Guntur, AP 522006',
      district: 'Guntur',
      phone: '+91 863 221 9034',
      licenseCode: 'AP-GNT-2024-0422',
      operatingHours: '08:00 AM – 10:00 PM',
      isSimulated: true,
    },
    {
      id: 'ph-5',
      name: 'Guntur Central Medicos',
      area: 'Kothapet',
      address: 'Near GGH Hospital Rd, Kothapet, Guntur, AP 522001',
      district: 'Guntur',
      phone: '+91 863 222 6170',
      licenseCode: 'AP-GNT-2024-0509',
      operatingHours: '24 Hours',
      isSimulated: true,
    },
    {
      id: 'ph-6',
      name: 'Krishna LifeCare Pharmacy',
      area: 'Chandramouli Nagar',
      address: '3rd Lane, Chandramouli Nagar, Guntur, AP 522007',
      district: 'Guntur',
      phone: '+91 863 238 4419',
      licenseCode: 'AP-GNT-2024-0631',
      operatingHours: '07:00 AM – 10:30 PM',
      isSimulated: true,
    },
    {
      id: 'ph-7',
      name: 'Amaravati MedPlus Hub',
      area: 'Mangalagiri Road',
      address: 'NH-16 Service Rd, Autonagar, Guntur, AP 522001',
      district: 'Guntur',
      phone: '+91 863 229 3705',
      licenseCode: 'AP-GNT-2024-0744',
      operatingHours: '08:00 AM – 11:00 PM',
      isSimulated: true,
    },
    {
      id: 'ph-8',
      name: 'Palnadu Jan Aushadhi Kendra',
      area: 'Tenali Road',
      address: 'Nallapadu-Tenali Rd, Guntur, AP 522005',
      district: 'Guntur',
      phone: '+91 863 226 1195',
      licenseCode: 'AP-GNT-2024-0852',
      operatingHours: '08:30 AM – 09:30 PM',
      isSimulated: true,
    },
  ];

  const users: DemoUser[] = [
    {
      id: 'usr-patient-1',
      name: 'Ananya Rao',
      email: 'ananya.rao@demo.medilink.ai',
      role: 'patient',
      location: 'Brodipet, Guntur',
      avatarInitials: 'AR',
    },
    {
      id: 'usr-pharm-1',
      name: 'Dr. Karthik Reddy',
      email: 'karthik.apex@demo.medilink.ai',
      role: 'pharmacy',
      location: 'Brodipet, Guntur',
      pharmacyId: 'ph-1',
      avatarInitials: 'KR',
    },
    {
      id: 'usr-pharm-2',
      name: 'Suresh Babu',
      email: 'suresh.srisai@demo.medilink.ai',
      role: 'pharmacy',
      location: 'Arundelpet, Guntur',
      pharmacyId: 'ph-2',
      avatarInitials: 'SB',
    },
    {
      id: 'usr-admin-1',
      name: 'Dr. Meenakshi Sharma',
      email: 'admin.guntur@demo.medilink.ai',
      role: 'admin',
      location: 'District Health Hub, Guntur',
      avatarInitials: 'MS',
    },
  ];

  const medicines: Medicine[] = [
    { id: 'med-01', name: 'Paracetamol', genericName: 'Acetaminophen', brand: 'Crocin Advance', strength: '500mg', dosageForm: 'Tablet', category: 'Analgesic & Antipyretic', unitPrice: 22, safetyDays: 3 },
    { id: 'med-02', name: 'Amoxicillin', genericName: 'Amoxicillin Trihydrate', brand: 'Moxikind', strength: '500mg', dosageForm: 'Capsule', category: 'Antibiotic', unitPrice: 95, safetyDays: 3 },
    { id: 'med-03', name: 'Insulin Glargine', genericName: 'Insulin Glargine', brand: 'Lantus SoloStar', strength: '100 IU/mL', dosageForm: 'Injection', category: 'Endocrinology / Diabetes', unitPrice: 640, safetyDays: 4 },
    { id: 'med-04', name: 'Azithromycin', genericName: 'Azithromycin', brand: 'Azithral', strength: '500mg', dosageForm: 'Tablet', category: 'Antibiotic', unitPrice: 118, safetyDays: 3 },
    { id: 'med-05', name: 'Metformin', genericName: 'Metformin HCl', brand: 'Glycomet', strength: '500mg', dosageForm: 'Tablet', category: 'Endocrinology / Diabetes', unitPrice: 38, safetyDays: 3 },
    { id: 'med-06', name: 'Atorvastatin', genericName: 'Atorvastatin Calcium', brand: 'Atorva', strength: '20mg', dosageForm: 'Tablet', category: 'Cardiovascular', unitPrice: 110, safetyDays: 3 },
    { id: 'med-07', name: 'Amlodipine', genericName: 'Amlodipine Besylate', brand: 'Amlokind', strength: '5mg', dosageForm: 'Tablet', category: 'Cardiovascular', unitPrice: 42, safetyDays: 3 },
    { id: 'med-08', name: 'Salbutamol', genericName: 'Salbutamol Sulfate', brand: 'Asthalin', strength: '100mcg', dosageForm: 'Inhaler', category: 'Respiratory', unitPrice: 165, safetyDays: 4 },
    { id: 'med-09', name: 'Pantoprazole', genericName: 'Pantoprazole Sodium', brand: 'Pan-40', strength: '40mg', dosageForm: 'Tablet', category: 'Gastrointestinal', unitPrice: 145, safetyDays: 3 },
    { id: 'med-10', name: 'Cetirizine', genericName: 'Cetirizine HCl', brand: 'Okacet', strength: '10mg', dosageForm: 'Tablet', category: 'Antihistamine', unitPrice: 28, safetyDays: 3 },
    { id: 'med-11', name: 'Losartan', genericName: 'Losartan Potassium', brand: 'Losar', strength: '50mg', dosageForm: 'Tablet', category: 'Cardiovascular', unitPrice: 86, safetyDays: 3 },
    { id: 'med-12', name: 'Montelukast + Levocetirizine', genericName: 'Montelukast Sodium', brand: 'Montair LC', strength: '10mg/5mg', dosageForm: 'Tablet', category: 'Respiratory', unitPrice: 198, safetyDays: 3 },
    { id: 'med-13', name: 'Ceftriaxone', genericName: 'Ceftriaxone Sodium', brand: 'Monocef', strength: '1g', dosageForm: 'Injection', category: 'Antibiotic', unitPrice: 74, safetyDays: 4 },
    { id: 'med-14', name: 'Omeprazole', genericName: 'Omeprazole', brand: 'Omez', strength: '20mg', dosageForm: 'Capsule', category: 'Gastrointestinal', unitPrice: 54, safetyDays: 3 },
    { id: 'med-15', name: 'Clopidogrel', genericName: 'Clopidogrel Bisulfate', brand: 'Plavix', strength: '75mg', dosageForm: 'Tablet', category: 'Cardiovascular', unitPrice: 132, safetyDays: 3 },
    { id: 'med-16', name: 'Glimepiride', genericName: 'Glimepiride', brand: 'Amaryl', strength: '2mg', dosageForm: 'Tablet', category: 'Endocrinology / Diabetes', unitPrice: 125, safetyDays: 3 },
    { id: 'med-17', name: 'Doxycycline', genericName: 'Doxycycline Hyclate', brand: 'Doxy-1', strength: '100mg', dosageForm: 'Capsule', category: 'Antibiotic', unitPrice: 68, safetyDays: 3 },
    { id: 'med-18', name: 'Ibuprofen', genericName: 'Ibuprofen', brand: 'Brufen', strength: '400mg', dosageForm: 'Tablet', category: 'Analgesic & Antipyretic', unitPrice: 32, safetyDays: 3 },
    { id: 'med-19', name: 'Cefixime', genericName: 'Cefixime', brand: 'Taxim-O', strength: '200mg', dosageForm: 'Tablet', category: 'Antibiotic', unitPrice: 115, safetyDays: 3 },
    { id: 'med-20', name: 'Budesonide', genericName: 'Budesonide', brand: 'Budecort', strength: '200mcg', dosageForm: 'Inhaler', category: 'Respiratory', unitPrice: 295, safetyDays: 4 },
    { id: 'med-21', name: 'Levothyroxine', genericName: 'Levothyroxine Sodium', brand: 'Thyronorm', strength: '50mcg', dosageForm: 'Tablet', category: 'Endocrinology / Thyroid', unitPrice: 92, safetyDays: 3 },
    { id: 'med-22', name: 'Ondansetron', genericName: 'Ondansetron', brand: 'Emeset', strength: '4mg', dosageForm: 'Tablet', category: 'Gastrointestinal', unitPrice: 58, safetyDays: 3 },
    { id: 'med-23', name: 'Amoxicillin + Clavulanate', genericName: 'Co-Amoxiclav', brand: 'Augmentin', strength: '625mg', dosageForm: 'Tablet', category: 'Antibiotic', unitPrice: 210, safetyDays: 3 },
    { id: 'med-24', name: 'Paracetamol Syrup', genericName: 'Acetaminophen', brand: 'Calpol Pediatric', strength: '250mg/5mL', dosageForm: 'Syrup', category: 'Pediatric Care', unitPrice: 48, safetyDays: 3 },
    { id: 'med-25', name: 'Vitamin D3', genericName: 'Cholecalciferol', brand: 'Uprise-D3', strength: '60000 IU', dosageForm: 'Capsule', category: 'Nutritional', unitPrice: 135, safetyDays: 3 },
    { id: 'med-26', name: 'Furosemide', genericName: 'Furosemide', brand: 'Lasix', strength: '40mg', dosageForm: 'Tablet', category: 'Cardiovascular', unitPrice: 24, safetyDays: 3 },
    { id: 'med-27', name: 'Ciprofloxacin', genericName: 'Ciprofloxacin HCl', brand: 'Ciplox', strength: '500mg', dosageForm: 'Tablet', category: 'Antibiotic', unitPrice: 49, safetyDays: 3 },
    { id: 'med-28', name: 'Mupirocin', genericName: 'Mupirocin', brand: 'T-Bact', strength: '2% w/w', dosageForm: 'Ointment', category: 'Dermatology', unitPrice: 140, safetyDays: 3 },
    { id: 'med-29', name: 'Telmisartan', genericName: 'Telmisartan', brand: 'Telma', strength: '40mg', dosageForm: 'Tablet', category: 'Cardiovascular', unitPrice: 112, safetyDays: 3 },
    { id: 'med-30', name: 'Tobramycin Eye Drops', genericName: 'Tobramycin', brand: 'Tobrex', strength: '0.3% w/v', dosageForm: 'Drops', category: 'Ophthalmology', unitPrice: 88, safetyDays: 3 },
  ];

  // Base daily demand per medicine (units/day at a typical active Guntur pharmacy)
  const baseDemandByMed: Record<string, number> = {
    'med-01': 28,
    'med-02': 14,
    'med-03': 6,
    'med-04': 12,
    'med-05': 20,
    'med-06': 15,
    'med-07': 16,
    'med-08': 7,
    'med-09': 18,
    'med-10': 22,
    'med-11': 11,
    'med-12': 13,
    'med-13': 5,
    'med-14': 14,
    'med-15': 9,
    'med-16': 10,
    'med-17': 8,
    'med-18': 15,
    'med-19': 9,
    'med-20': 5,
    'med-21': 12,
    'med-22': 10,
    'med-23': 11,
    'med-24': 9,
    'med-25': 8,
    'med-26': 7,
    'med-27': 8,
    'med-28': 4,
    'med-29': 13,
    'med-30': 5,
  };

  const batches: MedicineBatch[] = [];
  const inventoryConfigs: InventoryConfig[] = [];
  const historicalDailySales: Record<string, number[]> = {};
  const sales: SaleRecord[] = [];

  let batchSeq = 1001;
  let saleSeq = 1;

  // Pharmacy demand multipliers so each Guntur location has distinct demand profile
  const pharmacyDemandScale: Record<string, number> = {
    'ph-1': 1.05,
    'ph-2': 0.92,
    'ph-3': 1.15,
    'ph-4': 0.85,
    'ph-5': 1.25,
    'ph-6': 0.8,
    'ph-7': 0.95,
    'ph-8': 0.78,
  };

  // Curated overrides to ensure rich, realistic scenarios:
  // - Multiple CRITICAL shortages (including Paracetamol, Amoxicillin, Insulin Glargine, Azithromycin, Salbutamol)
  // - Expired batches (never counted in usable stock!)
  // - Expiring within 7 days and within 30 days
  // - Verification pending entries
  // - Out of stock at some pharmacies while available at others
  const scenarioOverrides: Record<
    string,
    {
      usableQty: number;
      reservedQty?: number;
      leadTime?: number;
      verificationPending?: boolean;
      verifiedHoursAgo?: number;
      extraExpiringInDays?: { days: number; qty: number }[];
    }
  > = {
    // Primary Pharmacy (Apex Care Pharmacy, Brodipet) - Showcase scenarios
    'ph-1:med-01': {
      // Paracetamol 500mg -> CRITICAL (high demand ~29/day, 4d lead time, low usable stock)
      usableQty: 32,
      reservedQty: 10,
      leadTime: 4,
      verifiedHoursAgo: 1,
    },
    'ph-1:med-02': {
      // Amoxicillin 500mg -> CRITICAL (demand ~15/day, 5d lead time, low stock)
      usableQty: 18,
      reservedQty: 6,
      leadTime: 5,
      verifiedHoursAgo: 2,
    },
    'ph-1:med-03': {
      // Insulin Glargine -> CRITICAL & 0 usable stock because only batch is EXPIRED!
      usableQty: 0,
      reservedQty: 0,
      leadTime: 3,
      verifiedHoursAgo: 3,
      extraExpiringInDays: [{ days: -6, qty: 12 }],
    },
    'ph-1:med-04': {
      // Azithromycin 500mg -> HIGH risk (near ROP)
      usableQty: 58,
      reservedQty: 6,
      leadTime: 4,
      verifiedHoursAgo: 4,
      extraExpiringInDays: [{ days: 5, qty: 14 }],
    },
    'ph-1:med-05': {
      // Metformin 500mg -> MEDIUM risk + batch expiring in 22 days
      usableQty: 145,
      reservedQty: 12,
      leadTime: 3,
      verifiedHoursAgo: 2,
      extraExpiringInDays: [{ days: 22, qty: 35 }],
    },
    'ph-1:med-08': {
      // Salbutamol Inhaler -> LOW/healthy, has batch expiring in 4 days (FEFO alert!)
      usableQty: 75,
      reservedQty: 3,
      leadTime: 3,
      verifiedHoursAgo: 5,
      extraExpiringInDays: [{ days: 4, qty: 9 }],
    },
    'ph-1:med-09': {
      // Pantoprazole -> healthy + batch expiring in 18 days
      usableQty: 180,
      reservedQty: 5,
      leadTime: 3,
      verifiedHoursAgo: 1,
      extraExpiringInDays: [{ days: 18, qty: 40 }],
    },
    'ph-1:med-13': {
      // Ceftriaxone 1g -> Expired batch + healthy batch
      usableQty: 44,
      reservedQty: 2,
      leadTime: 4,
      verifiedHoursAgo: 6,
      extraExpiringInDays: [{ days: -11, qty: 8 }],
    },
    'ph-1:med-23': {
      // Augmentin 625mg -> Verification Pending
      usableQty: 48,
      reservedQty: 4,
      leadTime: 4,
      verificationPending: true,
      verifiedHoursAgo: 38,
    },

    // Sri Sai Medicals (ph-2, Arundelpet)
    'ph-2:med-01': {
      // Paracetamol -> CRITICAL here too (out of stock / near zero)
      usableQty: 12,
      reservedQty: 4,
      leadTime: 4,
      verifiedHoursAgo: 3,
      extraExpiringInDays: [{ days: -4, qty: 20 }],
    },
    'ph-2:med-03': {
      // Insulin Glargine -> Available here!
      usableQty: 52,
      reservedQty: 4,
      leadTime: 2,
      verifiedHoursAgo: 1,
    },
    'ph-2:med-06': {
      // Atorvastatin -> HIGH risk + expiring in 6 days
      usableQty: 42,
      reservedQty: 5,
      leadTime: 4,
      verifiedHoursAgo: 4,
      extraExpiringInDays: [{ days: 6, qty: 15 }],
    },
    'ph-2:med-12': {
      // Montair LC -> CRITICAL
      usableQty: 14,
      reservedQty: 2,
      leadTime: 5,
      verifiedHoursAgo: 2,
    },

    // Vijaya Health Mart (ph-3, Lakshmipuram) - Well stocked hub
    'ph-3:med-01': { usableQty: 310, reservedQty: 15, leadTime: 3, verifiedHoursAgo: 1 },
    'ph-3:med-02': { usableQty: 185, reservedQty: 8, leadTime: 3, verifiedHoursAgo: 2 },
    'ph-3:med-03': { usableQty: 68, reservedQty: 4, leadTime: 2, verifiedHoursAgo: 1 },
    'ph-3:med-18': {
      usableQty: 120,
      reservedQty: 0,
      leadTime: 3,
      verifiedHoursAgo: 3,
      extraExpiringInDays: [{ days: 26, qty: 25 }],
    },

    // Nagarjuna Wellness (ph-4, Pattabhipuram)
    'ph-4:med-01': { usableQty: 165, reservedQty: 8, leadTime: 3, verifiedHoursAgo: 2 },
    'ph-4:med-04': { usableQty: 16, reservedQty: 4, leadTime: 5, verifiedHoursAgo: 5 }, // CRITICAL
    'ph-4:med-09': { usableQty: 24, reservedQty: 6, leadTime: 4, verifiedHoursAgo: 4 }, // CRITICAL
    'ph-4:med-24': {
      usableQty: 38,
      reservedQty: 0,
      leadTime: 3,
      verifiedHoursAgo: 3,
      extraExpiringInDays: [{ days: 5, qty: 10 }],
    },

    // Guntur Central Medicos (ph-5, Kothapet - 24hr near GGH)
    'ph-5:med-01': { usableQty: 420, reservedQty: 20, leadTime: 2, verifiedHoursAgo: 1 },
    'ph-5:med-02': { usableQty: 210, reservedQty: 10, leadTime: 3, verifiedHoursAgo: 1 },
    'ph-5:med-08': { usableQty: 8, reservedQty: 2, leadTime: 4, verifiedHoursAgo: 2 }, // CRITICAL
    'ph-5:med-13': { usableQty: 12, reservedQty: 2, leadTime: 4, verifiedHoursAgo: 2 }, // HIGH/CRITICAL
    'ph-5:med-20': {
      usableQty: 32,
      reservedQty: 2,
      leadTime: 3,
      verifiedHoursAgo: 4,
      extraExpiringInDays: [{ days: 19, qty: 6 }],
    },

    // Krishna LifeCare (ph-6, Chandramouli Nagar)
    'ph-6:med-01': { usableQty: 140, reservedQty: 4, leadTime: 3, verifiedHoursAgo: 3 },
    'ph-6:med-05': { usableQty: 25, reservedQty: 5, leadTime: 4, verifiedHoursAgo: 6 }, // CRITICAL
    'ph-6:med-15': { usableQty: 28, reservedQty: 2, leadTime: 4, verifiedHoursAgo: 38, verificationPending: true },

    // Amaravati MedPlus Hub (ph-7, Mangalagiri Rd)
    'ph-7:med-01': { usableQty: 260, reservedQty: 10, leadTime: 3, verifiedHoursAgo: 2 },
    'ph-7:med-03': { usableQty: 48, reservedQty: 2, leadTime: 2, verifiedHoursAgo: 2 },
    'ph-7:med-10': { usableQty: 22, reservedQty: 4, leadTime: 4, verifiedHoursAgo: 3 }, // CRITICAL

    // Palnadu Jan Aushadhi Kendra (ph-8, Tenali Rd)
    'ph-8:med-01': { usableQty: 190, reservedQty: 6, leadTime: 4, verifiedHoursAgo: 2 },
    'ph-8:med-02': { usableQty: 14, reservedQty: 2, leadTime: 5, verifiedHoursAgo: 5 }, // CRITICAL
    'ph-8:med-07': {
      usableQty: 95,
      reservedQty: 5,
      leadTime: 3,
      verifiedHoursAgo: 3,
      extraExpiringInDays: [{ days: -8, qty: 15 }, { days: 24, qty: 20 }],
    },
  };

  for (const pharmacy of pharmacies) {
    const scale = pharmacyDemandScale[pharmacy.id] ?? 1.0;

    for (let mIdx = 0; mIdx < medicines.length; mIdx++) {
      const med = medicines[mIdx];
      const key = `${pharmacy.id}:${med.id}`;
      const override = scenarioOverrides[key];
      const supplier = suppliers[(mIdx + pharmacies.indexOf(pharmacy)) % suppliers.length];
      const leadTime = override?.leadTime ?? supplier.standardLeadTimeDays;
      const dailyAvg = (baseDemandByMed[med.id] ?? 8) * scale;

      // Default stock level varies deterministically across 8 pharmacies & 30 meds
      const stockDaysFactor = 10 + Math.floor(rng() * 16); // 10..25 days of stock normally
      const targetUsable = override ? override.usableQty : Math.max(15, Math.round(dailyAvg * stockDaysFactor));
      const reservedQty = override?.reservedQty ?? (rng() > 0.72 ? Math.floor(rng() * 5) + 1 : 0);

      const verifiedHoursAgo = override?.verifiedHoursAgo ?? (Math.floor(rng() * 14) + 1);
      const lastVerifiedAt = new Date(now.getTime() - verifiedHoursAgo * 3600 * 1000).toISOString();

      inventoryConfigs.push({
        id: `cfg-${pharmacy.id}-${med.id}`,
        pharmacyId: pharmacy.id,
        medicineId: med.id,
        reservedQty,
        supplierId: supplier.id,
        supplierLeadTimeDays: leadTime,
        lastVerifiedAt,
        verificationPending: override?.verificationPending ?? false,
      });

      // Add extra expiring / expired batches if specified
      let allocatedToExpiringValid = 0;
      if (override?.extraExpiringInDays) {
        for (const ex of override.extraExpiringInDays) {
          const bId = `bat-${batchSeq++}`;
          batches.push({
            id: bId,
            pharmacyId: pharmacy.id,
            medicineId: med.id,
            batchNumber: `ML-${med.id.slice(-2).toUpperCase()}-${batchSeq}`,
            quantity: ex.qty,
            expiryDate: toIsoDate(addDays(today, ex.days)),
            receivedDate: toIsoDate(addDays(today, -95)),
            supplierId: supplier.id,
          });
          if (ex.days > 0) {
            allocatedToExpiringValid += ex.qty;
          }
        }
      }

      // Main non-expired usable batches
      const remainingUsable = Math.max(0, targetUsable - allocatedToExpiringValid);
      if (remainingUsable > 0) {
        if (remainingUsable >= 40) {
          const firstPart = Math.round(remainingUsable * 0.42);
          const secondPart = remainingUsable - firstPart;

          const expDays1 = 90 + Math.floor(rng() * 110);
          const expDays2 = 220 + Math.floor(rng() * 240);

          batches.push({
            id: `bat-${batchSeq++}`,
            pharmacyId: pharmacy.id,
            medicineId: med.id,
            batchNumber: `ML-${med.id.slice(-2).toUpperCase()}-${batchSeq}`,
            quantity: firstPart,
            expiryDate: toIsoDate(addDays(today, expDays1)),
            receivedDate: toIsoDate(addDays(today, -45)),
            supplierId: supplier.id,
          });
          batches.push({
            id: `bat-${batchSeq++}`,
            pharmacyId: pharmacy.id,
            medicineId: med.id,
            batchNumber: `ML-${med.id.slice(-2).toUpperCase()}-${batchSeq}`,
            quantity: secondPart,
            expiryDate: toIsoDate(addDays(today, expDays2)),
            receivedDate: toIsoDate(addDays(today, -12)),
            supplierId: supplier.id,
          });
        } else {
          const expDays = 110 + Math.floor(rng() * 180);
          batches.push({
            id: `bat-${batchSeq++}`,
            pharmacyId: pharmacy.id,
            medicineId: med.id,
            batchNumber: `ML-${med.id.slice(-2).toUpperCase()}-${batchSeq}`,
            quantity: remainingUsable,
            expiryDate: toIsoDate(addDays(today, expDays)),
            receivedDate: toIsoDate(addDays(today, -20)),
            supplierId: supplier.id,
          });
        }
      }

      // Generate 90 days (3 months) of deterministic historical daily sales in compact array form
      // plus 1 recent sample POS receipt for the first 3 medicines per pharmacy for UI ledger realism
      const primaryBatchId = batches[batches.length - 1]?.id ?? `bat-hist-${pharmacy.id}-${med.id}`;
      const primaryBatchNum = batches[batches.length - 1]?.batchNumber ?? `HIST-${med.id.slice(-2)}`;
      const dailySeries: number[] = [];

      for (let daysAgo = 89; daysAgo >= 0; daysAgo--) {
        const saleDate = addDays(today, -daysAgo);
        const dayOfWeek = saleDate.getDay();
        const weekdayFactor = dayOfWeek === 0 ? 0.78 : dayOfWeek === 6 ? 1.12 : 1.0;
        const gentleTrend = daysAgo < 14 ? 1.06 : 1.0; // slight recent demand uptick
        const noise = 0.8 + rng() * 0.4; // deterministic +/- 20%
        const qtySold = Math.max(1, Math.round(dailyAvg * weekdayFactor * gentleTrend * noise));
        dailySeries.push(qtySold);

        // Keep a few realistic recent counter receipts in sales[] without duplicating 21,600 rows
        if (daysAgo === 0 && mIdx < 3) {
          const soldAtDate = new Date(
            saleDate.getFullYear(),
            saleDate.getMonth(),
            saleDate.getDate(),
            10 + mIdx * 2,
            15 + mIdx * 10
          );
          // Subtract from dailySeries[89] so total daily volume stays exact (baseline + live sales)
          const receiptQty = Math.min(qtySold, 4 + mIdx);
          dailySeries[dailySeries.length - 1] = Math.max(0, qtySold - receiptQty);
          sales.push({
            id: `sale-${saleSeq++}`,
            pharmacyId: pharmacy.id,
            medicineId: med.id,
            batchId: primaryBatchId,
            batchNumber: primaryBatchNum,
            quantity: receiptQty,
            unitPrice: med.unitPrice,
            totalAmount: receiptQty * med.unitPrice,
            soldAt: soldAtDate.toISOString(),
            customerNote: 'Sample Counter POS Dispense',
          });
        }
      }
      historicalDailySales[`${pharmacy.id}:${med.id}`] = dailySeries;
    }
  }

  // Seed sample reservations so Patient & Pharmacy dashboards immediately show connected workflow
  const reservations: Reservation[] = [
    {
      id: 'res-1001',
      patientId: 'usr-patient-1',
      patientName: 'Ananya Rao',
      pharmacyId: 'ph-1',
      medicineId: 'med-01',
      quantity: 4,
      status: 'Pending',
      note: 'Fever prescription pickup this evening',
      createdAt: new Date(now.getTime() - 2 * 3600 * 1000).toISOString(),
      updatedAt: new Date(now.getTime() - 2 * 3600 * 1000).toISOString(),
    },
    {
      id: 'res-1002',
      patientId: 'usr-patient-1',
      patientName: 'Ananya Rao',
      pharmacyId: 'ph-3',
      medicineId: 'med-05',
      quantity: 6,
      status: 'Accepted',
      note: 'Monthly diabetes refill',
      createdAt: new Date(now.getTime() - 20 * 3600 * 1000).toISOString(),
      updatedAt: new Date(now.getTime() - 18 * 3600 * 1000).toISOString(),
    },
    {
      id: 'res-1003',
      patientId: 'usr-patient-1',
      patientName: 'Ananya Rao',
      pharmacyId: 'ph-1',
      medicineId: 'med-08',
      quantity: 1,
      status: 'Pending',
      note: 'Asthalin inhaler urgent request',
      createdAt: new Date(now.getTime() - 45 * 60 * 1000).toISOString(),
      updatedAt: new Date(now.getTime() - 45 * 60 * 1000).toISOString(),
    },
  ];

  // One confirmed incoming PO (human-confirmed) to showcase incoming stock calculation
  const purchaseOrders: PurchaseOrder[] = [
    {
      id: 'po-5001',
      pharmacyId: 'ph-1',
      medicineId: 'med-04',
      supplierId: 'sup-2',
      quantity: 180,
      status: 'Confirmed',
      confirmedBy: 'Dr. Karthik Reddy',
      confirmedAt: new Date(now.getTime() - 10 * 3600 * 1000).toISOString(),
      expectedDeliveryDate: toIsoDate(addDays(today, 3)),
      reason: 'Proactive replenishment for Azithromycin 500mg before safety buffer depletion',
    },
  ];

  const notifications: AppNotification[] = [
    {
      id: 'notif-1',
      targetRole: 'patient',
      targetUserId: 'usr-patient-1',
      title: 'Reservation Accepted — Vijaya Health Mart',
      message: 'Your reservation for 6 units of Metformin 500mg (Glycomet) has been confirmed for pickup.',
      severity: 'success',
      read: false,
      createdAt: new Date(now.getTime() - 18 * 3600 * 1000).toISOString(),
    },
    {
      id: 'notif-2',
      targetRole: 'pharmacy',
      targetPharmacyId: 'ph-1',
      title: 'Critical Shortage: Paracetamol 500mg',
      message: 'Usable stock (22 units) is below lead-time demand (4 days). Immediate restock recommended.',
      severity: 'critical',
      read: false,
      createdAt: new Date(now.getTime() - 90 * 60 * 1000).toISOString(),
    },
    {
      id: 'notif-3',
      targetRole: 'pharmacy',
      targetPharmacyId: 'ph-1',
      title: '2 New Patient Reservation Requests',
      message: 'Ananya Rao requested 4 units of Paracetamol 500mg and 1 unit of Salbutamol 100mcg Inhaler.',
      severity: 'info',
      read: false,
      createdAt: new Date(now.getTime() - 45 * 60 * 1000).toISOString(),
    },
    {
      id: 'notif-4',
      targetRole: 'pharmacy',
      targetPharmacyId: 'ph-1',
      title: 'FEFO Expiry Alert: Salbutamol 100mcg',
      message: '9 units expire within 4 days. Prioritize FEFO dispatch or supplier return.',
      severity: 'warning',
      read: false,
      createdAt: new Date(now.getTime() - 4 * 3600 * 1000).toISOString(),
    },
    {
      id: 'notif-5',
      targetRole: 'admin',
      title: 'Guntur District Shortage Watch (Simulated)',
      message: 'Multiple pharmacies show critical stock coverage on Paracetamol 500mg and Amoxicillin 500mg.',
      severity: 'critical',
      read: false,
      createdAt: new Date(now.getTime() - 2 * 3600 * 1000).toISOString(),
    },
  ];

  return {
    version: 2,
    seededAt: now.toISOString(),
    users,
    suppliers,
    pharmacies,
    medicines,
    batches,
    inventoryConfigs,
    historicalDailySales,
    sales,
    reservations,
    purchaseOrders,
    notifications,
  };
}
