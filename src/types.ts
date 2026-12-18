export interface ProductVariant {
  id: number;
  productId: number;
  sku: string;
  size: string;
  color: string;
  costPrice: number;
  retailPrice: number;
  wholesalePrice: number;
  minWholesaleQty: number;
  stockQty: number;
  damagedQty: number;
  reservedQty: number;
  quotationQty?: number;
  availableQty: number;
  shopQty: number;
  shopAvailableQty: number;
  lowStockAlert: number;
}

export interface ShopSizeAllocation {
  size: string;
  qty: number;
}

export interface ShopDisplaySize {
  variantId: number;
  size: string;
  color: string;
  sku: string;
  retailPrice: number;
  wholesalePrice: number;
  minWholesaleQty: number;
  qty: number;
  shopAvailableQty: number;
}

export interface Product {
  id: number;
  title: string;
  slug: string;
  description: string;
  gender: 'MEN' | 'WOMEN' | 'KIDS' | string;
  category: string;
  brand: string;
  supplierId?: number | null;
  supplierName?: string;
  imageUrl: string;
  isFeatured: boolean;
  isActive: boolean;
  variants: ProductVariant[];
  shopSizes?: ShopSizeAllocation[];
  shopDisplaySizes?: ShopDisplaySize[];
  totalAvailable: number;
  totalShopAvailable: number;
  minRetailPrice: number;
  minWholesalePrice: number;
}

export interface DbUser {
  id: number;
  uid: string;
  email: string;
  name: string;
  phone: string;
  role: 'CUSTOMER' | 'WHOLESALER' | 'ADMIN' | 'STORE_MANAGER' | 'SALESMAN' | string;
  wholesalerStatus: 'NONE' | 'PENDING' | 'APPROVED' | 'REJECTED' | string;
  companyName: string;
  tradeLicense: string;
  address: string;
  discountPercent: number;
  hasPassword?: boolean;
  createdAt?: string;
}

export interface OrderItem {
  id: number;
  orderId: number;
  variantId: number;
  productTitle: string;
  sku: string;
  size: string;
  color: string;
  quantity: number;
  unitPrice: number;
  unitCost?: number;
  lineTotal: number;
}

export interface MemoSnapshot {
  memoNumber: string;
  orderNumber: string;
  orderType: string;
  issuedAt: string;
  seller: {
    brand: string;
    proprietorName?: string;
    tagline: string;
    address: string;
    phone: string;
    email: string;
    logoUrl?: string;
    website?: string;
    footerNote?: string;
  };
  buyer: {
    name: string;
    phone: string;
    address: string;
  };
  paymentMethod: string;
  createdByAdmin: boolean;
  items: Array<{
    productTitle: string;
    sku: string;
    size: string;
    color: string;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
  }>;
  subtotal: number;
  discountAmount: number;
  lessAmount?: number;
  shippingFee: number;
  totalAmount: number;
  paidAmount?: number;
  dueAmount?: number;
  previousDue?: number;
  cashPaidNow?: number;
  totalPayableWithPrevious?: number;
  totalDueWithPrevious?: number;
  note?: string;
  returnSummary?: {
    status: string;
    totalReturnedQty: number;
    returnedAmount: number;
    refundedAmount: number;
    netTotalAmount: number;
    updatedAt: string;
  };
}

export interface InvoiceMemo {
  id: number;
  memoNumber: string;
  orderId: number;
  snapshotJson: MemoSnapshot;
  generatedAt: string;
}

export interface OrderReturn {
  id: number;
  orderId: number;
  orderItemId: number;
  variantId: number;
  productTitle: string;
  sku: string;
  size: string;
  quantity: number;
  condition: 'RESELLABLE' | 'DAMAGED' | string;
  unitPrice: number;
  unitCost: number;
  returnCourierFee: number;
  refundAmount: number;
  note: string;
  createdByUid: string;
  createdAt: string;
}

