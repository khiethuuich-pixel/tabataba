export type OrderStep = 1 | 2 | 3 | 4 | 5;

export type TrackedOrderStage =
  | 'pending'
  | 'paid'
  | 'ordered'
  | 'shipped'
  | 'arrived'
  | 'cancelled'
  | 'refunded';

export interface TrackedOrderProduct {
  productName: string;
  textureNote: string;
  qty: number;
  unitPrice?: number;
  shopNote?: string;
  stage: TrackedOrderStage;
  paid: boolean;
  ordered: boolean;
  shipped: boolean;
  arrived: boolean;
  cancelled: boolean;
  refunded: boolean;
}

export interface TrackedOrderRecord {
  id: string;
  customerName: string;
  phoneLast3: string;
  maskedCustomerLabel: string;
  sheetTab: string;
  totalQty: number;
  excludedQty?: number;
  totalAmount?: number;
  originalTotalAmount?: number;
  shopNote?: string;
  stage: TrackedOrderStage;
  paid: boolean;
  ordered: boolean;
  shipped: boolean;
  arrived: boolean;
  cancelled: boolean;
  refunded: boolean;
  items: TrackedOrderProduct[];
}

export interface OrderTrackingResponse {
  ok: boolean;
  source: 'apps_script' | 'google_sheet_csv' | 'unavailable';
  sheetTab: string;
  updatedAtMs: number;
  orders: TrackedOrderRecord[];
  message?: string;
}

export interface AdminEditableOrderItem {
  productName: string;
  textureNote: string;
  qty: number;
  unitPrice: number;
  paid: boolean;
  ordered: boolean;
  shipped: boolean;
  arrived: boolean;
  cancelled: boolean;
  refunded: boolean;
  shopNote: string;
}

export interface AdminEditableOrderRecord {
  id: string;
  sheetTab: string;
  startRow: number;
  rowCount: number;
  orderCode: string;
  customerLabel: string;
  customerName: string;
  phoneLast3: string;
  totalAmount: number;
  totalActiveQty: number;
  totalActiveAmount: number;
  excludedQty: number;
  billUrl: string;
  auditNote: string;
  shopNote: string;
  vaultNote: string;
  vaultItemId?: string;
  trackedId?: string;
  originalFirstItem?: string;
  hasOverlay?: boolean;
  items: AdminEditableOrderItem[];
}

export interface AdminOrdersListResponse {
  ok: boolean;
  editSupported: boolean;
  storageMode?: 'apps_script' | 'redis_overlay' | 'local_overlay' | 'unavailable';
  source: 'apps_script' | 'public_tracker' | 'unavailable';
  sheetTab: string;
  availableTabs: string[];
  orders: AdminEditableOrderRecord[];
  message?: string;
}

export interface AdminOrderUpdatePayload {
  sheetTab: string;
  startRow: number;
  originalRowCount: number;
  orderCode: string;
  expectedCustomerLabel: string;
  trackedId?: string;
  originalFirstItem?: string;
  totalAmountOverride?: number | null;
  shopNote: string;
  vaultNote?: string;
  items: AdminEditableOrderItem[];
  gasUrl?: string;
}

export type PaymentGateMode = 'strict_manual';

export type SortOption = 'default' | 'price_asc' | 'price_desc' | 'weight_desc' | 'weight_asc';

export type StoreScheduleMode = 'always_open' | 'timed' | 'manual_closed';

export interface StoreSchedule {
  mode: StoreScheduleMode;
  closeAtMs: number;
  batchLabel: string;
  closedMessage: string;
  updatedBy?: string;
  updatedAtMs?: number;
}

export interface StoreScheduleStatus {
  isOpen: boolean;
  reason: 'always_open' | 'timed_open' | 'expired' | 'manual_closed';
  remainingMs: number;
}

export interface BrandAvailabilityConfig {
  enabled: boolean;
  openAtMs?: number;
  closeAtMs?: number;
}

export interface BrandAvailabilityStatus {
  visible: boolean;
  isOpen: boolean;
  reason: 'hidden' | 'open_always' | 'scheduled_upcoming' | 'timed_open' | 'expired';
  remainingMs: number;
  openAtMs: number;
  closeAtMs: number;
}

export interface SavedBrandCatalog {
  brandId: string;
  brandName: string;
  sheetTab: string;
  itemCount: number;
  products: ProductItem[];
  updatedAtMs?: number;
  isBuiltIn?: boolean;
  driveFileUrl?: string;
}

export interface StorefrontBrandPage {
  brandId: string;
  brandName: string;
  sheetTab: string;
  subtitle: string;
  catalogDate?: string;
  products: ProductItem[];
}

export interface ProductTextureOption {
  name: string;
  forceRange?: string;
  note?: string;
}

export interface ProductItem {
  id: string;
  code: string;
  name: string;
  brandName?: string;
  group: string;
  weight: number; // grams (0 when not specified by brand)
  weightLabel?: string; // e.g. "Dưới 10g", "215g ±10g"
  price: number; // VND
  packagingNote?: string; // packaging or variant label
  textureNote?: string;
  textureOptions?: ProductTextureOption[]; // selectable brand-specific texture options
  extraNote?: string; // brand-specific extra note (e.g. D53, D90, D91)
  imageUrl?: string;
  inStock?: boolean;
}

export interface GroupMeta {
  name: string;
  order: number;
  textureDescription: string;
  imageSrc: string;
  surfaceTint: string;
}

export interface RuleEntry {
  sectionTitle?: string;
  sectionNote?: string;
  heading: string;
  text: string;
  highlightNote?: string;
  isCalloutBox?: boolean;
}

export interface RulePage {
  id: string;
  index: number;
  tabLabel: string;
  pagerLabel: string;
  title: string;
  subtitle: string;
  isAppendix?: boolean;
  items: RuleEntry[];
}

export interface CustomerInfo {
  name: string;
  contact: string;
  note: string;
}

export interface ShopSettings {
  brandName: string;
  batchLabel: string;
  sheetId: string;
  sheetTab: string;
  gasUrl: string;
  bankId: string;
  bankAccount: string;
  bankHolder: string;
  pageSize: number;
  weightFeePerKg: number;
  paymentMode: PaymentGateMode;
  brandControls?: Record<string, BrandAvailabilityConfig>;
  brandControlsUpdatedAtMs?: number;
}

export interface CartLineItem {
  cartKey: string;
  product: ProductItem;
  selectedTexture?: string;
  selectedTextureDetail?: string;
  qty: number;
  lineTotal: number;
  lineWeight: number;
}

export interface CartSummary {
  items: CartLineItem[];
  totalQty: number;
  totalWeightGram: number;
  totalWeightKg: number;
  subtotalVnd: number;
  estimatedWeightFeeVnd: number;
}

export interface PaymentGateResult {
  unlocked: boolean;
  status: 'idle' | 'underpaid' | 'overpaid' | 'missing_proof' | 'verified';
  paidAmount: number;
  shortfallVnd: number;
  overpaidVnd: number;
  message: string;
}

export interface SubmittedOrder {
  orderCode: string;
  submittedAt: string;
  customer: CustomerInfo;
  summary: CartSummary;
  paidAmount: number;
  transactionRef: string;
  paymentMode: PaymentGateMode;
  sheetSynced: boolean;
  syncNote: string;
  billUrl?: string;
}

export type AdminVaultCategory = 'order_bill' | 'admin_note' | 'supplier_doc';

export type AdminVaultStatus = 'pending' | 'verified' | 'ordered' | 'delivered';

export interface AdminVaultItem {
  itemId: string;
  category: AdminVaultCategory;
  title: string;
  customerName: string;
  customerContact: string;
  orderCode: string;
  amountVnd: number;
  txRef: string;
  itemsSummary: string;
  note: string;
  status: AdminVaultStatus;
  imageUrl: string;
  billDriveUrl: string;
  hasServerImage?: boolean;
  createdAtMs: number;
  updatedAtMs: number;
  createdBy?: string;
  updatedBy?: string;
}