export interface Order {
  id: number;
  orderNumber: string;
  orderType: 'RETAIL' | 'WHOLESALE' | string;
  userId: number;
  createdByAdminUid: string | null;
  customerName: string;
  customerPhone: string;
  shippingAddress: string;
  paymentMethod: string;
  paymentStatus: 'UNPAID' | 'PARTIAL_PAID' | 'PAID' | 'PARTIAL_REFUND' | 'REFUNDED' | string;
  status:
    | 'PENDING'
    | 'CONFIRMED'
    | 'SHIPPED'
    | 'COMPLETED'
    | 'PARTIAL_RETURN'
    | 'RETURNED'
    | 'CANCELLED'
    | string;
  subtotal: number;
  discountAmount: number;
  lessAmount: number;
  shippingFee: number;
  courierCharge: number;
  totalAmount: number;
  paidAmount: number;
  dueAmount: number;
  refundedAmount: number;
  returnCourierFee: number;
  note: string;
  completedAt: string | null;
  createdAt: string;
  items: OrderItem[];
  returns?: OrderReturn[];
  memo: InvoiceMemo | null;
}

export interface CartItem {
  cartKey?: string;
  variantId: number;
  productId: number;
  productTitle: string;
  imageUrl: string;
  sku: string;
  size: string;
  color: string;
  unitPrice: number;
  quantity: number;
  maxAvailable: number;
}

export interface InventoryRow extends ProductVariant {
  productTitle: string;
  gender: string;
  category: string;
  imageUrl: string;
  supplierId?: number | null;
  supplierName?: string;
  productCreatedAt?: string;
  soldQty?: number;
  isLowStock: boolean;
}

export interface StockMovement {
  id: number;
  variantId: number;
  type: string;
  quantity: number;
  reference: string;
  note: string;
  createdByUid: string;
  createdAt: string;
}

export interface ShopExpense {
  id: number;
  category: string;
  amount: number;
  note: string;
  createdByUid: string;
  createdAt: string;
}

export interface LedgerEntry {
  id: number;
  invoiceNo: string;
  type: 'CREDIT' | 'DEBIT' | string;
  description: string;
  debit: number;
  credit: number;
  runningBalance: number;
  createdByUid: string;
  createdAt: string;
}

export interface AdminOverviewStats {
  totalModels: number;
  totalStockPairs: number;
  totalSales: number;
  todaySales: number;
  weekSales: number;
  monthSales: number;
  totalExpenses: number;
  todayExpenses: number;
  weekExpenses: number;
  monthExpenses: number;
  totalCostOfGoods?: number;
  grossProfit?: number;
  netProfit: number;
  marginRate: number;
  lowStockCount: number;
  totalInvoices: number;
  totalPairsSold: number;
  totalCashCollection: number;
  totalDamagedPairs?: number;
  totalReturnedPairs?: number;
  totalRefundedAmount?: number;
  totalReturnCourierLoss?: number;
}

export interface StaffMember {
  id: number;
  name: string;
  phone: string;
  email: string;
  designation: string;
  salary: number;
  nidNumber: string;
  address: string;
  status: 'ACTIVE' | 'INACTIVE' | string;
  createdByUid: string;
  createdAt: string;
}

export interface Supplier {
  id: number;
  name: string;
  phone: string;
  companyName: string;
  address: string;
  note: string;
  createdByUid: string;
  createdAt: string;
}

export interface SupplierPurchaseRecord {
  id: number;
  supplierId: number;
  productId: number | null;
  variantId: number | null;
  memoNo: string;
  productTitle: string;
  sku: string;
  size: string;
  quantity: number;
  returnedQty: number;
  netQty: number;
  unitCost: number;
  totalCost: number;
  netCost: number;
  availableStock: number;
  paidAmount: number;
  note: string;
  purchasedAt: string;
  source: 'PURCHASE' | 'STOCK_MOVEMENT' | 'INVENTORY';
}

export interface SupplierPurchaseBatch {
  batchKey: string;
  memoNo: string;
  dateKey: string;
  purchasedAt: string;
  totalQty: number;
  returnedQty: number;
  netQty: number;
  totalCost: number;
  returnedAmount: number;
  netCost: number;
  paidAmount: number;
  items: SupplierPurchaseRecord[];
  memo: InvoiceMemo;
}

export interface SupplierPurchaseReturnRecord {
  id: number;
  supplierId: number;
  purchaseId: number;
  variantId: number | null;
  memoNo: string;
  productTitle: string;
  sku: string;
  size: string;
  quantity: number;
  unitCost: number;
  returnAmount: number;
  note: string;
  createdByUid: string;
  createdAt: string;
}

export interface SupplierPaymentRecord {
  id: number;
  supplierId: number;
  memoNo?: string;
  amount: number;
  paymentMethod: string;
  note: string;
  createdByUid: string;
  paidAt: string;
}

export interface SupplierSummaryRow extends Supplier {
  totalStock: number;
  totalPrice: number;
  returnedStock: number;
  returnedAmount: number;
  paidAmount: number;
  dueAmount: number;
  productCount: number;
  lastPurchasedAt: string | null;
  purchases: SupplierPurchaseRecord[];
  purchaseBatches: SupplierPurchaseBatch[];
  purchaseReturns: SupplierPurchaseReturnRecord[];
  payments: SupplierPaymentRecord[];
}

export type InvoiceTemplateId =
  | 'classic-executive'
  | 'modern-banner'
  | 'minimal-boutique'
  | 'pos-thermal'
  | 'wholesale-ledger'
  | 'heritage-stamp';

export interface InvoiceStudioConfig {
  templateId: InvoiceTemplateId;
  accentColor: string;
  invoiceHeading: string;
  paperSize: 'A4' | 'A5' | 'THERMAL_80';
  showLogo: boolean;
  showProprietor: boolean;
  showTagline: boolean;
  showPaymentSummary: boolean;
  showSignature: boolean;
  signatureLabel: string;
  showFooterNote: boolean;
}

export type BusinessCardTemplateId =
  | 'nexus-circuit'
  | 'midnight-gold'
  | 'crimson-atelier'
  | 'minimal-slate';

export interface BusinessCardStudioConfig {
  templateId: BusinessCardTemplateId;
  frontBgColor: string;
  accentColor: string;
  secondaryAccentColor: string;
  useShopLogoOnFront: boolean;
  showSubBrand: boolean;
  showWebsite: boolean;
  showEmail: boolean;
  showAddress: boolean;
}

export type SidebarMenuItemId =
  | 'dashboard'
  | 'event-calendar'
  | 'add-product'
  | 'inventory'
  | 'shop-page'
  | 'single-sale'
  | 'wholesale'
  | 'sale-quotation'
  | 'supplier'
  | 'reports'
  | 'staff'
  | 'expenses'
  | 'invoices'
  | 'customize-studio'
  | 'ledger'
  | 'profile'
  | 'settings';

export interface PageVisibilityConfig {
  addProduct: boolean;
  wholesalePortal: boolean;
  wholesaleOrder: boolean;
  sidebarOrder?: SidebarMenuItemId[];
}

export interface ShopSettings {
  id?: number;
  shopName: string;
  proprietorName: string;
  tagline: string;
  phone: string;
  email: string;
  address: string;
  logoUrl: string;
  website: string;
  memoFooterNote: string;
  invoiceConfig?: InvoiceStudioConfig;
  businessCardConfig?: BusinessCardStudioConfig;
  pageVisibility?: PageVisibilityConfig;
  updatedAt?: string;
}

export interface SaleQuotationItem {
  id: number;
  quotationId: number;
  productId: number;
  productTitle: string;
  sku: string;
  color: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

export interface SaleQuotation {
  id: number;
  quotationNumber: string;
  saleType: 'WHOLESALE' | 'RETAIL' | string;
  wholesalerUserId: number | null;
  customerName: string;
  customerPhone: string;
  shippingAddress: string;
  status: 'ACTIVE' | 'CONVERTED' | 'CANCELLED' | string;
  subtotal: number;
  discountPercent: number;
  discountAmount: number;
  lessAmount: number;
  totalAmount: number;
  note: string;
  convertedOrderId: number | null;
  convertedOrderNumber: string;
  convertedAt: string | null;
  createdByUid: string;
  createdAt: string;
  updatedAt: string;
  items: SaleQuotationItem[];
}

export type AdminEventCategory =
  | 'PLAN'
  | 'MEETING'
  | 'SUPPLIER'
  | 'DELIVERY'
  | 'PROMO'
  | 'REMINDER';

export type AdminEventPriority = 'NORMAL' | 'IMPORTANT' | 'URGENT';

export interface AdminEvent {
  id: number;
  title: string;
  note: string;
  eventDate: string; // YYYY-MM-DD
  eventTime: string; // HH:mm or ''
  category: AdminEventCategory | string;
  priority: AdminEventPriority | string;
  status: 'PENDING' | 'COMPLETED' | string;
  createdByUid: string;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
}
