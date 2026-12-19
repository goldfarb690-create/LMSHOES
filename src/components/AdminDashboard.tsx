import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BadgeCheck,
  BarChart3,
  Bell,
  BookOpen,
  Boxes,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  ClipboardList,
  Clock,
  CreditCard,
  Download,
  FileSpreadsheet,
  FileText,
  Globe,
  GripVertical,
  Home,
  Languages,
  LogOut,
  Mail,
  MapPin,
  Menu,
  Minus,
  Moon,
  PackagePlus,
  Palette,
  Pencil,
  Phone,
  Plus,
  PlusCircle,
  RefreshCw,
  RotateCcw,
  Search,
  Settings,
  Shield,
  ShoppingBag,
  Sparkles,
  Store,
  Sun,
  Tag,
  Trash2,
  TrendingDown,
  TrendingUp,
  Truck,
  Upload,
  User,
  UserPlus,
  Users,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../context/PreferencesContext';
import {
  DEFAULT_SIDEBAR_MENU_ORDER,
  normalizeSidebarMenuOrder,
  useShopSettings,
} from '../context/ShopSettingsContext';
import { apiFetch, formatBDT } from '../lib/api';
import { downloadMemoPdf } from '../lib/memoPdf';
import { PasswordSecurityCard } from './PasswordSecurityCard';
import { RichTextEditor } from './RichTextEditor';
import type {
  AdminEvent,
  AdminOverviewStats,
  DbUser,
  InventoryRow,
  InvoiceMemo,
  LedgerEntry,
  Order,
  Product,
  SaleQuotation,
  ShopExpense,
  ShopSettings,
  SidebarMenuItemId,
  StaffMember,
  Supplier,
  SupplierPurchaseBatch,
  SupplierSummaryRow,
} from '../types';
import { BusinessCardStudioView } from './BusinessCardStudioView';
import { EventCalendarView } from './EventCalendarView';
import { InvoiceStudioView } from './InvoiceStudioView';
import { MemoModal } from './MemoModal';
import {
  MakeQuotationSection,
  QuotationDetailModal,
  QuotationListSection,
} from './SaleQuotationView';
import { ShopSizeSplitModal } from './ShopSizeSplitModal';
import { SupplierBulkPurchaseView } from './SupplierBulkPurchaseView';

interface AdminDashboardProps {
  products: Product[];
  onRefreshCatalog: () => void;
  onExitAdmin: () => void;
  initialSection?: string;
  onSectionChange?: (section: string) => void;
}

type AdminSection =
  | 'dashboard'
  | 'event-calendar'
  | 'add-product'
  | 'inventory'
  | 'shop-page'
  | 'single-sale'
  | 'single-sale-list'
  | 'wholesale-sale'
  | 'wholesale-sale-list'
  | 'wholesale-order'
  | 'wholesale-table'
  | 'make-quotation'
  | 'quotation-list'
  | 'supplier-purchase'
  | 'add-supplier'
  | 'supplier-table'
  | 'product-table'
  | 'orders-manage'
  | 'sale-entries'
  | 'total-expenses'
  | 'staff'
  | 'expenses'
  | 'invoices'
  | 'invoice-studio'
  | 'business-card-studio'
  | 'ledger'
  | 'profile'
  | 'settings';

const VALID_ADMIN_SECTIONS: AdminSection[] = [
  'dashboard',
  'event-calendar',
  'add-product',
  'inventory',
  'shop-page',
  'single-sale',
  'single-sale-list',
  'wholesale-sale',
  'wholesale-sale-list',
  'wholesale-order',
  'wholesale-table',
  'make-quotation',
  'quotation-list',
  'supplier-purchase',
  'add-supplier',
  'supplier-table',
  'product-table',
  'orders-manage',
  'sale-entries',
  'total-expenses',
  'staff',
  'expenses',
  'invoices',
  'invoice-studio',
  'business-card-studio',
  'ledger',
  'profile',
  'settings',
];

function resolveAdminSection(value?: string): AdminSection {
  if (value === 'wholesale-applications') {
    return 'wholesale-order';
  }
  if (value && (VALID_ADMIN_SECTIONS as string[]).includes(value)) {
    return value as AdminSection;
  }
  return 'dashboard';
}

const STUDIO_IMAGE_PRESETS = [
  {
    label: 'Black Leather Oxford',
    url: '/src/assets/images/shoe_oxford_black_1795959576222.jpg',
  },
  {
    label: 'Tan Penny Loafer',
    url: '/src/assets/images/shoe_loafer_tan_1795959576608.jpg',
  },
  {
    label: 'White Athletic Runner',
    url: '/src/assets/images/shoe_runner_white_1795959576238.jpg',
  },
  {
    label: 'Women Block-Heel Sandal',
    url: '/src/assets/images/shoe_women_heel_sandal_1795959577937.jpg',
  },
  {
    label: 'Kids School Sneaker',
    url: '/src/assets/images/shoe_kids_school_sneaker_1795959577713.jpg',
  },
];

const EXPENSE_CATEGORIES = [
  { value: 'স্টাফ খরচ / নাস্তা', en: 'Staff / Refreshments' },
  { value: 'যাতায়াত / পরিবহন', en: 'Transport & Travel' },
  { value: 'বিদ্যুৎ / ইন্টারনেট', en: 'Electricity & Internet' },
  { value: 'দোকান ভাড়া', en: 'Shop Rent' },
  { value: 'প্যাকেজিং ও কার্টন', en: 'Packaging & Cartons' },
  { value: 'কুরিয়ার রিটার্ন চার্জ (Courier Return Loss)', en: 'Courier Return Loss' },
  { value: 'ড্যামেজ প্রোডাক্ট লস (Damage Loss)', en: 'Damaged Return Loss' },
  { value: 'অন্যান্য', en: 'Others' },
];

type AssignableDashboardRole = 'ADMIN' | 'STORE_MANAGER' | 'SALESMAN';

const STAFF_DESIGNATIONS: Array<{
  value: string;
  en: string;
  systemRole: AssignableDashboardRole;
}> = [
  { value: 'অ্যাডমিন', en: 'Admin', systemRole: 'ADMIN' },
  { value: 'স্টোর ম্যানেজার', en: 'Store Manager', systemRole: 'STORE_MANAGER' },
  { value: 'সেলসম্যান', en: 'Salesman', systemRole: 'SALESMAN' },
];

const SALESMAN_ALLOWED_SECTIONS = new Set<AdminSection>([
  'inventory',
  'single-sale',
  'single-sale-list',
  'wholesale-sale',
  'wholesale-sale-list',
  'make-quotation',
  'quotation-list',
  'sale-entries',
  'invoices',
  'profile',
]);

const STORE_MANAGER_BLOCKED_SECTIONS = new Set<AdminSection>([
  'staff',
  'settings',
  'invoice-studio',
  'business-card-studio',
]);

function isUnsizedValue(sz?: string | null): boolean {
  const clean = (sz || '').trim().toUpperCase();
  return clean === '' || clean === '—' || clean === 'CARTON' || clean === 'ASSORTED';
}

function formatSizeLabel(sz?: string | null): string {
  return isUnsizedValue(sz) ? '—' : sz!.trim();
}

function ExpandableSearch({
  value,
  onChange,
  placeholder,
  expandedWidthClass = 'w-full sm:w-72 lg:w-80',
}: {
  value: string;
  onChange: (val: string) => void;
  placeholder: string;
  expandedWidthClass?: string;
}) {
  const [open, setOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const isExpanded = open || value.length > 0;

  return (
    <div
      className={`absolute right-0 top-1/2 -translate-y-1/2 z-20 flex items-center h-9 sm:h-[38px] overflow-hidden border transition-all duration-500 ease-out ${
        isExpanded
          ? `${expandedWidthClass} rounded-xl bg-white border-[#4F46E5]/50 ring-2 ring-[#4F46E5]/15 shadow-xs`
          : 'w-9 rounded-full bg-zinc-50 hover:bg-[#EEF0FF] border-zinc-200 hover:border-[#4F46E5]/30'
      }`}
    >
      <button
        type="button"
        onClick={() => {
          if (!isExpanded) {
            setOpen(true);
            setTimeout(() => inputRef.current?.focus(), 60);
          } else {
            inputRef.current?.focus();
          }
        }}
        title="Search"
        aria-label="Search"
        className={`w-9 h-full flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
          isExpanded ? 'text-[#4F46E5]' : 'text-zinc-600 hover:text-[#4F46E5]'
        }`}
      >
        <Search className="w-4 h-4" />
      </button>

      <input
        ref={inputRef}
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        tabIndex={isExpanded ? 0 : -1}
        className={`flex-1 min-w-0 h-full bg-transparent text-xs text-zinc-900 placeholder:text-zinc-400 outline-none transition-opacity duration-300 ${
          isExpanded ? 'opacity-100 pr-1' : 'opacity-0 pointer-events-none w-0 p-0'
        }`}
      />

      <button
        type="button"
        onClick={() => {
          onChange('');
          setOpen(false);
        }}
        tabIndex={isExpanded ? 0 : -1}
        title="Close"
        aria-label="Close"
        className={`h-7 rounded-lg text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 flex items-center justify-center shrink-0 cursor-pointer transition-all duration-300 ${
          isExpanded
            ? 'w-7 mr-1.5 opacity-100'
            : 'w-0 mr-0 opacity-0 pointer-events-none overflow-hidden'
        }`}
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

function formatDatePart(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function formatTimePart(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

function sortByNewestFirst<T extends { createdAt: string; id: number }>(list: T[]): T[] {
  return [...list].sort((a, b) => {
    const diff = new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    return diff !== 0 ? diff : b.id - a.id;
  });
}

function buildSmoothAreaPaths(
  points: Array<{ x: number; y: number }>,
  baselineY: number
): { linePath: string; areaPath: string } {
  if (points.length === 0) return { linePath: '', areaPath: '' };
  if (points.length === 1) {
    const p = points[0];
    return {
      linePath: `M ${p.x} ${p.y}`,
      areaPath: `M ${p.x} ${baselineY} L ${p.x} ${p.y} L ${p.x} ${baselineY} Z`,
    };
  }
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const cx = (p0.x + p1.x) / 2;
    d += ` C ${cx.toFixed(1)} ${p0.y.toFixed(1)}, ${cx.toFixed(1)} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  }
  const first = points[0];
  const last = points[points.length - 1];
  const areaPath = `${d} L ${last.x.toFixed(1)} ${baselineY.toFixed(1)} L ${first.x.toFixed(1)} ${baselineY.toFixed(1)} Z`;
  return { linePath: d, areaPath };
}

function CircleRing({
  percent,
  color,
  amount,
  label,
}: {
  percent: number;
  color: string;
  amount: number;
  label: string;
}) {
  const clamped = Math.max(0, Math.min(100, percent));
  const r = 36;
  const c = 2 * Math.PI * r;
  const offset = c - (clamped / 100) * c;

  return (
    <div className="flex flex-col items-center gap-1.5 sm:gap-2">
      <div className="relative w-20 h-20 sm:w-24 sm:h-24 flex items-center justify-center">
        <svg className="w-20 h-20 sm:w-24 sm:h-24 -rotate-90" viewBox="0 0 88 88">
          <circle
            cx="44"
            cy="44"
            r={r}
            fill="none"
            stroke="currentColor"
            className="text-zinc-200 dark:text-zinc-700"
            strokeWidth="7"
          />
          <circle
            cx="44"
            cy="44"
            r={r}
            fill="none"
            stroke={color}
            strokeWidth="7"
            strokeDasharray={c}
            strokeDashoffset={offset}
            strokeLinecap="round"
          />
        </svg>
        <span className="absolute font-mono text-xs sm:text-sm font-bold text-zinc-800 tabular-nums">
          {clamped}%
        </span>
      </div>
      <div className="text-center">
        <p className="font-mono text-[11px] sm:text-xs font-bold tabular-nums" style={{ color }}>
          {formatBDT(amount)}
        </p>
        <p className="text-[11px] sm:text-xs text-zinc-500 mt-0.5">{label}</p>
      </div>
    </div>
  );
}

export function AdminDashboard({
  products,
  onRefreshCatalog,
  onExitAdmin,
  initialSection,
  onSectionChange,
}: AdminDashboardProps) {
  const { firebaseUser, profile, logout, refreshProfile } = useAuth();
  const { theme, setTheme, lang, setLang, tr } = usePreferences();
  const { shopSettings, setShopSettings } = useShopSettings();

  const userRole = profile?.role;
  const isAdmin = userRole === 'ADMIN';
  const isStoreManager = userRole === 'STORE_MANAGER';
  const isSalesman = userRole === 'SALESMAN';
  const canManageAllOps = isAdmin || isStoreManager;
  const canDelete = isAdmin;
  const canSeeCostPrice = isAdmin || isStoreManager;
  const defaultLandingSection: AdminSection = isSalesman ? 'single-sale' : 'dashboard';

  const canAccessSection = useCallback(
    (sec: AdminSection): boolean => {
      if (isAdmin) return true;
      if (isStoreManager) return !STORE_MANAGER_BLOCKED_SECTIONS.has(sec);
      if (isSalesman) return SALESMAN_ALLOWED_SECTIONS.has(sec);
      return false;
    },
    [isAdmin, isStoreManager, isSalesman]
  );

  const [section, setSection] = useState<AdminSection>(() => {
    const resolved = resolveAdminSection(initialSection);
    if (profile?.role === 'SALESMAN' && !SALESMAN_ALLOWED_SECTIONS.has(resolved)) {
      return 'single-sale';
    }
    if (profile?.role === 'STORE_MANAGER' && STORE_MANAGER_BLOCKED_SECTIONS.has(resolved)) {
      return 'dashboard';
    }
    return resolved;
  });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [openMenuGroup, setOpenMenuGroup] = useState<
    | 'single-sale'
    | 'customers'
    | 'sale-quotation'
    | 'supplier'
    | 'reports'
    | 'customize-studio'
    | null
  >(() => {
    const resolved = resolveAdminSection(initialSection);
    if (resolved === 'single-sale' || resolved === 'single-sale-list') return 'single-sale';
    if (
      resolved === 'wholesale-sale' ||
      resolved === 'wholesale-sale-list' ||
      resolved === 'wholesale-order' ||
      resolved === 'wholesale-table'
    ) {
      return 'customers';
    }
    if (resolved === 'make-quotation' || resolved === 'quotation-list') {
      return 'sale-quotation';
    }
    if (
      resolved === 'supplier-purchase' ||
      resolved === 'add-supplier' ||
      resolved === 'supplier-table' ||
      resolved === 'product-table'
    ) {
      return 'supplier';
    }
    if (
      resolved === 'orders-manage' ||
      resolved === 'sale-entries' ||
      resolved === 'total-expenses'
    ) {
      return 'reports';
    }
    if (resolved === 'business-card-studio' || resolved === 'invoice-studio') {
      return 'customize-studio';
    }
    return null;
  });

  const [overview, setOverview] = useState<AdminOverviewStats | null>(null);
  const [inventory, setInventory] = useState<InventoryRow[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [quotations, setQuotations] = useState<SaleQuotation[]>([]);
  const [editingQuotation, setEditingQuotation] = useState<SaleQuotation | null>(null);
  const [quotationModalState, setQuotationModalState] = useState<{
    quotation: SaleQuotation;
    focusSale: boolean;
  } | null>(null);
  const [usersList, setUsersList] = useState<DbUser[]>([]);
  const [expenses, setExpenses] = useState<ShopExpense[]>([]);
  const [staffList, setStaffList] = useState<StaffMember[]>([]);
  const [adminEvents, setAdminEvents] = useState<AdminEvent[]>([]);
  const [suppliersList, setSuppliersList] = useState<Supplier[]>([]);
  const [supplierSummaries, setSupplierSummaries] = useState<SupplierSummaryRow[]>([]);
  const [ledgerData, setLedgerData] = useState<{
    entries: LedgerEntry[];
    totalDebit: number;
    totalCredit: number;
    currentBalance: number;
  }>({ entries: [], totalDebit: 0, totalCredit: 0, currentBalance: 0 });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [activeMemo, setActiveMemo] = useState<InvoiceMemo | null>(null);
  const [selectedBusinessCardStaffId, setSelectedBusinessCardStaffId] = useState<
    number | null
  >(null);

  // Searches
  const [stockSearch, setStockSearch] = useState('');
  const [dashStockFilter, setDashStockFilter] = useState<'ALL' | 'LOW' | 'OK'>('ALL');
  const [hoveredChartIdx, setHoveredChartIdx] = useState<number | null>(null);
  const [invoiceSearch, setInvoiceSearch] = useState('');
  const [ledgerSearch, setLedgerSearch] = useState('');
  const [ledgerSearchOpen, setLedgerSearchOpen] = useState(false);
  const ledgerSearchInputRef = useRef<HTMLInputElement | null>(null);
  const [ledgerTypeFilter, setLedgerTypeFilter] = useState<'ALL' | 'CREDIT' | 'DEBIT'>('ALL');
  const [ledgerDateFilter, setLedgerDateFilter] = useState('');
  const [showLedgerDateInput, setShowLedgerDateInput] = useState(false);
  const [staffSearch, setStaffSearch] = useState('');
  const [singleSaleSearch, setSingleSaleSearch] = useState('');
  const [wholesaleSaleSearch, setWholesaleSaleSearch] = useState('');
  const [wholesaleOrderSearch, setWholesaleOrderSearch] = useState('');
  const [wholesaleOrderStatusFilter, setWholesaleOrderStatusFilter] = useState<
    'ALL' | 'PENDING' | 'CONFIRMED' | 'SHIPPED' | 'COMPLETED' | 'PARTIAL_RETURN' | 'CANCELLED'
  >('ALL');
  const [supplierSearch, setSupplierSearch] = useState('');
  const [supplierFilter, setSupplierFilter] = useState('ALL');
  const [supplierTableSearch, setSupplierTableSearch] = useState('');
  const [selectedSupplierId, setSelectedSupplierId] = useState<number | null>(null);
  const [wholesaleTableSearch, setWholesaleTableSearch] = useState('');
  const [wholesaleTableFilter, setWholesaleTableFilter] = useState<'ALL' | 'DUE'>('ALL');
  const [selectedWholesalerKey, setSelectedWholesalerKey] = useState<string | null>(null);
  const [wholesalerDetailSearch, setWholesalerDetailSearch] = useState('');
  const [wsAppSearch, setWsAppSearch] = useState('');
  const [wsAppStatusFilter, setWsAppStatusFilter] = useState<'PENDING' | 'REJECTED' | 'ALL'>(
    'PENDING'
  );
  const [wsApplicationsListOpen, setWsApplicationsListOpen] = useState(false);
  const [selectedApplicantModal, setSelectedApplicantModal] = useState<DbUser | null>(null);
  const [processingAppId, setProcessingAppId] = useState<number | null>(null);
  const [wsBulkDueOpen, setWsBulkDueOpen] = useState(false);
  const [wsBulkDueAmount, setWsBulkDueAmount] = useState('');
  const [wsBulkDueMethod, setWsBulkDueMethod] = useState('Cash');
  const [wsBulkDueNote, setWsBulkDueNote] = useState('');
  const [wsBulkDueSubmitting, setWsBulkDueSubmitting] = useState(false);
  const [wsReturnPickerOpen, setWsReturnPickerOpen] = useState(false);
  const [editWsOrder, setEditWsOrder] = useState<Order | null>(null);
  const [editWsCustomerName, setEditWsCustomerName] = useState('');
  const [editWsCustomerPhone, setEditWsCustomerPhone] = useState('');
  const [editWsAddress, setEditWsAddress] = useState('');
  const [editWsPaymentMethod, setEditWsPaymentMethod] = useState('BANK_TRANSFER');
  const [editWsDiscount, setEditWsDiscount] = useState('0');
  const [editWsLess, setEditWsLess] = useState('0');
  const [editWsPaid, setEditWsPaid] = useState('0');
  const [editWsNote, setEditWsNote] = useState('');
  const [editWsItems, setEditWsItems] = useState<
    Array<{
      productId?: number;
      variantId?: number;
      productTitle: string;
      sku: string;
      color: string;
      quantity: number;
      unitPrice: number;
    }>
  >([]);
  const [editWsProductSearch, setEditWsProductSearch] = useState('');
  const [editWsSaving, setEditWsSaving] = useState(false);
  const [ordersManageSearch, setOrdersManageSearch] = useState('');
  const [saleEntriesSearch, setSaleEntriesSearch] = useState('');
  const [saleEntriesTypeFilter, setSaleEntriesTypeFilter] = useState<'ALL' | 'RETAIL' | 'WHOLESALE'>('ALL');
  const [expensesSearch, setExpensesSearch] = useState('');
  const [addSupplierSearch, setAddSupplierSearch] = useState('');
  const [supplierDetailSearch, setSupplierDetailSearch] = useState('');

  // Adjust stock & delete confirmation modals
  const [adjustRow, setAdjustRow] = useState<InventoryRow | null>(null);
  const [adjustDelta, setAdjustDelta] = useState(20);
  const [adjustNote, setAdjustNote] = useState('Warehouse restock');
  const [deleteInventoryTarget, setDeleteInventoryTarget] = useState<InventoryRow | null>(
    null
  );
  const [deletingInventory, setDeletingInventory] = useState(false);

  // Total expenses report filters
  const [totalExpenseSearch, setTotalExpenseSearch] = useState('');
  const [totalExpenseCategory, setTotalExpenseCategory] = useState('ALL');
  const [totalExpensePeriod, setTotalExpensePeriod] = useState<
    'ALL' | 'TODAY' | 'WEEK' | 'MONTH'
  >('ALL');

  // Website Shop Page stock allocation state
  const [shopSearch, setShopSearch] = useState('');
  const [shopFilterTab, setShopFilterTab] = useState<'ALL' | 'LIVE' | 'HIDDEN'>('ALL');
  const [shopDrafts, setShopDrafts] = useState<Record<number, number>>({});
  const [shopJsonDrafts, setShopJsonDrafts] = useState<
    Record<number, Record<string, number>>
  >({});
  const [shopSaving, setShopSaving] = useState(false);
  const [shopSplitProduct, setShopSplitProduct] = useState<Product | null>(null);

  // Add Product form
  const [npTitle, setNpTitle] = useState('');
  const [npDesc, setNpDesc] = useState('');
  const [npGender, setNpGender] = useState('MEN');
  const [npCategory, setNpCategory] = useState('');
  const [npColor, setNpColor] = useState('');
  const [npImage, setNpImage] = useState(STUDIO_IMAGE_PRESETS[0].url);
  const [npCostPrice, setNpCostPrice] = useState(0);
  const [npRetail, setNpRetail] = useState(0);
  const [npWholesale, setNpWholesale] = useState(0);
  const [npSupplierName, setNpSupplierName] = useState('');
  const [npSupplierId, setNpSupplierId] = useState<number | null>(null);
  const [npSupplierPaidAmount, setNpSupplierPaidAmount] = useState('');
  const [npSupplierDropdownOpen, setNpSupplierDropdownOpen] = useState(false);
  const [npSizeRows, setNpSizeRows] = useState<
    Array<{ size: string; stockQty: string }>
  >(() => Array.from({ length: 5 }, () => ({ size: '', stockQty: '' })));
  const [npSizeError, setNpSizeError] = useState<string | null>(null);

  // Single Sale POS
  const [posCustomerName, setPosCustomerName] = useState('');
  const [posCustomerPhone, setPosCustomerPhone] = useState('');
  const [posSearch, setPosSearch] = useState('');
  const [posDiscountPct, setPosDiscountPct] = useState(0);
  const [posLessEnabled, setPosLessEnabled] = useState(false);
  const [posLessAmount, setPosLessAmount] = useState(0);
  const [posPaidAmount, setPosPaidAmount] = useState('');
  const [posPayment, setPosPayment] = useState('COD');
  const [posCart, setPosCart] = useState<
    Array<{
      cartKey: string;
      product: Product;
      selectedSize: string;
      quantity: number;
    }>
  >([]);

  // Wholesale Sale POS
  const [wsPosWholesalerId, setWsPosWholesalerId] = useState<number | ''>('');
  const [wsPosCustomerName, setWsPosCustomerName] = useState('');
  const [wsPosCustomerPhone, setWsPosCustomerPhone] = useState('');
  const [wsPosAddress, setWsPosAddress] = useState('');
  const [wsPosSearch, setWsPosSearch] = useState('');
  const [wsPosDiscountPct, setWsPosDiscountPct] = useState(0);
  const [wsPosLessEnabled, setWsPosLessEnabled] = useState(false);
  const [wsPosLessAmount, setWsPosLessAmount] = useState(0);
  const [wsPosPaidAmount, setWsPosPaidAmount] = useState('');
  const [wsPosPayment, setWsPosPayment] = useState('COD');
  const [wsPosNote, setWsPosNote] = useState('');
  const [wsPosSubmitting, setWsPosSubmitting] = useState(false);
  const [wsPosCart, setWsPosCart] = useState<
    Array<{ product: Product; quantity: number }>
  >([]);
  const [wsProductPickerOpen, setWsProductPickerOpen] = useState(false);
  const [wsPickerSearch, setWsPickerSearch] = useState('');
  const [wsPickerDraftQtys, setWsPickerDraftQtys] = useState<Record<number, number>>(
    {}
  );

  // Add Partner Modal
  const [showAddPartner, setShowAddPartner] = useState(false);
  const [partnerName, setPartnerName] = useState('');
  const [partnerCompany, setPartnerCompany] = useState('');
  const [partnerPhone, setPartnerPhone] = useState('');
  const [partnerAddress, setPartnerAddress] = useState('');
  const [partnerDiscount, setPartnerDiscount] = useState(0);

  // Due Collection Modal
  const [dueOrder, setDueOrder] = useState<Order | null>(null);
  const [duePayAmount, setDuePayAmount] = useState(0);
  const [duePayMethod, setDuePayMethod] = useState('Cash');

  // Product Return Modal
  const [returnOrder, setReturnOrder] = useState<Order | null>(null);
  const [returnDrafts, setReturnDrafts] = useState<
    Record<number, { quantity: number; condition: 'RESELLABLE' | 'DAMAGED' }>
  >({});
  const [returnCourierFee, setReturnCourierFee] = useState('');
  const [returnRefundAmount, setReturnRefundAmount] = useState('');
  const [returnNote, setReturnNote] = useState('');
  const [returnSubmitting, setReturnSubmitting] = useState(false);

  // Shop Expense Form
  const [expCategory, setExpCategory] = useState(EXPENSE_CATEGORIES[0].value);
  const [expAmount, setExpAmount] = useState('');
  const [expNote, setExpNote] = useState('');

  // Manual Ledger Entry Modal
  const [showLedgerModal, setShowLedgerModal] = useState(false);
  const [ledgerType, setLedgerType] = useState<'CREDIT' | 'DEBIT'>('CREDIT');
  const [ledgerAmount, setLedgerAmount] = useState('');
  const [ledgerDesc, setLedgerDesc] = useState('');
  const [ledgerInv, setLedgerInv] = useState('');

  // Admin Profile form & inline edit states
  const [profName, setProfName] = useState(profile?.name || '');
  const [profPhone, setProfPhone] = useState(profile?.phone || '');
  const [profAddress, setProfAddress] = useState(profile?.address || '');
  const [editingPersonalInfo, setEditingPersonalInfo] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);

  // Staff Management form
  const [staffName, setStaffName] = useState('');
  const [staffPhone, setStaffPhone] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffDesignation, setStaffDesignation] = useState(STAFF_DESIGNATIONS[0].value);
  const [staffSalary, setStaffSalary] = useState('');
  const [staffNid, setStaffNid] = useState('');
  const [staffAddress, setStaffAddress] = useState('');
  const [staffGrantAdminOnCreate, setStaffGrantAdminOnCreate] = useState(false);
  const [staffSubmitting, setStaffSubmitting] = useState(false);
  const [confirmDeleteStaffId, setConfirmDeleteStaffId] = useState<number | null>(null);

  // Admin & Staff Access Management
  const [adminInviteEmail, setAdminInviteEmail] = useState('');
  const [adminInviteName, setAdminInviteName] = useState('');
  const [adminInviteRole, setAdminInviteRole] = useState<AssignableDashboardRole>('ADMIN');
  const [adminGranting, setAdminGranting] = useState(false);
  const [updatingAdminUserId, setUpdatingAdminUserId] = useState<number | null>(null);
  const [confirmRevokeAdminId, setConfirmRevokeAdminId] = useState<number | null>(null);

  // Supplier Management form
  const [supName, setSupName] = useState('');
  const [supPhone, setSupPhone] = useState('');
  const [supCompany, setSupCompany] = useState('');
  const [supAddress, setSupAddress] = useState('');
  const [supNote, setSupNote] = useState('');
  const [supSubmitting, setSupSubmitting] = useState(false);
  const [confirmDeleteSupplierId, setConfirmDeleteSupplierId] = useState<number | null>(
    null
  );

  // Supplier Payment modal
  const [paySupplierTarget, setPaySupplierTarget] = useState<SupplierSummaryRow | null>(
    null
  );
  const [supPayAmount, setSupPayAmount] = useState('');
  const [supPayMethod, setSupPayMethod] = useState('CASH');
  const [supPayNote, setSupPayNote] = useState('');
  const [supPaySubmitting, setSupPaySubmitting] = useState(false);

  // Supplier Purchase Return modal
  const [supplierReturnBatch, setSupplierReturnBatch] = useState<{
    supplierId: number;
    supplierName: string;
    batch: SupplierPurchaseBatch;
  } | null>(null);
  const [supplierReturnQtys, setSupplierReturnQtys] = useState<Record<number, number>>(
    {}
  );
  const [supplierReturnNote, setSupplierReturnNote] = useState('');
  const [supplierReturnSubmitting, setSupplierReturnSubmitting] = useState(false);

  // Notifications, Profile Menu & Global Search State
  const [notifModalOpen, setNotifModalOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [themeExpanded, setThemeExpanded] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const [globalSearchQuery, setGlobalSearchQuery] = useState('');
  const [globalSearchOpen, setGlobalSearchOpen] = useState(false);
  const globalSearchRef = useRef<HTMLDivElement>(null);
  const [currentTime, setCurrentTime] = useState(() => new Date());

  useEffect(() => {
    if (!globalSearchOpen) return;
    const handleOutsideSearch = (e: MouseEvent) => {
      if (
        globalSearchRef.current &&
        !globalSearchRef.current.contains(e.target as Node)
      ) {
        setGlobalSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideSearch);
    return () => document.removeEventListener('mousedown', handleOutsideSearch);
  }, [globalSearchOpen]);

  useEffect(() => {
    if (!profileMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        profileMenuRef.current &&
        !profileMenuRef.current.contains(e.target as Node)
      ) {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [profileMenuOpen]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const formattedCurrentTime = useMemo(
    () =>
      currentTime.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true,
      }),
    [currentTime]
  );

  const [notifTab, setNotifTab] = useState<'all' | 'orders' | 'stock'>('all');
  const [readNotifIds, setReadNotifIds] = useState<Set<string>>(() => {
    if (typeof window === 'undefined') return new Set();
    try {
      const saved = window.localStorage.getItem('lmshoes_read_notifs');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return new Set(parsed.map(String));
      }
    } catch {
      // ignore storage failure
    }
    return new Set();
  });

  // Shop Settings Form State
  const [cfgShopName, setCfgShopName] = useState(shopSettings.shopName);
  const [cfgProprietorName, setCfgProprietorName] = useState(shopSettings.proprietorName);
  const [cfgTagline, setCfgTagline] = useState(shopSettings.tagline);
  const [cfgPhone, setCfgPhone] = useState(shopSettings.phone);
  const [cfgEmail, setCfgEmail] = useState(shopSettings.email);
  const [cfgAddress, setCfgAddress] = useState(shopSettings.address);
  const [cfgLogoUrl, setCfgLogoUrl] = useState(shopSettings.logoUrl);
  const [cfgWebsite, setCfgWebsite] = useState(shopSettings.website);
  const [cfgMemoFooterNote, setCfgMemoFooterNote] = useState(shopSettings.memoFooterNote);
  const [cfgSaving, setCfgSaving] = useState(false);
  const [savingPageVisibility, setSavingPageVisibility] = useState(false);
  const [savingSidebarOrder, setSavingSidebarOrder] = useState(false);
  const [draggedMenuId, setDraggedMenuId] = useState<SidebarMenuItemId | null>(null);
  const [dragOverMenuId, setDragOverMenuId] = useState<SidebarMenuItemId | null>(null);
  const isAddProductPageVisible = shopSettings.pageVisibility?.addProduct !== false;
  const isWholesalePortalPageVisible =
    shopSettings.pageVisibility?.wholesalePortal !== false;
  const isWholesaleOrderPageVisible =
    shopSettings.pageVisibility?.wholesaleOrder !== false;
  const orderedSidebarMenuIds = useMemo(
    () => normalizeSidebarMenuOrder(shopSettings.pageVisibility?.sidebarOrder),
    [shopSettings.pageVisibility?.sidebarOrder]
  );
  const [draftSidebarOrder, setDraftSidebarOrder] = useState<SidebarMenuItemId[]>(() =>
    normalizeSidebarMenuOrder(shopSettings.pageVisibility?.sidebarOrder)
  );
  const [settingsCollapsed, setSettingsCollapsed] = useState<{
    shopLogo: boolean;
    shopInfo: boolean;
    pages: boolean;
    sidebarOrder: boolean;
    livePreview: boolean;
  }>(() => {
    try {
      const raw = localStorage.getItem('lmshoes_settings_collapsed');
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          shopLogo: Boolean(parsed?.shopLogo),
          shopInfo: Boolean(parsed?.shopInfo),
          pages: Boolean(parsed?.pages),
          sidebarOrder: Boolean(parsed?.sidebarOrder),
          livePreview: Boolean(parsed?.livePreview),
        };
      }
    } catch {
      // ignore localStorage errors
    }
    return {
      shopLogo: false,
      shopInfo: false,
      pages: false,
      sidebarOrder: false,
      livePreview: false,
    };
  });

  const toggleSettingsSection = (
    key: 'shopLogo' | 'shopInfo' | 'pages' | 'sidebarOrder' | 'livePreview'
  ) => {
    setSettingsCollapsed((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      try {
        localStorage.setItem('lmshoes_settings_collapsed', JSON.stringify(next));
      } catch {
        // ignore localStorage errors
      }
      return next;
    });
  };

  useEffect(() => {
    setCfgShopName(shopSettings.shopName || '');
    setCfgProprietorName(shopSettings.proprietorName || '');
    setCfgTagline(shopSettings.tagline || '');
    setCfgPhone(shopSettings.phone || '');
    setCfgEmail(shopSettings.email || '');
    setCfgAddress(shopSettings.address || '');
    setCfgLogoUrl(shopSettings.logoUrl || '');
    setCfgWebsite(shopSettings.website || '');
    setCfgMemoFooterNote(shopSettings.memoFooterNote || '');
    setDraftSidebarOrder(
      normalizeSidebarMenuOrder(shopSettings.pageVisibility?.sidebarOrder)
    );
  }, [shopSettings]);

  useEffect(() => {
    const blockedByVisibility =
      (!isAddProductPageVisible && section === 'add-product') ||
      (!isWholesaleOrderPageVisible && section === 'wholesale-order');
    if (blockedByVisibility || (userRole && !canAccessSection(section))) {
      setSection(defaultLandingSection);
      setOpenMenuGroup(null);
      onSectionChange?.(defaultLandingSection);
    }
  }, [
    isAddProductPageVisible,
    isWholesaleOrderPageVisible,
    section,
    userRole,
    canAccessSection,
    defaultLandingSection,
    onSectionChange,
  ]);

  const showToastMsg = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  useEffect(() => {
    if (initialSection) {
      const resolved = resolveAdminSection(initialSection);
      setSection(canAccessSection(resolved) ? resolved : defaultLandingSection);
    }
  }, [initialSection, canAccessSection, defaultLandingSection]);

  const loadAllAdmin = useCallback(
    async (silent = false) => {
      if (!silent) {
        setLoading(true);
        setError(null);
      }
      try {
        const emptyLedger = {
          entries: [] as LedgerEntry[],
          totalDebit: 0,
          totalCredit: 0,
          currentBalance: 0,
        };
        const [
          ovRes,
          invRes,
          ordRes,
          quotRes,
          usrRes,
          expRes,
          ledRes,
          stfRes,
          supRes,
          supSumRes,
          evRes,
        ] = await Promise.all([
          canManageAllOps
            ? apiFetch<AdminOverviewStats>('/api/admin/overview')
            : Promise.resolve(null),
          apiFetch<{ rows: InventoryRow[] }>('/api/admin/inventory'),
          apiFetch<Order[]>('/api/admin/orders'),
          apiFetch<SaleQuotation[]>('/api/admin/quotations'),
          apiFetch<DbUser[]>('/api/admin/users'),
          canManageAllOps
            ? apiFetch<ShopExpense[]>('/api/admin/expenses')
            : Promise.resolve([] as ShopExpense[]),
          canManageAllOps
            ? apiFetch<{
                entries: LedgerEntry[];
                totalDebit: number;
                totalCredit: number;
                currentBalance: number;
              }>('/api/admin/ledger')
            : Promise.resolve(emptyLedger),
          isAdmin
            ? apiFetch<StaffMember[]>('/api/admin/staff')
            : Promise.resolve([] as StaffMember[]),
          canManageAllOps
            ? apiFetch<Supplier[]>('/api/admin/suppliers')
            : Promise.resolve([] as Supplier[]),
          canManageAllOps
            ? apiFetch<SupplierSummaryRow[]>('/api/admin/suppliers/summary')
            : Promise.resolve([] as SupplierSummaryRow[]),
          canManageAllOps
            ? apiFetch<AdminEvent[]>('/api/admin/events')
            : Promise.resolve([] as AdminEvent[]),
        ]);
        setOverview(ovRes);
        setInventory(invRes.rows);
        setOrders(ordRes);
        setQuotations(quotRes);
        setUsersList(usrRes);
        setExpenses(expRes);
        setLedgerData(ledRes);
        setStaffList(stfRes);
        setSuppliersList(supRes);
        setSupplierSummaries(supSumRes);
        setAdminEvents(evRes);
      } catch (err: any) {
        if (!silent) {
          setError(
            err?.message ||
              tr('ডাটা লোড করতে সমস্যা হয়েছে', 'Failed to load dashboard data')
          );
        }
      } finally {
        if (!silent) {
          setLoading(false);
        }
      }
    },
    [tr, isAdmin, canManageAllOps]
  );

  useEffect(() => {
    loadAllAdmin();
    const timer = window.setInterval(() => {
      loadAllAdmin(true);
    }, 20000);
    return () => window.clearInterval(timer);
  }, [loadAllAdmin]);

  useEffect(() => {
    if (profile) {
      setProfName(profile.name);
      setProfPhone(profile.phone);
      setProfAddress(profile.address);
    }
  }, [profile]);

  const approvedWholesalers = useMemo(
    () =>
      usersList.filter(
        (u) => u.role === 'WHOLESALER' && u.wholesalerStatus === 'APPROVED'
      ),
    [usersList]
  );

  const filteredInventory = useMemo(() => {
    const q = stockSearch.trim().toLowerCase();
    if (!q) return inventory;
    return inventory.filter(
      (r) =>
        r.productTitle.toLowerCase().includes(q) ||
        r.sku.toLowerCase().includes(q) ||
        r.size.toLowerCase().includes(q) ||
        r.color.toLowerCase().includes(q)
    );
  }, [inventory, stockSearch]);

  const shopPageStats = useMemo(() => {
    let liveModels = 0;
    let allocatedPairs = 0;
    let warehousePairs = 0;
    for (const p of products) {
      if (p.totalShopAvailable > 0) liveModels += 1;
      allocatedPairs += p.totalShopAvailable;
      warehousePairs += p.totalAvailable;
    }
    return {
      totalModels: products.length,
      liveModels,
      allocatedPairs,
      warehousePairs,
    };
  }, [products]);

  const filteredShopProducts = useMemo(() => {
    const q = shopSearch.trim().toLowerCase();
    return products.filter((p) => {
      if (shopFilterTab === 'LIVE' && p.totalShopAvailable <= 0) return false;
      if (shopFilterTab === 'HIDDEN' && p.totalShopAvailable > 0) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.gender.toLowerCase().includes(q) ||
        (p.shopSizes || []).some((s) => s.size.toLowerCase().includes(q)) ||
        p.variants.some(
          (v) => v.sku.toLowerCase().includes(q) || v.size.toLowerCase().includes(q)
        )
      );
    });
  }, [products, shopSearch, shopFilterTab]);

  const dirtyShopUpdates = useMemo(() => {
    const updates: Array<{ variantId: number; shopQty: number }> = [];
    for (const p of products) {
      for (const v of p.variants) {
        if (shopDrafts[v.id] !== undefined && shopDrafts[v.id] !== v.shopQty) {
          updates.push({ variantId: v.id, shopQty: shopDrafts[v.id] });
        }
      }
    }
    return updates;
  }, [products, shopDrafts]);

  const posSearchResults = useMemo(() => {
    const q = posSearch.trim().toLowerCase();
    if (!q) return [];
    return products
      .filter(
        (p) =>
          p.totalAvailable > 0 &&
          (p.title.toLowerCase().includes(q) ||
            p.category.toLowerCase().includes(q) ||
            p.variants.some((v) => v.sku.toLowerCase().includes(q)))
      )
      .slice(0, 8);
  }, [products, posSearch]);

  const posSummary = useMemo(() => {
    const totalItems = posCart.length;
    const totalPairs = posCart.reduce((s, c) => s + c.quantity, 0);
    const subtotal = posCart.reduce(
      (s, c) => s + c.quantity * c.product.minRetailPrice,
      0
    );
    const discountAmount = Math.round((subtotal * posDiscountPct) / 100);
    const afterDiscount = Math.max(0, subtotal - discountAmount);
    const lessAmount = posLessEnabled
      ? Math.max(0, Math.min(afterDiscount, Math.round(posLessAmount || 0)))
      : 0;
    const total = Math.max(0, afterDiscount - lessAmount);
    const parsedPaid =
      posPaidAmount.trim() !== ''
        ? Math.max(0, Math.min(total, Math.round(Number(posPaidAmount) || 0)))
        : 0;
    const dueAmount = Math.max(0, total - parsedPaid);
    return {
      totalItems,
      totalPairs,
      subtotal,
      discountAmount,
      lessAmount,
      total,
      paidAmount: parsedPaid,
      dueAmount,
    };
  }, [posCart, posDiscountPct, posLessEnabled, posLessAmount, posPaidAmount]);

  const wsPosSearchResults = useMemo(() => {
    const q = wsPosSearch.trim().toLowerCase();
    if (!q) return [];
    return products
      .filter(
        (p) =>
          p.totalAvailable > 0 &&
          (p.title.toLowerCase().includes(q) ||
            p.category.toLowerCase().includes(q) ||
            p.variants.some((v) => v.sku.toLowerCase().includes(q)))
      )
      .slice(0, 8);
  }, [products, wsPosSearch]);

  const wsPosMatchedDue = useMemo(() => {
    if (wsPosWholesalerId) {
      const targetUser = usersList.find((u) => u.id === Number(wsPosWholesalerId));
      if (targetUser && targetUser.role === 'WHOLESALER') {
        return orders
          .filter(
            (o) =>
              o.orderType === 'WHOLESALE' &&
              o.status !== 'PENDING' &&
              o.status !== 'CANCELLED' &&
              o.userId === targetUser.id
          )
          .reduce((sum, o) => sum + Math.max(0, o.dueAmount || 0), 0);
      }
      return 0;
    }

    const normName = wsPosCustomerName.trim().toLowerCase();
    const normPhone = wsPosCustomerPhone.trim().toLowerCase();
    const isAnonymousWalkIn =
      (!normName || normName === 'walk-in wholesale buyer') &&
      (!normPhone || normPhone === 'n/a');
    if (isAnonymousWalkIn) return 0;

    const wholesalerIds = new Set(
      usersList.filter((u) => u.role === 'WHOLESALER').map((u) => u.id)
    );
    const exactWalkInMatch = orders
      .filter((o) => {
        if (
          o.orderType !== 'WHOLESALE' ||
          o.status === 'PENDING' ||
          o.status === 'CANCELLED'
        ) {
          return false;
        }
        if (wholesalerIds.has(o.userId)) return false;
        const oName = (o.customerName || 'Walk-in Wholesale Buyer').trim().toLowerCase();
        const oPhone = (o.customerPhone || 'N/A').trim().toLowerCase();
        return (
          oName === (normName || 'walk-in wholesale buyer') &&
          oPhone === (normPhone || 'n/a')
        );
      })
      .reduce((sum, o) => sum + Math.max(0, o.dueAmount || 0), 0);
    if (exactWalkInMatch > 0) return exactWalkInMatch;

    if (normName) {
      const regMatch = usersList.find(
        (u) =>
          u.role === 'WHOLESALER' &&
          ((u.companyName || '').trim().toLowerCase() === normName ||
            (u.name || '').trim().toLowerCase() === normName)
      );
      if (regMatch) {
        return orders
          .filter(
            (o) =>
              o.orderType === 'WHOLESALE' &&
              o.status !== 'PENDING' &&
              o.status !== 'CANCELLED' &&
              o.userId === regMatch.id
          )
          .reduce((sum, o) => sum + Math.max(0, o.dueAmount || 0), 0);
      }
    }
    return 0;
  }, [wsPosWholesalerId, wsPosCustomerName, wsPosCustomerPhone, usersList, orders]);

  const wsPosSummary = useMemo(() => {
    const totalItems = wsPosCart.length;
    const totalPairs = wsPosCart.reduce((s, c) => s + c.quantity, 0);
    const subtotal = wsPosCart.reduce(
      (s, c) => s + c.quantity * c.product.minWholesalePrice,
      0
    );
    const discountAmount = Math.round((subtotal * wsPosDiscountPct) / 100);
    const afterDiscount = Math.max(0, subtotal - discountAmount);
    const lessAmount = wsPosLessEnabled
      ? Math.max(0, Math.min(afterDiscount, Math.round(wsPosLessAmount || 0)))
      : 0;
    const total = Math.max(0, afterDiscount - lessAmount);
    const previousDue = Math.max(0, wsPosMatchedDue);
    const totalPayableWithPrevious = total + previousDue;
    const parsedPaid =
      wsPosPaidAmount.trim() !== ''
        ? Math.max(
            0,
            Math.min(
              totalPayableWithPrevious,
              Math.round(Number(wsPosPaidAmount) || 0)
            )
          )
        : 0;
    const dueAmount = Math.max(0, total - Math.min(total, parsedPaid));
    const totalDueWithPrevious = Math.max(0, totalPayableWithPrevious - parsedPaid);
    return {
      totalItems,
      totalPairs,
      subtotal,
      discountAmount,
      lessAmount,
      total,
      previousDue,
      totalPayableWithPrevious,
      paidAmount: parsedPaid,
      dueAmount,
      totalDueWithPrevious,
    };
  }, [
    wsPosCart,
    wsPosDiscountPct,
    wsPosLessEnabled,
    wsPosLessAmount,
    wsPosPaidAmount,
    wsPosMatchedDue,
  ]);

  const supplierSuggestions = useMemo(() => {
    const q = npSupplierName.trim().toLowerCase();
    if (!q) return suppliersList.slice(0, 8);
    return suppliersList
      .filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.companyName.toLowerCase().includes(q) ||
          s.phone.toLowerCase().includes(q)
      )
      .slice(0, 8);
  }, [suppliersList, npSupplierName]);

  const singleSaleOrders = useMemo(() => {
    const posOnly = sortByNewestFirst(
      orders.filter(
        (o) =>
          o.orderType === 'RETAIL' &&
          (o.note === 'POS Single Sale' || Boolean(o.createdByAdminUid))
      )
    );
    const q = singleSaleSearch.trim().toLowerCase();
    if (!q) return posOnly;
    return posOnly.filter(
      (o) =>
        o.customerName.toLowerCase().includes(q) ||
        o.customerPhone.toLowerCase().includes(q) ||
        o.orderNumber.toLowerCase().includes(q) ||
        (o.memo?.memoNumber.toLowerCase().includes(q) ?? false) ||
        o.items.some((item) => item.productTitle.toLowerCase().includes(q))
    );
  }, [orders, singleSaleSearch]);

  const singleSaleStats = useMemo(() => {
    const posOnly = orders.filter(
      (o) =>
        o.orderType === 'RETAIL' &&
        (o.note === 'POS Single Sale' || Boolean(o.createdByAdminUid))
    );
    return {
      count: posOnly.length,
      totalSales: posOnly.reduce((s, o) => s + o.totalAmount, 0),
      totalSavings: posOnly.reduce(
        (s, o) => s + (o.discountAmount || 0) + (o.lessAmount || 0),
        0
      ),
    };
  }, [orders]);

  const buildFallbackOrderMemo = useCallback(
    (o: Order): InvoiceMemo => ({
      id: -o.id,
      memoNumber: o.memo?.memoNumber || o.orderNumber,
      orderId: o.id,
      generatedAt: o.createdAt,
      snapshotJson: {
        memoNumber: o.memo?.memoNumber || o.orderNumber,
        orderNumber: o.orderNumber,
        orderType: o.orderType,
        issuedAt: o.createdAt,
        seller: {
          brand: shopSettings.shopName || 'LM SHOES',
          proprietorName: shopSettings.proprietorName || '',
          tagline: shopSettings.tagline || 'Wholesale & Retail Footwear',
          address: shopSettings.address || '',
          phone: shopSettings.phone || '',
          email: shopSettings.email || '',
          logoUrl: shopSettings.logoUrl || '',
          website: shopSettings.website || '',
          footerNote: shopSettings.memoFooterNote || '',
        },
        buyer: {
          name: o.customerName,
          phone: o.customerPhone,
          address: o.shippingAddress,
        },
        paymentMethod: o.paymentMethod,
        createdByAdmin: Boolean(o.createdByAdminUid),
        items: o.items.map((it) => ({
          productTitle: it.productTitle,
          sku: it.sku,
          size: it.size,
          color: it.color,
          quantity: it.quantity,
          unitPrice: it.unitPrice,
          lineTotal: it.lineTotal,
        })),
        subtotal: o.subtotal,
        discountAmount: o.discountAmount || 0,
        lessAmount: o.lessAmount || 0,
        shippingFee: o.shippingFee || 0,
        totalAmount: o.totalAmount,
        paidAmount: o.paidAmount,
        dueAmount: o.dueAmount,
        note: o.note,
      },
    }),
    [shopSettings]
  );

  const wholesaleOnlineOrdersAll = useMemo(
    () =>
      sortByNewestFirst(
        orders.filter((o) => o.orderType === 'WHOLESALE' && !o.createdByAdminUid)
      ),
    [orders]
  );

  const wholesaleOnlineOrders = useMemo(() => {
    const q = wholesaleOrderSearch.trim().toLowerCase();
    return wholesaleOnlineOrdersAll.filter((o) => {
      if (
        wholesaleOrderStatusFilter !== 'ALL' &&
        o.status !== wholesaleOrderStatusFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        o.customerName.toLowerCase().includes(q) ||
        o.customerPhone.toLowerCase().includes(q) ||
        o.shippingAddress.toLowerCase().includes(q) ||
        o.orderNumber.toLowerCase().includes(q) ||
        (o.memo?.memoNumber.toLowerCase().includes(q) ?? false) ||
        o.items.some(
          (item) =>
            item.productTitle.toLowerCase().includes(q) ||
            item.sku.toLowerCase().includes(q)
        )
      );
    });
  }, [wholesaleOnlineOrdersAll, wholesaleOrderSearch, wholesaleOrderStatusFilter]);

  const wholesaleOnlineOrderStats = useMemo(() => {
    const activeOrders = wholesaleOnlineOrdersAll.filter(
      (o) => o.status !== 'CANCELLED'
    );
    return {
      totalCount: wholesaleOnlineOrdersAll.length,
      pendingCount: wholesaleOnlineOrdersAll.filter((o) => o.status === 'PENDING').length,
      totalAmount: activeOrders.reduce((s, o) => s + o.totalAmount, 0),
      totalPairs: activeOrders.reduce(
        (s, o) => s + o.items.reduce((p, it) => p + it.quantity, 0),
        0
      ),
      totalDue: activeOrders.reduce((s, o) => s + (o.dueAmount || 0), 0),
    };
  }, [wholesaleOnlineOrdersAll]);

  const uniqueSupplierNames = useMemo(() => {
    const set = new Set<string>();
    suppliersList.forEach((s) => {
      if (s.name.trim()) set.add(s.name.trim());
    });
    inventory.forEach((r) => {
      if (r.supplierName && r.supplierName.trim()) set.add(r.supplierName.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [suppliersList, inventory]);

  const filteredSupplierProducts = useMemo(() => {
    const q = supplierSearch.trim().toLowerCase();
    return inventory.filter((row) => {
      const supName = (row.supplierName || '').trim();
      if (supplierFilter === 'UNASSIGNED' && supName !== '') return false;
      if (
        supplierFilter !== 'ALL' &&
        supplierFilter !== 'UNASSIGNED' &&
        supName.toLowerCase() !== supplierFilter.toLowerCase()
      ) {
        return false;
      }
      if (!q) return true;
      return (
        row.productTitle.toLowerCase().includes(q) ||
        row.sku.toLowerCase().includes(q) ||
        row.category.toLowerCase().includes(q) ||
        supName.toLowerCase().includes(q)
      );
    });
  }, [inventory, supplierFilter, supplierSearch]);

  const supplierTableStats = useMemo(() => {
    const totalPairs = filteredSupplierProducts.reduce((s, r) => s + r.stockQty, 0);
    const totalCostValue = filteredSupplierProducts.reduce(
      (s, r) => s + (r.costPrice || 0) * r.stockQty,
      0
    );
    return {
      itemsCount: filteredSupplierProducts.length,
      totalPairs,
      totalCostValue,
    };
  }, [filteredSupplierProducts]);

  const filteredSupplierSummaries = useMemo(() => {
    const q = supplierTableSearch.trim().toLowerCase();
    if (!q) return supplierSummaries;
    return supplierSummaries.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.phone.toLowerCase().includes(q) ||
        s.companyName.toLowerCase().includes(q) ||
        s.address.toLowerCase().includes(q)
    );
  }, [supplierSummaries, supplierTableSearch]);

  const supplierOverviewStats = useMemo(() => {
    const totalStock = supplierSummaries.reduce((s, r) => s + r.totalStock, 0);
    const totalPrice = supplierSummaries.reduce((s, r) => s + r.totalPrice, 0);
    const totalPaid = supplierSummaries.reduce((s, r) => s + r.paidAmount, 0);
    const totalDue = supplierSummaries.reduce((s, r) => s + r.dueAmount, 0);
    return {
      supplierCount: supplierSummaries.length,
      totalStock,
      totalPrice,
      totalPaid,
      totalDue,
    };
  }, [supplierSummaries]);

  const selectedSupplierDetail = useMemo(
    () => supplierSummaries.find((s) => s.id === selectedSupplierId) || null,
    [supplierSummaries, selectedSupplierId]
  );

  const wholesalerSummaries = useMemo(() => {
    interface WholesalerSummaryItem {
      key: string;
      userId: number | null;
      name: string;
      contactName: string;
      companyName: string;
      phone: string;
      email: string;
      address: string;
      tradeLicense: string;
      discountPercent: number;
      wholesalerStatus: string;
      appliedAt: string | null;
      orderCount: number;
      totalPairs: number;
      totalAmount: number;
      paidAmount: number;
      dueAmount: number;
      lastOrderAt: string | null;
      orders: Order[];
      payments: LedgerEntry[];
    }

    const userById = new Map(usersList.map((u) => [u.id, u]));
    const map = new Map<string, WholesalerSummaryItem>();

    const isApprovedWholesaler = (u: DbUser) =>
      u.role === 'WHOLESALER' && u.wholesalerStatus === 'APPROVED';

    for (const u of usersList) {
      if (isApprovedWholesaler(u)) {
        const displayName = (u.companyName || u.name || '').trim() || `Wholesaler #${u.id}`;
        map.set(`user-${u.id}`, {
          key: `user-${u.id}`,
          userId: u.id,
          name: displayName,
          contactName: u.name || '',
          companyName: u.companyName || '',
          phone: u.phone || '',
          email: u.email || '',
          address: u.address || '',
          tradeLicense: u.tradeLicense || '',
          discountPercent: u.discountPercent || 0,
          wholesalerStatus: u.wholesalerStatus || 'NONE',
          appliedAt: u.createdAt || null,
          orderCount: 0,
          totalPairs: 0,
          totalAmount: 0,
          paidAmount: 0,
          dueAmount: 0,
          lastOrderAt: null,
          orders: [],
          payments: [],
        });
      }
    }

    const wholesaleOrders = [...orders]
      .filter(
        (o) =>
          o.orderType === 'WHOLESALE' &&
          o.status !== 'PENDING' &&
          o.status !== 'CANCELLED'
      )
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    for (const o of wholesaleOrders) {
      const linkedUser = userById.get(o.userId);
      let key: string;
      if (linkedUser && isApprovedWholesaler(linkedUser)) {
        key = `user-${linkedUser.id}`;
      } else {
        const normName = (o.customerName || 'Walk-in Wholesale Buyer').trim().toLowerCase();
        const normPhone = (o.customerPhone || 'N/A').trim().toLowerCase();
        key = `walkin-${normName}__${normPhone}`;
      }

      let entry = map.get(key);
      if (!entry) {
        entry = {
          key,
          userId: null,
          name: (o.customerName || '').trim() || 'Walk-in Wholesale Buyer',
          contactName: '',
          companyName: '',
          phone: o.customerPhone && o.customerPhone !== 'N/A' ? o.customerPhone : '',
          email: '',
          address:
            o.shippingAddress && o.shippingAddress !== 'Showroom Wholesale Counter'
              ? o.shippingAddress
              : '',
          tradeLicense: '',
          discountPercent: 0,
          wholesalerStatus: 'WALK_IN',
          appliedAt: o.createdAt || null,
          orderCount: 0,
          totalPairs: 0,
          totalAmount: 0,
          paidAmount: 0,
          dueAmount: 0,
          lastOrderAt: null,
          orders: [],
          payments: [],
        };
        map.set(key, entry);
      }

      entry.orders.push(o);
      if (!entry.lastOrderAt) {
        entry.lastOrderAt = o.createdAt;
      }
      if (o.status !== 'CANCELLED') {
        entry.orderCount += 1;
        entry.totalPairs += o.items.reduce((sum, it) => sum + it.quantity, 0);
        entry.totalAmount += o.totalAmount || 0;
        entry.paidAmount += o.paidAmount || 0;
        entry.dueAmount += o.dueAmount || 0;
      }
    }

    for (const entry of map.values()) {
      const refs = new Set<string>();
      for (const o of entry.orders) {
        if (o.orderNumber) refs.add(o.orderNumber.toLowerCase());
        if (o.memo?.memoNumber) refs.add(o.memo.memoNumber.toLowerCase());
      }
      const entryNameLower = entry.name.trim().toLowerCase();
      entry.payments = ledgerData.entries.filter((le) => {
        if (le.type !== 'CREDIT') return false;
        const inv = (le.invoiceNo || '').toLowerCase();
        const desc = (le.description || '').toLowerCase();
        for (const ref of refs) {
          if (inv === ref || desc.includes(ref)) return true;
        }
        if (inv.startsWith('due-ws-') && entryNameLower && desc.includes(entryNameLower)) {
          return true;
        }
        return false;
      });
    }

    return Array.from(map.values()).sort((a, b) => {
      const pendingA = a.wholesalerStatus === 'PENDING' ? 1 : 0;
      const pendingB = b.wholesalerStatus === 'PENDING' ? 1 : 0;
      if (pendingB !== pendingA) return pendingB - pendingA;
      const timeA = a.lastOrderAt
        ? new Date(a.lastOrderAt).getTime()
        : a.appliedAt
        ? new Date(a.appliedAt).getTime()
        : 0;
      const timeB = b.lastOrderAt
        ? new Date(b.lastOrderAt).getTime()
        : b.appliedAt
        ? new Date(b.appliedAt).getTime()
        : 0;
      if (timeB !== timeA) return timeB - timeA;
      if (b.dueAmount !== a.dueAmount) return b.dueAmount - a.dueAmount;
      return b.totalAmount - a.totalAmount;
    });
  }, [usersList, orders, ledgerData.entries]);

  const wholesaleSaleEntries = useMemo(() => {
    type WholesaleSaleListRow =
      | {
          kind: 'SALE';
          key: string;
          createdAt: string;
          refNumber: string;
          customerName: string;
          customerPhone: string;
          totalAmount: number;
          paidAmount: number;
          dueAmount: number;
          status: string;
          searchText: string;
          memo: InvoiceMemo;
        }
      | {
          kind: 'DUE_PAYMENT';
          key: string;
          createdAt: string;
          refNumber: string;
          customerName: string;
          customerPhone: string;
          paidAmount: number;
          method: string;
          description: string;
          searchText: string;
          memo: InvoiceMemo;
        };

    const wsOrdersAll = orders.filter(
      (o) =>
        o.orderType === 'WHOLESALE' &&
        o.status !== 'PENDING' &&
        o.status !== 'CANCELLED'
    );
    const wsOrderByRef = new Map<string, Order>();
    for (const o of wsOrdersAll) {
      if (o.orderNumber) wsOrderByRef.set(o.orderNumber.toLowerCase(), o);
      if (o.memo?.memoNumber) wsOrderByRef.set(o.memo.memoNumber.toLowerCase(), o);
    }

    const combined: WholesaleSaleListRow[] = [];

    for (const o of wsOrdersAll) {
      const refNum = o.memo?.memoNumber || o.orderNumber;
      const itemsText = o.items.map((it) => `${it.productTitle} ${it.sku}`).join(' ');
      combined.push({
        kind: 'SALE',
        key: `sale-${o.id}`,
        createdAt: o.createdAt,
        refNumber: refNum,
        customerName: o.customerName,
        customerPhone: o.customerPhone,
        totalAmount: o.totalAmount,
        paidAmount: o.paidAmount,
        dueAmount: o.dueAmount,
        status: o.status,
        searchText: `${o.customerName} ${o.customerPhone} ${o.orderNumber} ${refNum} ${itemsText} পণ্য ক্রয়`.toLowerCase(),
        memo: o.memo || buildFallbackOrderMemo(o),
      });
    }

    for (const le of ledgerData.entries) {
      if (le.type !== 'CREDIT' || le.credit <= 0) continue;
      const invLower = (le.invoiceNo || '').toLowerCase();
      const desc = le.description || '';
      const isBulkWsDue = invLower.startsWith('due-ws-');
      const matchedOrder = wsOrderByRef.get(invLower);
      const isSingleWsDue = Boolean(matchedOrder && desc.includes('বকেয়া আদায়:'));
      if (!isBulkWsDue && !isSingleWsDue) continue;

      let buyerName = matchedOrder?.customerName || 'Wholesale Partner';
      let methodLabel = 'Cash';
      const dueMatch = desc.match(/বকেয়া আদায়:\s*([^\(\[]+?)\s*\(([^)]+)\)/);
      if (dueMatch) {
        buyerName = dueMatch[1].trim() || buyerName;
        methodLabel = dueMatch[2].trim() || methodLabel;
      }

      const matchedPartner = wholesalerSummaries.find(
        (w) =>
          w.name.trim().toLowerCase() === buyerName.trim().toLowerCase() ||
          w.companyName.trim().toLowerCase() === buyerName.trim().toLowerCase()
      );
      const buyerPhone =
        matchedOrder?.customerPhone || matchedPartner?.phone || 'N/A';
      const buyerAddress =
        matchedOrder?.shippingAddress || matchedPartner?.address || 'Showroom Wholesale Counter';

      const receiptNo = le.invoiceNo || `DUE-WS-${le.id}`;
      const receiptMemo: InvoiceMemo = {
        id: -100000 - le.id,
        memoNumber: receiptNo,
        orderId: matchedOrder?.id || 0,
        generatedAt: le.createdAt,
        snapshotJson: {
          memoNumber: receiptNo,
          orderNumber: matchedOrder?.orderNumber || receiptNo,
          orderType: 'WHOLESALE',
          issuedAt: le.createdAt,
          seller: {
            brand: shopSettings.shopName || 'LM SHOES',
            proprietorName: shopSettings.proprietorName || '',
            tagline: shopSettings.tagline || 'Wholesale & Retail Footwear',
            address: shopSettings.address || '',
            phone: shopSettings.phone || '',
            email: shopSettings.email || '',
            logoUrl: shopSettings.logoUrl || '',
            website: shopSettings.website || '',
            footerNote: shopSettings.memoFooterNote || '',
          },
          buyer: {
            name: buyerName,
            phone: buyerPhone,
            address: buyerAddress,
          },
          paymentMethod: methodLabel,
          createdByAdmin: true,
          items: [
            {
              productTitle: 'হোলসেল বকেয়া পরিশোধ (Wholesale Due Collection)',
              sku: receiptNo,
              size: '—',
              color: methodLabel,
              quantity: 1,
              unitPrice: le.credit,
              lineTotal: le.credit,
            },
          ],
          subtotal: le.credit,
          discountAmount: 0,
          lessAmount: 0,
          shippingFee: 0,
          totalAmount: le.credit,
          paidAmount: le.credit,
          dueAmount: 0,
          note: desc,
        },
      };

      combined.push({
        kind: 'DUE_PAYMENT',
        key: `due-${le.id}`,
        createdAt: le.createdAt,
        refNumber: receiptNo,
        customerName: buyerName,
        customerPhone: buyerPhone,
        paidAmount: le.credit,
        method: methodLabel,
        description: desc,
        searchText: `${buyerName} ${buyerPhone} ${receiptNo} ${methodLabel} ${desc} বকেয়া পরিশোধ আদায়`.toLowerCase(),
        memo: receiptMemo,
      });
    }

    combined.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    const q = wholesaleSaleSearch.trim().toLowerCase();
    if (!q) return combined;
    return combined.filter((row) => row.searchText.includes(q));
  }, [
    orders,
    ledgerData.entries,
    wholesaleSaleSearch,
    wholesalerSummaries,
    shopSettings,
    buildFallbackOrderMemo,
  ]);

  const wholesaleSaleStats = useMemo(() => {
    const wsOnly = orders.filter(
      (o) =>
        o.orderType === 'WHOLESALE' &&
        o.status !== 'PENDING' &&
        o.status !== 'CANCELLED'
    );
    const duePaymentCount = wholesaleSaleEntries.filter(
      (e) => e.kind === 'DUE_PAYMENT'
    ).length;
    return {
      count: wsOnly.length,
      duePaymentCount,
      totalEntries: wholesaleSaleEntries.length,
      totalSales: wsOnly
        .filter((o) => o.status !== 'CANCELLED')
        .reduce((s, o) => s + o.totalAmount, 0),
      totalDue: wsOnly
        .filter((o) => o.status !== 'CANCELLED' && o.status !== 'RETURNED')
        .reduce((s, o) => s + (o.dueAmount || 0), 0),
    };
  }, [orders, wholesaleSaleEntries]);

  const wholesalerApplicants = useMemo(() => {
    return usersList
      .filter(
        (u) =>
          u.role !== 'ADMIN' &&
          u.role !== 'STORE_MANAGER' &&
          u.role !== 'SALESMAN' &&
          u.role !== 'STAFF' &&
          (u.wholesalerStatus === 'PENDING' || u.wholesalerStatus === 'REJECTED')
      )
      .sort((a, b) => {
        const pA = a.wholesalerStatus === 'PENDING' ? 1 : 0;
        const pB = b.wholesalerStatus === 'PENDING' ? 1 : 0;
        if (pB !== pA) return pB - pA;
        return (
          new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
        );
      });
  }, [usersList]);

  const filteredWholesalerApplicants = useMemo(() => {
    const q = wsAppSearch.trim().toLowerCase();
    return wholesalerApplicants.filter((u) => {
      if (wsAppStatusFilter !== 'ALL' && u.wholesalerStatus !== wsAppStatusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        (u.companyName || '').toLowerCase().includes(q) ||
        (u.phone || '').toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q) ||
        (u.address || '').toLowerCase().includes(q) ||
        (u.tradeLicense || '').toLowerCase().includes(q)
      );
    });
  }, [wholesalerApplicants, wsAppSearch, wsAppStatusFilter]);

  const filteredWholesalerSummaries = useMemo(() => {
    const q = wholesaleTableSearch.trim().toLowerCase();
    return wholesalerSummaries.filter((w) => {
      if (wholesaleTableFilter === 'DUE' && w.dueAmount <= 0) return false;
      if (!q) return true;
      return (
        w.name.toLowerCase().includes(q) ||
        w.contactName.toLowerCase().includes(q) ||
        w.companyName.toLowerCase().includes(q) ||
        w.phone.toLowerCase().includes(q) ||
        w.email.toLowerCase().includes(q) ||
        w.address.toLowerCase().includes(q) ||
        w.tradeLicense.toLowerCase().includes(q)
      );
    });
  }, [wholesalerSummaries, wholesaleTableSearch, wholesaleTableFilter]);

  const wholesaleOverviewStats = useMemo(() => {
    return {
      wholesalerCount: wholesalerSummaries.length,
      pendingCount: wholesalerApplicants.filter((u) => u.wholesalerStatus === 'PENDING').length,
      rejectedCount: wholesalerApplicants.filter((u) => u.wholesalerStatus === 'REJECTED').length,
      totalPairs: wholesalerSummaries.reduce((s, r) => s + r.totalPairs, 0),
      totalAmount: wholesalerSummaries.reduce((s, r) => s + r.totalAmount, 0),
      totalPaid: wholesalerSummaries.reduce((s, r) => s + r.paidAmount, 0),
      totalDue: wholesalerSummaries.reduce((s, r) => s + r.dueAmount, 0),
    };
  }, [wholesalerSummaries, wholesalerApplicants]);

  const selectedWholesalerDetail = useMemo(
    () => wholesalerSummaries.find((w) => w.key === selectedWholesalerKey) || null,
    [wholesalerSummaries, selectedWholesalerKey]
  );

  const completedInvoices = useMemo(() => {
    const completed = orders.filter((o) => o.memo !== null);
    const q = invoiceSearch.trim().toLowerCase();
    if (!q) return completed;
    return completed.filter(
      (o) =>
        o.customerName.toLowerCase().includes(q) ||
        o.customerPhone.toLowerCase().includes(q) ||
        o.orderNumber.toLowerCase().includes(q) ||
        (o.memo?.memoNumber.toLowerCase().includes(q) ?? false)
    );
  }, [orders, invoiceSearch]);

  const filteredLedger = useMemo(() => {
    const q = ledgerSearch.trim().toLowerCase();
    return ledgerData.entries.filter((e) => {
      if (ledgerTypeFilter === 'CREDIT' && !(e.credit > 0)) return false;
      if (ledgerTypeFilter === 'DEBIT' && !(e.debit > 0)) return false;
      if (ledgerDateFilter) {
        const d = new Date(e.createdAt);
        const ymd = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
          d.getDate()
        ).padStart(2, '0')}`;
        if (ymd !== ledgerDateFilter) return false;
      }
      if (!q) return true;
      return (
        e.description.toLowerCase().includes(q) ||
        e.invoiceNo.toLowerCase().includes(q) ||
        new Date(e.createdAt).toLocaleDateString('en-GB').includes(q)
      );
    });
  }, [ledgerData.entries, ledgerSearch, ledgerTypeFilter, ledgerDateFilter]);

  const ledgerSparklines = useMemo(() => {
    const buildPath = (values: number[]) => {
      const series =
        values.length >= 2
          ? values
          : values.length === 1
            ? [0, values[0] * 0.4, values[0]]
            : [12, 22, 16, 28, 20, 32];
      const maxVal = Math.max(...series, 1);
      const minVal = Math.min(...series, 0);
      const span = Math.max(maxVal - minVal, 1);
      const w = 120;
      const h = 42;
      const padY = 5;
      const pts = series.map((val, idx) => {
        const x = (idx / Math.max(series.length - 1, 1)) * w;
        const y = h - padY - ((val - minVal) / span) * (h - padY * 2);
        return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)) };
      });
      let d = `M ${pts[0].x} ${pts[0].y}`;
      for (let i = 1; i < pts.length; i++) {
        const prev = pts[i - 1];
        const curr = pts[i];
        const cx = ((prev.x + curr.x) / 2).toFixed(1);
        d += ` C ${cx} ${prev.y}, ${cx} ${curr.y}, ${curr.x} ${curr.y}`;
      }
      return d;
    };

    const ordered = [...ledgerData.entries].reverse();
    const debitVals = ordered.filter((e) => e.debit > 0).slice(-8).map((e) => e.debit);
    const creditVals = ordered.filter((e) => e.credit > 0).slice(-8).map((e) => e.credit);
    return {
      debitPath: buildPath(debitVals),
      creditPath: buildPath(creditVals),
    };
  }, [ledgerData.entries]);

  const expenseStats = useMemo(() => {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const weekStart = new Date(todayStart);
    weekStart.setDate(weekStart.getDate() - 7);
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    return {
      today: expenses
        .filter((e) => new Date(e.createdAt) >= todayStart)
        .reduce((s, e) => s + e.amount, 0),
      week: expenses
        .filter((e) => new Date(e.createdAt) >= weekStart)
        .reduce((s, e) => s + e.amount, 0),
      month: expenses
        .filter((e) => new Date(e.createdAt) >= monthStart)
        .reduce((s, e) => s + e.amount, 0),
      allTime: expenses.reduce((s, e) => s + e.amount, 0),
    };
  }, [expenses]);

  const filteredTotalExpenses = useMemo(() => {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const weekStart = new Date(todayStart);
    weekStart.setDate(weekStart.getDate() - 7);
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const q = totalExpenseSearch.trim().toLowerCase();

    return expenses.filter((e) => {
      const dt = new Date(e.createdAt);
      if (totalExpensePeriod === 'TODAY' && dt < todayStart) return false;
      if (totalExpensePeriod === 'WEEK' && dt < weekStart) return false;
      if (totalExpensePeriod === 'MONTH' && dt < monthStart) return false;
      if (totalExpenseCategory !== 'ALL' && e.category !== totalExpenseCategory) {
        return false;
      }
      if (!q) return true;
      return (
        e.category.toLowerCase().includes(q) ||
        e.note.toLowerCase().includes(q) ||
        dt.toLocaleDateString('en-GB').includes(q)
      );
    });
  }, [expenses, totalExpenseSearch, totalExpenseCategory, totalExpensePeriod]);

  const filteredTotalExpensesSum = useMemo(
    () => filteredTotalExpenses.reduce((sum, e) => sum + e.amount, 0),
    [filteredTotalExpenses]
  );

  const filteredStaff = useMemo(() => {
    const q = staffSearch.trim().toLowerCase();
    if (!q) return staffList;
    return staffList.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.phone.toLowerCase().includes(q) ||
        s.designation.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q)
    );
  }, [staffList, staffSearch]);

  useEffect(() => {
    setWholesalerDetailSearch('');
  }, [selectedWholesalerKey]);

  useEffect(() => {
    setSupplierDetailSearch('');
  }, [selectedSupplierId]);

  const filteredWholesalerDetailOrders = useMemo(() => {
    if (!selectedWholesalerDetail) return [];
    const q = wholesalerDetailSearch.trim().toLowerCase();
    if (!q) return selectedWholesalerDetail.orders;
    return selectedWholesalerDetail.orders.filter(
      (o) =>
        o.orderNumber.toLowerCase().includes(q) ||
        (o.memo?.memoNumber.toLowerCase().includes(q) ?? false) ||
        o.status.toLowerCase().includes(q) ||
        o.paymentMethod.toLowerCase().includes(q) ||
        formatDatePart(o.createdAt).toLowerCase().includes(q) ||
        o.items.some(
          (it) =>
            it.productTitle.toLowerCase().includes(q) ||
            it.sku.toLowerCase().includes(q) ||
            it.size.toLowerCase().includes(q)
        )
    );
  }, [selectedWholesalerDetail, wholesalerDetailSearch]);

  const filteredWholesalerDetailPayments = useMemo(() => {
    if (!selectedWholesalerDetail) return [];
    const q = wholesalerDetailSearch.trim().toLowerCase();
    if (!q) return selectedWholesalerDetail.payments;
    return selectedWholesalerDetail.payments.filter(
      (pay) =>
        (pay.invoiceNo || '').toLowerCase().includes(q) ||
        (pay.description || '').toLowerCase().includes(q) ||
        String(pay.credit).includes(q) ||
        formatDatePart(pay.createdAt).toLowerCase().includes(q)
    );
  }, [selectedWholesalerDetail, wholesalerDetailSearch]);

  const filteredOrdersManage = useMemo(() => {
    const sorted = sortByNewestFirst(orders);
    const q = ordersManageSearch.trim().toLowerCase();
    if (!q) return sorted;
    return sorted.filter(
      (o) =>
        o.orderNumber.toLowerCase().includes(q) ||
        (o.memo?.memoNumber.toLowerCase().includes(q) ?? false) ||
        o.customerName.toLowerCase().includes(q) ||
        o.customerPhone.toLowerCase().includes(q) ||
        o.orderType.toLowerCase().includes(q) ||
        o.status.toLowerCase().includes(q) ||
        (o.paymentStatus || '').toLowerCase().includes(q) ||
        formatDatePart(o.createdAt).toLowerCase().includes(q) ||
        o.items.some(
          (it) =>
            it.productTitle.toLowerCase().includes(q) ||
            it.sku.toLowerCase().includes(q)
        )
    );
  }, [orders, ordersManageSearch]);

  const combinedSaleEntriesAll = useMemo(
    () => sortByNewestFirst(orders.filter((o) => o.status !== 'CANCELLED')),
    [orders]
  );

  const combinedSaleEntries = useMemo(() => {
    const q = saleEntriesSearch.trim().toLowerCase();
    return combinedSaleEntriesAll.filter((o) => {
      if (saleEntriesTypeFilter !== 'ALL' && o.orderType !== saleEntriesTypeFilter) {
        return false;
      }
      if (!q) return true;
      return (
        o.customerName.toLowerCase().includes(q) ||
        o.customerPhone.toLowerCase().includes(q) ||
        o.orderNumber.toLowerCase().includes(q) ||
        (o.memo?.memoNumber.toLowerCase().includes(q) ?? false) ||
        formatDatePart(o.createdAt).toLowerCase().includes(q) ||
        o.items.some(
          (it) =>
            it.productTitle.toLowerCase().includes(q) ||
            it.sku.toLowerCase().includes(q)
        )
      );
    });
  }, [combinedSaleEntriesAll, saleEntriesSearch, saleEntriesTypeFilter]);

  const combinedSaleEntriesStats = useMemo(() => {
    const singleCount = combinedSaleEntriesAll.filter((o) => o.orderType === 'RETAIL').length;
    const wholesaleCount = combinedSaleEntriesAll.filter(
      (o) => o.orderType === 'WHOLESALE'
    ).length;
    return {
      totalCount: combinedSaleEntriesAll.length,
      singleCount,
      wholesaleCount,
      totalAmount: combinedSaleEntriesAll.reduce((s, o) => s + o.totalAmount, 0),
    };
  }, [combinedSaleEntriesAll]);

  const filteredExpensesHistory = useMemo(() => {
    const q = expensesSearch.trim().toLowerCase();
    if (!q) return expenses;
    return expenses.filter((ex) => {
      const catMeta = EXPENSE_CATEGORIES.find((c) => c.value === ex.category);
      return (
        ex.category.toLowerCase().includes(q) ||
        (catMeta?.en.toLowerCase().includes(q) ?? false) ||
        (ex.note || '').toLowerCase().includes(q) ||
        String(ex.amount).includes(q) ||
        new Date(ex.createdAt).toLocaleDateString('en-GB').toLowerCase().includes(q) ||
        formatDatePart(ex.createdAt).toLowerCase().includes(q)
      );
    });
  }, [expenses, expensesSearch]);

  const filteredAddSuppliers = useMemo(() => {
    const q = addSupplierSearch.trim().toLowerCase();
    if (!q) return suppliersList;
    return suppliersList.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        (s.companyName || '').toLowerCase().includes(q) ||
        (s.phone || '').toLowerCase().includes(q) ||
        (s.address || '').toLowerCase().includes(q)
    );
  }, [suppliersList, addSupplierSearch]);

  const filteredSupplierPurchaseBatches = useMemo(() => {
    if (!selectedSupplierDetail) return [];
    const q = supplierDetailSearch.trim().toLowerCase();
    if (!q) return selectedSupplierDetail.purchaseBatches;
    return selectedSupplierDetail.purchaseBatches.filter(
      (batch) =>
        batch.memoNo.toLowerCase().includes(q) ||
        new Date(batch.purchasedAt).toLocaleDateString('en-GB').toLowerCase().includes(q) ||
        formatDatePart(batch.purchasedAt).toLowerCase().includes(q) ||
        batch.items.some(
          (it) =>
            it.productTitle.toLowerCase().includes(q) ||
            it.sku.toLowerCase().includes(q) ||
            it.size.toLowerCase().includes(q)
        )
    );
  }, [selectedSupplierDetail, supplierDetailSearch]);

  const filteredSupplierPurchaseReturns = useMemo(() => {
    if (!selectedSupplierDetail) return [];
    const q = supplierDetailSearch.trim().toLowerCase();
    if (!q) return selectedSupplierDetail.purchaseReturns;
    return selectedSupplierDetail.purchaseReturns.filter(
      (ret) =>
        ret.productTitle.toLowerCase().includes(q) ||
        (ret.memoNo || '').toLowerCase().includes(q) ||
        ret.sku.toLowerCase().includes(q) ||
        (ret.note || '').toLowerCase().includes(q) ||
        formatDatePart(ret.createdAt).toLowerCase().includes(q)
    );
  }, [selectedSupplierDetail, supplierDetailSearch]);

  const filteredSupplierPayments = useMemo(() => {
    if (!selectedSupplierDetail) return [];
    const q = supplierDetailSearch.trim().toLowerCase();
    if (!q) return selectedSupplierDetail.payments;
    return selectedSupplierDetail.payments.filter(
      (pay) =>
        pay.paymentMethod.toLowerCase().includes(q) ||
        (pay.note || '').toLowerCase().includes(q) ||
        String(pay.amount).includes(q) ||
        formatDatePart(pay.paidAt).toLowerCase().includes(q)
    );
  }, [selectedSupplierDetail, supplierDetailSearch]);

  const staffStats = useMemo(() => {
    const activeMembers = staffList.filter((s) => s.status === 'ACTIVE');
    return {
      total: staffList.length,
      active: activeMembers.length,
      monthlySalary: activeMembers.reduce((sum, s) => sum + (s.salary || 0), 0),
    };
  }, [staffList]);

  const ringPercentages = useMemo(() => {
    const sales = overview?.totalSales || 0;
    const cogs = overview?.totalCostOfGoods || 0;
    const exp = overview?.totalExpenses || 0;
    const profit = overview?.netProfit || 0;
    const base = Math.max(sales, cogs + exp, 1);
    return {
      salesPct: sales > 0 ? 100 : 0,
      cogsPct: Math.min(100, Math.round((cogs / base) * 100)),
      expPct: Math.min(100, Math.round((exp / base) * 100)),
      profitPct: sales > 0 ? Math.round((profit / sales) * 100) : 0,
    };
  }, [overview]);

  const dashboardWeeklyChart = useMemo(() => {
    const days: Array<{
      dateKey: string;
      label: string;
      sales: number;
      cogs: number;
      expense: number;
      profit: number;
    }> = [];
    const bnWeekdays = ['রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহঃ', 'শুক্র', 'শনি'];
    const enWeekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const now = new Date();
    const toLocalDateKey = (d: Date) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

    const costByVariantId = new Map<number, number>();
    for (const p of products) {
      for (const v of p.variants || []) {
        costByVariantId.set(v.id, Number(v.costPrice) || 0);
      }
    }
    for (const row of inventory) {
      costByVariantId.set(row.id, Number(row.costPrice) || 0);
    }

    const dayIndexMap = new Map<string, number>();
    for (let offset = 6; offset >= 0; offset -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset);
      const key = toLocalDateKey(d);
      const wd = d.getDay();
      dayIndexMap.set(key, days.length);
      days.push({
        dateKey: key,
        label: lang === 'bn' ? bnWeekdays[wd] : enWeekdays[wd],
        sales: 0,
        cogs: 0,
        expense: 0,
        profit: 0,
      });
    }

    for (const o of orders) {
      if ((o.status !== 'COMPLETED' && o.status !== 'PARTIAL_RETURN') || !o.createdAt) {
        continue;
      }
      const d = new Date(o.createdAt);
      if (Number.isNaN(d.getTime())) continue;
      const idx = dayIndexMap.get(toLocalDateKey(d));
      if (idx === undefined) continue;

      const orderItemsList = o.items || [];
      const orderReturnsList = o.returns || [];
      const returnedQtyByItem = new Map<number, number>();
      for (const ret of orderReturnsList) {
        returnedQtyByItem.set(
          ret.orderItemId,
          (returnedQtyByItem.get(ret.orderItemId) || 0) + ret.quantity
        );
      }

      let netOrder = o.totalAmount || 0;
      if (o.status === 'PARTIAL_RETURN') {
        const grossItems = orderItemsList.reduce((s, it) => s + (it.lineTotal || 0), 0);
        const netRatio =
          grossItems > 0
            ? Math.max(0, grossItems - (o.discountAmount || 0) - (o.lessAmount || 0)) /
              grossItems
            : 1;
        const returnedGross = orderReturnsList.reduce(
          (s, r) => s + r.quantity * r.unitPrice,
          0
        );
        const returnedNet = Math.min(
          o.totalAmount || 0,
          Math.round(returnedGross * netRatio)
        );
        netOrder = Math.max(0, (o.totalAmount || 0) - returnedNet);
      }

      let orderCogs = 0;
      for (const item of orderItemsList) {
        const netQty = Math.max(
          0,
          item.quantity - (returnedQtyByItem.get(item.id) || 0)
        );
        const unitCost =
          item.unitCost !== undefined
            ? Number(item.unitCost) || 0
            : costByVariantId.get(item.variantId) ?? 0;
        orderCogs += netQty * unitCost;
      }

      days[idx].sales += netOrder;
      days[idx].cogs += orderCogs;
    }

    for (const ex of expenses) {
      if (!ex.createdAt) continue;
      const d = new Date(ex.createdAt);
      if (Number.isNaN(d.getTime())) continue;
      const idx = dayIndexMap.get(toLocalDateKey(d));
      if (idx !== undefined) {
        days[idx].expense += ex.amount || 0;
      }
    }

    let maxVal = 1;
    let peakIdx = 0;
    days.forEach((day, idx) => {
      day.profit = day.sales - day.cogs - day.expense;
      if (day.sales >= days[peakIdx].sales) peakIdx = idx;
      if (day.sales > maxVal) maxVal = day.sales;
      if (day.profit > maxVal) maxVal = day.profit;
    });

    return { days, maxVal, peakIdx };
  }, [orders, expenses, products, inventory, lang]);

  const topSellingProducts = useMemo(() => {
    const productImageMap = new Map<string, string>();
    for (const p of products) {
      if (p.imageUrl) {
        productImageMap.set(p.title.trim().toLowerCase(), p.imageUrl);
      }
    }
    const tally = new Map<string, { title: string; qty: number; revenue: number; imageUrl: string }>();
    for (const o of orders) {
      if (o.status === 'CANCELLED') continue;
      for (const item of o.items || []) {
        const key = (item.productTitle || '').trim().toLowerCase();
        if (!key) continue;
        const existing = tally.get(key);
        if (existing) {
          existing.qty += item.quantity || 0;
          existing.revenue += item.lineTotal || 0;
        } else {
          tally.set(key, {
            title: item.productTitle,
            qty: item.quantity || 0,
            revenue: item.lineTotal || 0,
            imageUrl: productImageMap.get(key) || '',
          });
        }
      }
    }
    const sorted = Array.from(tally.values()).sort((a, b) => b.qty - a.qty).slice(0, 3);
    const maxQty = sorted[0]?.qty || 1;
    return sorted.map((item) => ({
      ...item,
      sharePct: Math.max(8, Math.round((item.qty / maxQty) * 100)),
    }));
  }, [orders, products]);

  const dashboardStockPreview = useMemo(() => {
    if (dashStockFilter === 'LOW') return filteredInventory.filter((r) => r.isLowStock);
    if (dashStockFilter === 'OK') return filteredInventory.filter((r) => !r.isLowStock);
    return filteredInventory;
  }, [filteredInventory, dashStockFilter]);

  // Real-time Notifications (Low stock alerts + Customer/Wholesale Placed Orders)
  type AdminNotificationItem =
    | {
        id: string;
        type: 'order';
        isPending: boolean;
        order: Order;
        timestamp: number;
      }
    | {
        id: string;
        type: 'stock';
        isOut: boolean;
        row: InventoryRow;
        timestamp: number;
      };

  const recentProfileActivities = useMemo(() => {
    const items: Array<{
      id: string;
      kind: 'order' | 'payment';
      title: string;
      meta: string;
      createdAt: string;
      targetSection: AdminSection;
    }> = [];

    for (const o of orders.slice(0, 8)) {
      items.push({
        id: `ord-${o.id}`,
        kind: 'order',
        title: tr(
          `অর্ডার #${o.orderNumber} — ${o.customerName}`,
          `Order #${o.orderNumber} — ${o.customerName}`
        ),
        meta: formatBDT(o.totalAmount),
        createdAt: o.createdAt,
        targetSection: isSalesman
          ? 'sale-entries'
          : o.orderType === 'WHOLESALE'
            ? isWholesaleOrderPageVisible
              ? 'wholesale-order'
              : 'wholesale-table'
            : 'orders-manage',
      });
    }

    if (canManageAllOps) {
      for (const le of ledgerData.entries.slice(0, 8)) {
        const amount = le.credit > 0 ? le.credit : le.debit;
        items.push({
          id: `led-${le.id}`,
          kind: 'payment',
          title: le.description || tr('লেজার লেনদেন', 'Ledger transaction'),
          meta: formatBDT(amount),
          createdAt: le.createdAt,
          targetSection: 'ledger',
        });
      }
    }

    return items
      .sort(
        (a, b) =>
          new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
      )
      .slice(0, 3);
  }, [orders, ledgerData.entries, tr, isSalesman, canManageAllOps, isWholesaleOrderPageVisible]);

  const notifications = useMemo<AdminNotificationItem[]>(() => {
    const items: AdminNotificationItem[] = [];

    const lowStockRows = inventory
      .filter((r) => r.availableQty <= r.lowStockAlert || r.isLowStock)
      .sort((a, b) => a.availableQty - b.availableQty);

    for (const row of lowStockRows) {
      const isOut = row.availableQty <= 0;
      items.push({
        id: `stock-${row.id}-${isOut ? 'out' : 'low'}`,
        type: 'stock',
        isOut,
        row,
        timestamp: Date.now(),
      });
    }

    const sortedOrders = [...orders].sort((a, b) => {
      if (a.status === 'PENDING' && b.status !== 'PENDING') return -1;
      if (b.status === 'PENDING' && a.status !== 'PENDING') return 1;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

    for (const order of sortedOrders.slice(0, 20)) {
      items.push({
        id: `order-${order.id}-${order.status}`,
        type: 'order',
        isPending: order.status === 'PENDING',
        order,
        timestamp: new Date(order.createdAt).getTime(),
      });
    }

    return items;
  }, [inventory, orders]);

  const unreadStockCount = useMemo(
    () =>
      notifications.filter(
        (n) => n.type === 'stock' && !readNotifIds.has(n.id)
      ).length,
    [notifications, readNotifIds]
  );

  const unreadOrderCount = useMemo(
    () =>
      notifications.filter(
        (n) => n.type === 'order' && !readNotifIds.has(n.id)
      ).length,
    [notifications, readNotifIds]
  );

  const unreadNotifCount = unreadStockCount + unreadOrderCount;

  const persistReadNotifs = (next: Set<string>) => {
    try {
      window.localStorage.setItem(
        'lmshoes_read_notifs',
        JSON.stringify(Array.from(next).slice(-200))
      );
    } catch {
      // ignore storage error
    }
  };

  const markNotifRead = (id: string) => {
    setReadNotifIds((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev);
      next.add(id);
      persistReadNotifs(next);
      return next;
    });
  };

  const markAllNotifsRead = () => {
    const next = new Set(readNotifIds);
    notifications.forEach((n) => next.add(n.id));
    setReadNotifIds(next);
    persistReadNotifs(next);
  };

  // Handlers
  const handleAddPosItem = (product: Product) => {
    setPosSearch('');
    setPosCart((prev) => {
      const usedForProduct = prev
        .filter((c) => c.product.id === product.id)
        .reduce((sum, c) => sum + c.quantity, 0);
      if (usedForProduct >= product.totalAvailable) {
        return prev;
      }
      const existingUnsized = prev.find(
        (c) => c.product.id === product.id && c.selectedSize.trim() === ''
      );
      if (existingUnsized) {
        return prev.map((c) =>
          c.cartKey === existingUnsized.cartKey
            ? { ...c, quantity: c.quantity + 1 }
            : c
        );
      }
      return [
        ...prev,
        {
          cartKey: `${product.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          product,
          selectedSize: '',
          quantity: 1,
        },
      ];
    });
  };

  const handleCompleteSingleSale = async () => {
    if (posCart.length === 0) return;
    setError(null);
    try {
      const res = await apiFetch<{ order: Order; memo: InvoiceMemo | null }>(
        '/api/admin/orders/single-sale',
        {
          method: 'POST',
          body: JSON.stringify({
            customerName: posCustomerName,
            customerPhone: posCustomerPhone,
            discountAmount: posSummary.discountAmount,
            lessAmount: posSummary.lessAmount,
            paidAmount: posSummary.paidAmount,
            paymentMethod: posPayment,
            items: posCart.map((c) => ({
              productId: c.product.id,
              size: c.selectedSize.trim(),
              quantity: c.quantity,
            })),
          }),
        }
      );
      setPosCart([]);
      setPosCustomerName('');
      setPosCustomerPhone('');
      setPosDiscountPct(0);
      setPosLessEnabled(false);
      setPosLessAmount(0);
      setPosPaidAmount('');
      showToastMsg(
        tr(
          `বিক্রি সম্পন্ন! ইনভয়েস ${res.memo?.memoNumber || res.order.orderNumber}`,
          `Sale completed! Invoice ${res.memo?.memoNumber || res.order.orderNumber}`
        )
      );
      await loadAllAdmin();
      onRefreshCatalog();
      if (res.memo) setActiveMemo(res.memo);
    } catch (err: any) {
      setError(
        err?.message || tr('বিক্রি সম্পন্ন করা যায়নি', 'Failed to complete sale')
      );
    }
  };

  const handleSelectWsPosPartner = (value: string) => {
    if (!value) {
      setWsPosWholesalerId('');
      return;
    }
    const partnerId = Number(value);
    setWsPosWholesalerId(partnerId);
    const partner = approvedWholesalers.find((w) => w.id === partnerId);
    if (partner) {
      setWsPosCustomerName(partner.companyName || partner.name || '');
      setWsPosCustomerPhone(partner.phone || '');
      setWsPosAddress(partner.address || '');
      setWsPosDiscountPct(
        Math.max(0, Math.min(50, partner.discountPercent || 0))
      );
    }
  };

  const handleAddWsPosItem = (product: Product) => {
    setWsPosSearch('');
    setWsPosCart((prev) => {
      const existing = prev.find((c) => c.product.id === product.id);
      if (existing) {
        return prev.map((c) =>
          c.product.id === product.id
            ? { ...c, quantity: Math.min(product.totalAvailable, c.quantity + 6) }
            : c
        );
      }
      return [...prev, { product, quantity: Math.min(product.totalAvailable, 6) }];
    });
  };

  const handleOpenWsProductPicker = () => {
    setWsPickerSearch('');
    setWsPickerDraftQtys({});
    setWsProductPickerOpen(true);
  };

  const handleApplyWsProductPicker = () => {
    const entries = Object.entries(wsPickerDraftQtys)
      .map(([pid, qty]) => ({ productId: Number(pid), qty: Math.trunc(Number(qty || 0)) }))
      .filter((e) => e.qty > 0);
    if (entries.length === 0) {
      setWsProductPickerOpen(false);
      return;
    }
    const qtyById = new Map(entries.map((e) => [e.productId, e.qty]));
    setWsPosCart((prev) => {
      const next = prev.map((c) => {
        const addQty = qtyById.get(c.product.id);
        if (!addQty) return c;
        qtyById.delete(c.product.id);
        return {
          ...c,
          quantity: Math.min(c.product.totalAvailable, c.quantity + addQty),
        };
      });
      for (const [productId, addQty] of qtyById.entries()) {
        const prod = products.find((p) => p.id === productId);
        if (!prod || prod.totalAvailable <= 0) continue;
        next.push({
          product: prod,
          quantity: Math.min(prod.totalAvailable, addQty),
        });
      }
      return next;
    });
    setWsProductPickerOpen(false);
    setWsPickerDraftQtys({});
  };

  const handleCompleteWholesaleSale = async () => {
    if (wsPosCart.length === 0 || wsPosSubmitting) return;
    setError(null);
    setWsPosSubmitting(true);
    try {
      const res = await apiFetch<{ order: Order; memo: InvoiceMemo | null }>(
        '/api/admin/orders/wholesale-sale',
        {
          method: 'POST',
          body: JSON.stringify({
            wholesalerUserId: wsPosWholesalerId || undefined,
            customerName: wsPosCustomerName,
            customerPhone: wsPosCustomerPhone,
            shippingAddress: wsPosAddress,
            discountAmount: wsPosSummary.discountAmount,
            lessAmount: wsPosSummary.lessAmount,
            paidAmount: wsPosSummary.paidAmount,
            paymentMethod: wsPosPayment,
            note: wsPosNote,
            items: wsPosCart.map((c) => ({
              productId: c.product.id,
              quantity: Math.max(1, c.quantity),
            })),
          }),
        }
      );
      setWsPosCart([]);
      setWsPosWholesalerId('');
      setWsPosCustomerName('');
      setWsPosCustomerPhone('');
      setWsPosAddress('');
      setWsPosDiscountPct(0);
      setWsPosLessEnabled(false);
      setWsPosLessAmount(0);
      setWsPosPaidAmount('');
      setWsPosNote('');
      showToastMsg(
        tr(
          `হোলসেল বিক্রি সম্পন্ন! ইনভয়েস ${res.memo?.memoNumber || res.order.orderNumber}`,
          `Wholesale sale completed! Invoice ${res.memo?.memoNumber || res.order.orderNumber}`
        )
      );
      await loadAllAdmin();
      onRefreshCatalog();
      if (res.memo) setActiveMemo(res.memo);
    } catch (err: any) {
      setError(
        err?.message ||
          tr('হোলসেল বিক্রি সম্পন্ন করা যায়নি', 'Failed to complete wholesale sale')
      );
    } finally {
      setWsPosSubmitting(false);
    }
  };

  const handleSaveExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiFetch('/api/admin/expenses', {
        method: 'POST',
        body: JSON.stringify({
          category: expCategory,
          amount: Number(expAmount),
          note: expNote,
        }),
      });
      setExpAmount('');
      setExpNote('');
      showToastMsg(
        tr(
          'দোকান খরচ সংরক্ষণ করা হয়েছে ও লেজারে যুক্ত হয়েছে।',
          'Shop expense saved and added to ledger.'
        )
      );
      await loadAllAdmin();
    } catch (err: any) {
      setError(err?.message || tr('খরচ সেভ করা যায়নি', 'Failed to save expense'));
    }
  };

  const handleAddManualLedger = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiFetch('/api/admin/ledger', {
        method: 'POST',
        body: JSON.stringify({
          type: ledgerType,
          amount: Number(ledgerAmount),
          description: ledgerDesc,
          invoiceNo: ledgerInv,
        }),
      });
      setShowLedgerModal(false);
      setLedgerAmount('');
      setLedgerDesc('');
      setLedgerInv('');
      showToastMsg(tr('লেজার এন্ট্রি যোগ করা হয়েছে।', 'Ledger entry added.'));
      await loadAllAdmin();
    } catch (err: any) {
      setError(
        err?.message || tr('লেজার এন্ট্রি ব্যর্থ হয়েছে', 'Failed to add ledger entry')
      );
    }
  };

  const handleAdjustStock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustRow) return;
    setError(null);
    try {
      await apiFetch('/api/admin/inventory/adjust', {
        method: 'POST',
        body: JSON.stringify({
          variantId: adjustRow.id,
          delta: adjustDelta,
          type: adjustDelta > 0 ? 'IN' : 'ADJUSTMENT',
          note: adjustNote,
        }),
      });
      setAdjustRow(null);
      showToastMsg(tr('স্টক আপডেট সম্পন্ন হয়েছে।', 'Stock adjusted successfully.'));
      await loadAllAdmin();
      onRefreshCatalog();
    } catch (err: any) {
      setError(
        err?.message || tr('স্টক আপডেট ব্যর্থ হয়েছে', 'Failed to adjust stock')
      );
    }
  };

  const handleDeleteInventoryConfirm = async () => {
    if (!deleteInventoryTarget) return;
    setError(null);
    setDeletingInventory(true);
    try {
      await apiFetch(`/api/admin/inventory/${deleteInventoryTarget.id}`, {
        method: 'DELETE',
      });
      const removedTitle = `${deleteInventoryTarget.productTitle} (${deleteInventoryTarget.sku})`;
      setDeleteInventoryTarget(null);
      showToastMsg(
        tr(
          `${removedTitle} সফলভাবে ইনভেন্টরি থেকে ডিলিট করা হয়েছে।`,
          `${removedTitle} deleted from inventory.`
        )
      );
      await loadAllAdmin();
      onRefreshCatalog();
    } catch (err: any) {
      setError(
        err?.message ||
          tr('পণ্য ডিলিট করা যায়নি', 'Failed to delete product from inventory')
      );
    } finally {
      setDeletingInventory(false);
    }
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNpSizeError(null);
    if (npRetail <= 0 || npWholesale <= 0) {
      setError(
        tr(
          'অনুগ্রহ করে খুচরা মূল্য এবং পাইকারি মূল্য সঠিকভাবে লিখুন।',
          'Please enter valid retail and wholesale prices.'
        )
      );
      return;
    }
    try {
      const parsedSizes: Array<{ size: string; stockQty: number }> = [];
      const seenSizes = new Set<string>();

      for (let idx = 0; idx < npSizeRows.length; idx++) {
        const rawSize = npSizeRows[idx].size.trim();
        const rawQty = npSizeRows[idx].stockQty.trim();
        const qtyNum = rawQty === '' ? 0 : Math.trunc(Number(rawQty));

        if (!rawSize && (!rawQty || qtyNum === 0)) {
          continue;
        }
        if (rawSize && (!rawQty || Number.isNaN(qtyNum) || qtyNum <= 0)) {
          const msg = tr(
            `ঘর #${idx + 1}: "${rawSize}" সাইজের জন্য স্টকের পরিমাণ (১ বা তার বেশি) দিন অথবা সাইজটি মুছে ফাঁকা রাখুন।`,
            `Slot #${idx + 1}: Enter stock quantity (1 or more) for size "${rawSize}", or leave both fields blank.`
          );
          setNpSizeError(msg);
          setError(msg);
          return;
        }
        if (!rawSize && qtyNum > 0) {
          const msg = tr(
            `ঘর #${idx + 1}: পরিমাণ (${qtyNum}) লিখেছেন, তাই পাশের সাইজ ঘরটিও পূরণ করুন।`,
            `Slot #${idx + 1}: You entered quantity (${qtyNum}), please also enter the size.`
          );
          setNpSizeError(msg);
          setError(msg);
          return;
        }

        const sizeKey = rawSize.toUpperCase();
        if (seenSizes.has(sizeKey)) {
          const msg = tr(
            `একই সাইজ (${rawSize}) একাধিক ঘরে দেওয়া হয়েছে। প্রতিটি সাইজ একবার দিন।`,
            `Duplicate size "${rawSize}" entered. Please enter each size once.`
          );
          setNpSizeError(msg);
          setError(msg);
          return;
        }
        seenSizes.add(sizeKey);
        parsedSizes.push({ size: rawSize, stockQty: qtyNum });
      }

      if (parsedSizes.length === 0) {
        const msg = tr(
          '৫টি সাইজ ও পরিমাণের ঘরের মধ্যে কমপক্ষে যেকোনো ১টি ঘর পূরণ করা বাধ্যতামূলক (বাকি ঘরগুলো ঐচ্ছিক)।',
          'At least 1 of the 5 Size & Quantity fields must be filled (the remaining fields are optional).'
        );
        setNpSizeError(msg);
        setError(msg);
        return;
      }

      await apiFetch('/api/admin/products', {
        method: 'POST',
        body: JSON.stringify({
          title: npTitle,
          description: npDesc,
          gender: npGender,
          category: npCategory,
          imageUrl: npImage,
          color: npColor,
          costPrice: npCostPrice,
          retailPrice: npRetail,
          wholesalePrice: npWholesale,
          minWholesaleQty: 6,
          supplierName: npSupplierName.trim(),
          supplierId: npSupplierId,
          supplierPaidAmount:
            npSupplierPaidAmount.trim() !== '' ? Number(npSupplierPaidAmount) : 0,
          sizes: parsedSizes,
        }),
      });
      setNpTitle('');
      setNpDesc('');
      setNpCategory('');
      setNpColor('');
      setNpCostPrice(0);
      setNpRetail(0);
      setNpWholesale(0);
      setNpSizeRows(Array.from({ length: 5 }, () => ({ size: '', stockQty: '' })));
      setNpSizeError(null);
      setNpSupplierName('');
      setNpSupplierId(null);
      setNpSupplierPaidAmount('');
      showToastMsg(
        tr(
          'নতুন জুতা ও স্টক সফলভাবে যুক্ত হয়েছে।',
          'New shoe product & stock published successfully.'
        )
      );
      await loadAllAdmin();
      onRefreshCatalog();
      selectSection('inventory');
    } catch (err: any) {
      setError(err?.message || tr('পণ্য যোগ করা যায়নি', 'Failed to add product'));
    }
  };

  const handleSaveShopAllocations = async (
    updates: Array<{ variantId: number; shopQty: number }>,
    successMsg?: string
  ) => {
    if (updates.length === 0) return;
    setError(null);
    setShopSaving(true);
    try {
      await apiFetch('/api/admin/shop-allocations', {
        method: 'PUT',
        body: JSON.stringify({ updates }),
      });
      const updatedIds = new Set(updates.map((u) => u.variantId));
      setShopDrafts((prev) => {
        const next = { ...prev };
        for (const id of updatedIds) {
          delete next[id];
        }
        return next;
      });
      showToastMsg(
        successMsg ||
          tr(
            'ওয়েবসাইট শপ পেজের স্টক সফলভাবে আপডেট হয়েছে।',
            'Website shop stock allocations updated successfully.'
          )
      );
      await loadAllAdmin(true);
      onRefreshCatalog();
    } catch (err: any) {
      setError(
        err?.message ||
          tr('শপ স্টক আপডেট করা যায়নি', 'Failed to update shop allocations')
      );
    } finally {
      setShopSaving(false);
    }
  };

  const handleSaveProductShopSizes = async (
    productId: number,
    shopSizes: Array<{ size: string; qty: number }>,
    successMsg?: string
  ) => {
    setError(null);
    setShopSaving(true);
    try {
      await apiFetch('/api/admin/shop-allocations', {
        method: 'PUT',
        body: JSON.stringify({ productId, shopSizes }),
      });
      setShopJsonDrafts((prev) => {
        const next = { ...prev };
        delete next[productId];
        return next;
      });
      showToastMsg(
        successMsg ||
          tr(
            'ওয়েবসাইট শপ পেজের সাইজ ও স্টক আপডেট হয়েছে।',
            'Website shop sizes updated successfully.'
          )
      );
      await loadAllAdmin(true);
      onRefreshCatalog();
    } catch (err: any) {
      setError(
        err?.message ||
          tr('শপ সাইজ আপডেট করা যায়নি', 'Failed to update shop sizes')
      );
    } finally {
      setShopSaving(false);
    }
  };

  const handleCollectDue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dueOrder) return;
    setError(null);
    try {
      await apiFetch(`/api/admin/orders/${dueOrder.id}/collect-due`, {
        method: 'POST',
        body: JSON.stringify({
          amount: Number(duePayAmount),
          method: duePayMethod,
        }),
      });
      setDueOrder(null);
      showToastMsg(
        tr(
          'বকেয়া আদায় লেজারে সংরক্ষণ করা হয়েছে।',
          'Due collection saved to ledger.'
        )
      );
      await loadAllAdmin();
    } catch (err: any) {
      setError(
        err?.message || tr('বকেয়া আদায় ব্যর্থ হয়েছে', 'Due collection failed')
      );
    }
  };

  const handleCollectWholesalerBulkDue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedWholesalerDetail) return;
    const amt = Math.round(Number(wsBulkDueAmount || 0));
    if (!Number.isFinite(amt) || amt <= 0) {
      setError(tr('সঠিক টাকার পরিমাণ লিখুন।', 'Please enter a valid payment amount.'));
      return;
    }
    setError(null);
    setWsBulkDueSubmitting(true);
    try {
      const res = await apiFetch<{
        receiptNo: string;
        collectedAmount: number;
        remainingDue: number;
      }>('/api/admin/wholesalers/collect-due', {
        method: 'POST',
        body: JSON.stringify({
          userId: selectedWholesalerDetail.userId,
          customerName: selectedWholesalerDetail.name,
          customerPhone: selectedWholesalerDetail.phone,
          amount: amt,
          method: wsBulkDueMethod,
          note: wsBulkDueNote.trim(),
        }),
      });
      setWsBulkDueOpen(false);
      setWsBulkDueAmount('');
      setWsBulkDueNote('');
      showToastMsg(
        tr(
          `${selectedWholesalerDetail.name}-এর ${formatBDT(res.collectedAmount)} বকেয়া আদায় সম্পন্ন হয়েছে (${res.receiptNo})।`,
          `Collected ${formatBDT(res.collectedAmount)} due from ${selectedWholesalerDetail.name} (${res.receiptNo}).`
        )
      );
      await loadAllAdmin(true);
    } catch (err: any) {
      setError(
        err?.message || tr('বকেয়া আদায় ব্যর্থ হয়েছে।', 'Failed to collect wholesale due.')
      );
    } finally {
      setWsBulkDueSubmitting(false);
    }
  };

  const handleOrderStatus = async (orderId: number, status: string) => {
    setError(null);
    try {
      const res = await apiFetch<{ order: Order; memo: InvoiceMemo | null }>(
        `/api/admin/orders/${orderId}/status`,
        {
          method: 'PATCH',
          body: JSON.stringify({ status }),
        }
      );
      showToastMsg(
        tr(
          `অর্ডার স্ট্যাটাস ${status} আপডেট হয়েছে।`,
          `Order status updated to ${status}.`
        )
      );
      await loadAllAdmin();
      onRefreshCatalog();
      if (res.memo) setActiveMemo(res.memo);
    } catch (err: any) {
      setError(
        err?.message || tr('স্ট্যাটাস আপডেট ব্যর্থ', 'Failed to update status')
      );
    }
  };

  const openWsOrderEditModal = (o: Order) => {
    setEditWsOrder(o);
    setEditWsCustomerName(o.customerName || '');
    setEditWsCustomerPhone(o.customerPhone || '');
    setEditWsAddress(o.shippingAddress || '');
    setEditWsPaymentMethod(o.paymentMethod || 'BANK_TRANSFER');
    setEditWsDiscount(String(o.discountAmount || 0));
    setEditWsLess(String(o.lessAmount || 0));
    setEditWsPaid(String(o.paidAmount || 0));
    setEditWsNote(o.note || '');
    setEditWsProductSearch('');
    setEditWsItems(
      o.items.map((it) => {
        const matchedProd = products.find((p) =>
          p.variants.some((v) => v.id === it.variantId)
        );
        return {
          productId: matchedProd?.id,
          variantId: it.variantId,
          productTitle: it.productTitle,
          sku: it.sku,
          color: it.color,
          quantity: it.quantity,
          unitPrice: it.unitPrice,
        };
      })
    );
  };

  const handleSaveEditedWsOrder = async (confirmAfterSave: boolean) => {
    if (!editWsOrder) return;
    if (editWsItems.length === 0) {
      setError(tr('অর্ডারে কমপক্ষে একটি পণ্য থাকতে হবে।', 'Order must contain at least one product.'));
      return;
    }
    setError(null);
    setEditWsSaving(true);
    try {
      const res = await apiFetch<{ order: Order; memo: InvoiceMemo | null }>(
        `/api/admin/orders/${editWsOrder.id}`,
        {
          method: 'PUT',
          body: JSON.stringify({
            customerName: editWsCustomerName.trim(),
            customerPhone: editWsCustomerPhone.trim(),
            shippingAddress: editWsAddress.trim(),
            paymentMethod: editWsPaymentMethod,
            discountAmount: Math.max(0, Math.round(Number(editWsDiscount) || 0)),
            lessAmount: Math.max(0, Math.round(Number(editWsLess) || 0)),
            paidAmount: Math.max(0, Math.round(Number(editWsPaid) || 0)),
            note: editWsNote.trim(),
            items: editWsItems.map((it) => ({
              productId: it.productId,
              variantId: it.variantId,
              quantity: Math.max(1, Math.trunc(Number(it.quantity) || 1)),
              unitPrice: Math.max(0, Math.round(Number(it.unitPrice) || 0)),
            })),
            confirmAfterSave,
          }),
        }
      );
      setEditWsOrder(null);
      showToastMsg(
        confirmAfterSave
          ? tr(
              'অর্ডার আপডেট ও কনফার্ম হয়েছে — হোলসেল সেল লিস্টে যুক্ত হয়েছে।',
              'Order updated & confirmed — added to Wholesale Sale List.'
            )
          : tr(
              'অর্ডারের তথ্য ও পণ্যসমূহ আপডেট হয়েছে।',
              'Pending wholesale order updated.'
            )
      );
      await loadAllAdmin(true);
      onRefreshCatalog();
      if (res.memo) setActiveMemo(res.memo);
    } catch (err: any) {
      setError(err?.message || tr('অর্ডার আপডেট করা যায়নি।', 'Failed to update order.'));
    } finally {
      setEditWsSaving(false);
    }
  };

  const getItemReturnedQty = (order: Order, orderItemId: number) =>
    (order.returns || [])
      .filter((r) => r.orderItemId === orderItemId)
      .reduce((s, r) => s + r.quantity, 0);

  const canOrderReturn = (order: Order) => {
    if (!['CONFIRMED', 'SHIPPED', 'COMPLETED', 'PARTIAL_RETURN'].includes(order.status)) {
      return false;
    }
    return order.items.some((it) => it.quantity - getItemReturnedQty(order, it.id) > 0);
  };

  const openReturnModal = (order: Order) => {
    const drafts: Record<
      number,
      { quantity: number; condition: 'RESELLABLE' | 'DAMAGED' }
    > = {};
    for (const it of order.items) {
      drafts[it.id] = { quantity: 0, condition: 'RESELLABLE' };
    }
    setReturnOrder(order);
    setReturnDrafts(drafts);
    setReturnCourierFee('');
    setReturnRefundAmount('');
    setReturnNote('');
  };

  const handleProcessReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!returnOrder) return;
    const selectedItems = returnOrder.items
      .map((it) => {
        const draft = returnDrafts[it.id];
        return {
          orderItemId: it.id,
          quantity: Math.trunc(Number(draft?.quantity || 0)),
          condition: draft?.condition || 'RESELLABLE',
        };
      })
      .filter((it) => it.quantity > 0);

    if (selectedItems.length === 0) {
      setError(
        tr(
          'রিটার্ন করার জন্য অন্তত একটি পণ্যের পরিমাণ নির্বাচন করুন।',
          'Select at least one item quantity to return.'
        )
      );
      return;
    }

    setError(null);
    setReturnSubmitting(true);
    try {
      const res = await apiFetch<{
        order: Order;
        memo: InvoiceMemo | null;
        damagedCostLoss: number;
      }>(`/api/admin/orders/${returnOrder.id}/return`, {
        method: 'POST',
        body: JSON.stringify({
          items: selectedItems,
          returnCourierFee: returnCourierFee ? Number(returnCourierFee) : 0,
          refundAmount: returnRefundAmount ? Number(returnRefundAmount) : 0,
          note: returnNote.trim(),
        }),
      });
      const ordNo = returnOrder.orderNumber;
      setReturnOrder(null);
      showToastMsg(
        tr(
          `অর্ডার ${ordNo}-এর রিটার্ন সফলভাবে প্রসেস হয়েছে (${res.order.status})।`,
          `Return processed for ${ordNo} (${res.order.status}).`
        )
      );
      await loadAllAdmin();
      onRefreshCatalog();
    } catch (err: any) {
      setError(
        err?.message || tr('রিটার্ন প্রসেস করা যায়নি', 'Failed to process return')
      );
    } finally {
      setReturnSubmitting(false);
    }
  };

  const handleCreatePartner = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const created = await apiFetch<DbUser>('/api/admin/wholesalers', {
        method: 'POST',
        body: JSON.stringify({
          name: partnerName,
          companyName: partnerCompany,
          phone: partnerPhone,
          address: partnerAddress,
          discountPercent: partnerDiscount,
        }),
      });
      setShowAddPartner(false);
      setPartnerName('');
      setPartnerCompany('');
      setPartnerPhone('');
      setPartnerAddress('');
      await loadAllAdmin();
      setWsPosWholesalerId(created.id);
      setWsPosCustomerName(created.companyName || created.name);
      setWsPosCustomerPhone(created.phone || '');
      setWsPosAddress(created.address || '');
      showToastMsg(
        tr('নতুন হোলসেল পার্টনার যুক্ত হয়েছে।', 'New wholesale partner added.')
      );
    } catch (err: any) {
      setError(
        err?.message || tr('পার্টনার যোগ করা যায়নি', 'Failed to add partner')
      );
    }
  };

  const handleWholesalerApproval = async (
    userId: number,
    status: 'APPROVED' | 'REJECTED'
  ) => {
    setProcessingAppId(userId);
    try {
      await apiFetch(`/api/admin/wholesalers/${userId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status, discountPercent: 0 }),
      });
      await loadAllAdmin();
      setSelectedApplicantModal((prev) => (prev?.id === userId ? null : prev));
      showToastMsg(
        status === 'APPROVED'
          ? tr(
              'হোলসেলার আবেদন অনুমোদন করা হয়েছে এবং হোলসেল টেবিলে যুক্ত হয়েছে।',
              'Wholesaler application approved and added to Wholesale Table.'
            )
          : tr(
              'হোলসেলার আবেদন বাতিল করা হয়েছে।',
              'Wholesaler application has been rejected.'
            )
      );
    } catch (err: any) {
      setError(err?.message || tr('আপডেট ব্যর্থ হয়েছে', 'Update failed'));
    } finally {
      setProcessingAppId(null);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await apiFetch('/api/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          name: profName,
          phone: profPhone,
          address: profAddress,
        }),
      });
      await refreshProfile();
      setEditingPersonalInfo(false);
      showToastMsg(tr('প্রোফাইল আপডেট হয়েছে।', 'Profile updated.'));
    } catch (err: any) {
      setError(err?.message || tr('প্রোফাইল সেভ হয়নি', 'Failed to save profile'));
    } finally {
      setSavingProfile(false);
    }
  };

  const formatDashboardRoleLabel = (role: string) => {
    if (role === 'ADMIN') return tr('অ্যাডমিন (Admin)', 'Admin');
    if (role === 'STORE_MANAGER') return tr('স্টোর ম্যানেজার (Store Manager)', 'Store Manager');
    if (role === 'SALESMAN') return tr('সেলসম্যান (Salesman)', 'Salesman');
    return role;
  };

  const dashboardAccessUsers = useMemo(
    () =>
      usersList.filter(
        (u) => u.role === 'ADMIN' || u.role === 'STORE_MANAGER' || u.role === 'SALESMAN'
      ),
    [usersList]
  );

  const handleGrantAdminAccess = async (
    emailInput: string,
    nameInput?: string,
    roleInput: AssignableDashboardRole = adminInviteRole
  ) => {
    const cleanEmail = emailInput.trim().toLowerCase();
    if (!cleanEmail) {
      setError(tr('অ্যাক্সেস দিতে ইমেইল দিন।', 'Please enter an email address.'));
      return;
    }
    setError(null);
    setAdminGranting(true);
    try {
      const res = await apiFetch<{ user: DbUser; createdPending: boolean }>(
        '/api/admin/users/grant-admin',
        {
          method: 'POST',
          body: JSON.stringify({
            email: cleanEmail,
            name: nameInput?.trim() || '',
            role: roleInput,
          }),
        }
      );
      setAdminInviteEmail('');
      setAdminInviteName('');
      const roleLabel = formatDashboardRoleLabel(roleInput);
      showToastMsg(
        res.createdPending
          ? tr(
              `${cleanEmail} কে ${roleLabel} অ্যাক্সেস দেওয়া হয়েছে (প্রথমবার লগইন করলেই ড্যাশবোর্ড পাবেন)।`,
              `${roleLabel} access pre-approved for ${cleanEmail} (activates on first sign-in).`
            )
          : tr(
              `${cleanEmail} এখন ${roleLabel} অ্যাক্সেস পেয়েছেন।`,
              `${cleanEmail} now has ${roleLabel} access.`
            )
      );
      await loadAllAdmin();
    } catch (err: any) {
      setError(err?.message || tr('অ্যাক্সেস দেওয়া যায়নি', 'Failed to grant dashboard access'));
    } finally {
      setAdminGranting(false);
    }
  };

  const handleChangeDashboardUserRole = async (
    targetUser: DbUser,
    nextRole: AssignableDashboardRole
  ) => {
    setError(null);
    setUpdatingAdminUserId(targetUser.id);
    try {
      await apiFetch(`/api/admin/users/${targetUser.id}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role: nextRole }),
      });
      showToastMsg(
        tr(
          `${targetUser.email} এর রোল ${formatDashboardRoleLabel(nextRole)} করা হয়েছে।`,
          `Updated ${targetUser.email} role to ${formatDashboardRoleLabel(nextRole)}.`
        )
      );
      await loadAllAdmin();
    } catch (err: any) {
      setError(err?.message || tr('রোল পরিবর্তন করা যায়নি', 'Failed to update role'));
    } finally {
      setUpdatingAdminUserId(null);
    }
  };

  const handleRevokeAdminAccess = async (targetUser: DbUser) => {
    setError(null);
    setUpdatingAdminUserId(targetUser.id);
    try {
      await apiFetch(`/api/admin/users/${targetUser.id}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role: 'CUSTOMER' }),
      });
      setConfirmRevokeAdminId(null);
      showToastMsg(
        tr(
          `${targetUser.email} এর ড্যাশবোর্ড অ্যাক্সেস সরানো হয়েছে।`,
          `Dashboard access removed for ${targetUser.email}.`
        )
      );
      await loadAllAdmin();
    } catch (err: any) {
      setError(err?.message || tr('অ্যাক্সেস সরানো যায়নি', 'Failed to revoke dashboard access'));
    } finally {
      setUpdatingAdminUserId(null);
    }
  };

  const handleCreateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmedEmail = staffEmail.trim();
    const selectedDesignationMeta = STAFF_DESIGNATIONS.find(
      (d) => d.value === staffDesignation
    );
    const targetRole: AssignableDashboardRole =
      selectedDesignationMeta?.systemRole || 'SALESMAN';

    if (staffGrantAdminOnCreate && !trimmedEmail) {
      setError(
        tr(
          'ড্যাশবোর্ড অ্যাক্সেস দিতে হলে স্টাফের ইমেইল ঠিকানা দিতে হবে।',
          'Email is required to grant Dashboard access.'
        )
      );
      return;
    }
    setStaffSubmitting(true);
    try {
      await apiFetch<StaffMember>('/api/admin/staff', {
        method: 'POST',
        body: JSON.stringify({
          name: staffName,
          phone: staffPhone,
          email: trimmedEmail,
          designation: staffDesignation,
          salary: staffSalary ? Number(staffSalary) : 0,
          nidNumber: staffNid,
          address: staffAddress,
        }),
      });
      let grantedPending = false;
      if (staffGrantAdminOnCreate && trimmedEmail) {
        const res = await apiFetch<{ user: DbUser; createdPending: boolean }>(
          '/api/admin/users/grant-admin',
          {
            method: 'POST',
            body: JSON.stringify({
              email: trimmedEmail,
              name: staffName,
              role: targetRole,
            }),
          }
        );
        grantedPending = res.createdPending;
      }
      setStaffName('');
      setStaffPhone('');
      setStaffEmail('');
      setStaffDesignation(STAFF_DESIGNATIONS[0].value);
      setStaffSalary('');
      setStaffNid('');
      setStaffAddress('');
      setStaffGrantAdminOnCreate(false);
      const roleLabel = formatDashboardRoleLabel(targetRole);
      showToastMsg(
        staffGrantAdminOnCreate
          ? grantedPending
            ? tr(
                `নতুন স্টাফ যুক্ত হয়েছে এবং ${roleLabel} অ্যাক্সেস অনুমোদিত হয়েছে (লগইন করলেই ঢুকতে পারবেন)।`,
                `Staff added and ${roleLabel} access pre-approved.`
              )
            : tr(
                `নতুন স্টাফ যুক্ত হয়েছে এবং ${roleLabel} অ্যাক্সেস দেওয়া হয়েছে।`,
                `Staff added with ${roleLabel} access.`
              )
          : tr('নতুন স্টাফ সফলভাবে যুক্ত হয়েছে।', 'New staff member added.')
      );
      await loadAllAdmin();
    } catch (err: any) {
      setError(err?.message || tr('স্টাফ যোগ করা যায়নি', 'Failed to add staff'));
    } finally {
      setStaffSubmitting(false);
    }
  };

  const handleToggleStaffStatus = async (staff: StaffMember) => {
    setError(null);
    const nextStatus = staff.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    try {
      await apiFetch<StaffMember>(`/api/admin/staff/${staff.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      showToastMsg(
        nextStatus === 'ACTIVE'
          ? tr(`${staff.name} এখন সক্রিয় (Active)।`, `${staff.name} is now Active.`)
          : tr(
              `${staff.name} নিষ্ক্রিয় (Inactive) করা হয়েছে।`,
              `${staff.name} is now Inactive.`
            )
      );
      await loadAllAdmin();
    } catch (err: any) {
      setError(
        err?.message ||
          tr('স্টাফ স্ট্যাটাস পরিবর্তন করা যায়নি', 'Failed to update staff status')
      );
    }
  };

  const handleLogoFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError(tr('শুধুমাত্র ইমেজ ফাইল (PNG, JPG, WebP) নির্বাচন করুন।', 'Please select a valid image file.'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const img = new window.Image();
      img.onload = () => {
        const maxDim = 400;
        let width = img.width;
        let height = img.height;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          setCfgLogoUrl(canvas.toDataURL('image/png', 0.92));
        } else {
          setCfgLogoUrl(dataUrl);
        }
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSaveShopSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!cfgShopName.trim()) {
      setError(tr('দোকানের নাম অবশ্যই দিতে হবে।', 'Shop name is required.'));
      return;
    }
    setCfgSaving(true);
    try {
      const updated = await apiFetch<ShopSettings>('/api/admin/shop-settings', {
        method: 'PUT',
        body: JSON.stringify({
          shopName: cfgShopName.trim(),
          proprietorName: cfgProprietorName.trim(),
          tagline: cfgTagline.trim(),
          phone: cfgPhone.trim(),
          email: cfgEmail.trim(),
          address: cfgAddress.trim(),
          logoUrl: cfgLogoUrl.trim(),
          website: cfgWebsite.trim(),
          memoFooterNote: cfgMemoFooterNote.trim(),
        }),
      });
      setShopSettings(updated);
      showToastMsg(
        tr(
          'দোকানের তথ্য ও লোগো সফলভাবে আপডেট হয়েছে — পুরো সাইটে পরিবর্তন প্রদর্শিত হচ্ছে।',
          'Shop settings updated — changes are now live everywhere.'
        )
      );
    } catch (err: any) {
      setError(err?.message || tr('সেটিংস সেভ করা যায়নি', 'Failed to save shop settings'));
    } finally {
      setCfgSaving(false);
    }
  };

  const handleTogglePageVisibility = async (
    key: 'addProduct' | 'wholesalePortal' | 'wholesaleOrder',
    visible: boolean
  ) => {
    setError(null);
    setSavingPageVisibility(true);
    try {
      const nextVisibility = {
        addProduct: isAddProductPageVisible,
        wholesalePortal: isWholesalePortalPageVisible,
        wholesaleOrder: isWholesaleOrderPageVisible,
        sidebarOrder: orderedSidebarMenuIds,
        [key]: visible,
      };
      const updated = await apiFetch<ShopSettings>('/api/admin/page-visibility', {
        method: 'PUT',
        body: JSON.stringify({
          pageVisibility: nextVisibility,
        }),
      });
      setShopSettings(updated);
      const label =
        key === 'addProduct'
          ? 'Add Product'
          : key === 'wholesalePortal'
          ? tr('ওয়েবসাইট হোলসেল (Wholesale)', 'Website Wholesale')
          : tr('হোলসেল অর্ডার পেজ', 'Wholesale Order Page');
      showToastMsg(
        visible
          ? tr(`${label} চালু করা হয়েছে।`, `${label} enabled.`)
          : tr(`${label} হাইড/বন্ধ করা হয়েছে।`, `${label} hidden.`)
      );
    } catch (err: any) {
      setError(
        err?.message ||
          tr('পেজ সেটিংস আপডেট করা যায়নি', 'Failed to update page visibility')
      );
    } finally {
      setSavingPageVisibility(false);
    }
  };

  const persistSidebarMenuOrder = async (
    nextOrder: SidebarMenuItemId[],
    toastMsg?: string
  ) => {
    const normalized = normalizeSidebarMenuOrder(nextOrder);
    const previousOrder = draftSidebarOrder;
    setDraftSidebarOrder(normalized);
    setError(null);
    setSavingSidebarOrder(true);
    try {
      const updated = await apiFetch<ShopSettings>('/api/admin/page-visibility', {
        method: 'PUT',
        body: JSON.stringify({
          pageVisibility: {
            addProduct: isAddProductPageVisible,
            wholesalePortal: isWholesalePortalPageVisible,
            wholesaleOrder: isWholesaleOrderPageVisible,
            sidebarOrder: normalized,
          },
        }),
      });
      setShopSettings(updated);
      showToastMsg(
        toastMsg ||
          tr(
            'সাইডবার মেনুর নতুন অর্ডার সেভ হয়েছে।',
            'Sidebar menu order saved.'
          )
      );
    } catch (err: any) {
      setDraftSidebarOrder(previousOrder);
      setError(
        err?.message ||
          tr('মেনু অর্ডার সেভ করা যায়নি', 'Failed to save sidebar menu order')
      );
    } finally {
      setSavingSidebarOrder(false);
    }
  };

  const handleDropSidebarMenuItem = (targetId: SidebarMenuItemId) => {
    if (!draggedMenuId || draggedMenuId === targetId || savingSidebarOrder) {
      setDraggedMenuId(null);
      setDragOverMenuId(null);
      return;
    }
    const current = [...draftSidebarOrder];
    const fromIdx = current.indexOf(draggedMenuId);
    const toIdx = current.indexOf(targetId);
    setDraggedMenuId(null);
    setDragOverMenuId(null);
    if (fromIdx === -1 || toIdx === -1) return;
    const [moved] = current.splice(fromIdx, 1);
    current.splice(toIdx, 0, moved);
    void persistSidebarMenuOrder(current);
  };

  const handleMoveSidebarMenuStep = (index: number, delta: -1 | 1) => {
    if (savingSidebarOrder) return;
    const targetIdx = index + delta;
    if (targetIdx < 0 || targetIdx >= draftSidebarOrder.length) return;
    const current = [...draftSidebarOrder];
    const [moved] = current.splice(index, 1);
    current.splice(targetIdx, 0, moved);
    void persistSidebarMenuOrder(current);
  };

  const handleDeleteStaff = async (staffId: number) => {
    setError(null);
    try {
      await apiFetch(`/api/admin/staff/${staffId}`, {
        method: 'DELETE',
      });
      setConfirmDeleteStaffId(null);
      showToastMsg(
        tr('স্টাফ তালিকা থেকে মুছে ফেলা হয়েছে।', 'Staff member deleted.')
      );
      await loadAllAdmin();
    } catch (err: any) {
      setError(err?.message || tr('স্টাফ মুছে ফেলা যায়নি', 'Failed to delete staff'));
    }
  };

  const handleCreateSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supName.trim()) return;
    setError(null);
    setSupSubmitting(true);
    try {
      await apiFetch<Supplier>('/api/admin/suppliers', {
        method: 'POST',
        body: JSON.stringify({
          name: supName.trim(),
          phone: supPhone.trim(),
          companyName: supCompany.trim(),
          address: supAddress.trim(),
          note: supNote.trim(),
        }),
      });
      setSupName('');
      setSupPhone('');
      setSupCompany('');
      setSupAddress('');
      setSupNote('');
      showToastMsg(
        tr('নতুন সাপ্লায়ার সফলভাবে যুক্ত হয়েছে।', 'New supplier added.')
      );
      await loadAllAdmin();
    } catch (err: any) {
      setError(
        err?.message || tr('সাপ্লায়ার যোগ করা যায়নি', 'Failed to add supplier')
      );
    } finally {
      setSupSubmitting(false);
    }
  };

  const handleDeleteSupplier = async (supplierId: number) => {
    setError(null);
    try {
      await apiFetch(`/api/admin/suppliers/${supplierId}`, {
        method: 'DELETE',
      });
      setConfirmDeleteSupplierId(null);
      if (selectedSupplierId === supplierId) {
        setSelectedSupplierId(null);
      }
      showToastMsg(
        tr('সাপ্লায়ার তালিকা থেকে মুছে ফেলা হয়েছে।', 'Supplier deleted.')
      );
      await loadAllAdmin();
    } catch (err: any) {
      setError(
        err?.message || tr('সাপ্লায়ার মুছে ফেলা যায়নি', 'Failed to delete supplier')
      );
    }
  };

  const handleRecordSupplierPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!paySupplierTarget) return;
    const amt = Math.trunc(Number(supPayAmount || 0));
    if (amt <= 0) {
      setError(
        tr(
          'অনুগ্রহ করে সঠিক পরিশোধের পরিমাণ লিখুন।',
          'Please enter a valid payment amount.'
        )
      );
      return;
    }
    setError(null);
    setSupPaySubmitting(true);
    try {
      await apiFetch(`/api/admin/suppliers/${paySupplierTarget.id}/pay`, {
        method: 'POST',
        body: JSON.stringify({
          amount: amt,
          paymentMethod: supPayMethod,
          note: supPayNote.trim(),
        }),
      });
      const paidName = paySupplierTarget.name;
      setPaySupplierTarget(null);
      setSupPayAmount('');
      setSupPayNote('');
      showToastMsg(
        tr(
          `${paidName}-কে ${formatBDT(amt)} সফলভাবে পরিশোধ করা হয়েছে।`,
          `Recorded ${formatBDT(amt)} payment to ${paidName}.`
        )
      );
      await loadAllAdmin();
    } catch (err: any) {
      setError(
        err?.message ||
          tr('সাপ্লায়ার পেমেন্ট সেভ করা যায়নি', 'Failed to save supplier payment')
      );
    } finally {
      setSupPaySubmitting(false);
    }
  };

  const openSupplierReturnModal = (
    supplierId: number,
    supplierName: string,
    batch: SupplierPurchaseBatch
  ) => {
    const initial: Record<number, number> = {};
    for (const item of batch.items) {
      if (item.id > 0) initial[item.id] = 0;
    }
    setSupplierReturnBatch({ supplierId, supplierName, batch });
    setSupplierReturnQtys(initial);
    setSupplierReturnNote('');
  };

  const handleSubmitSupplierReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supplierReturnBatch) return;

    const itemsToReturn = supplierReturnBatch.batch.items
      .filter((it) => it.id > 0)
      .map((it) => ({
        purchaseId: it.id,
        quantity: Math.trunc(Number(supplierReturnQtys[it.id] || 0)),
      }))
      .filter((it) => it.quantity > 0);

    if (itemsToReturn.length === 0) {
      setError(
        tr(
          'রিটার্ন করার জন্য অন্তত একটি পণ্যের পরিমাণ দিন।',
          'Please enter a return quantity for at least one product.'
        )
      );
      return;
    }

    setError(null);
    setSupplierReturnSubmitting(true);
    try {
      const res = await apiFetch<{
        supplierId: number;
        returnedPairs: number;
        returnAmount: number;
      }>(`/api/admin/suppliers/${supplierReturnBatch.supplierId}/purchases/return`, {
        method: 'POST',
        body: JSON.stringify({
          items: itemsToReturn,
          note: supplierReturnNote.trim(),
        }),
      });
      const supDisplayName = supplierReturnBatch.supplierName;
      setSupplierReturnBatch(null);
      showToastMsg(
        tr(
          `${supDisplayName}-কে ${res.returnedPairs} জোড়া পণ্য রিটার্ন সম্পন্ন হয়েছে (${formatBDT(res.returnAmount)})।`,
          `Returned ${res.returnedPairs} pairs to ${supDisplayName} (${formatBDT(res.returnAmount)}).`
        )
      );
      await loadAllAdmin(true);
      onRefreshCatalog();
    } catch (err: any) {
      setError(
        err?.message ||
          tr('সাপ্লায়ার রিটার্ন সম্পন্ন করা যায়নি।', 'Failed to process supplier return.')
      );
    } finally {
      setSupplierReturnSubmitting(false);
    }
  };

  const navBtnClass = (active: boolean) =>
    `w-full min-h-[44px] flex items-center ${
      sidebarCollapsed ? 'lg:justify-center lg:px-2' : 'gap-3 px-3.5'
    } py-2.5 text-sm font-medium rounded-xl transition-colors cursor-pointer text-left ${
      active
        ? 'bg-[#EEF0FF] text-[#4F46E5] font-semibold'
        : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900'
    }`;

  const getParentMenuGroup = (
    target: AdminSection
  ):
    | 'single-sale'
    | 'customers'
    | 'sale-quotation'
    | 'supplier'
    | 'reports'
    | 'customize-studio'
    | null => {
    if (target === 'single-sale' || target === 'single-sale-list') return 'single-sale';
    if (
      target === 'wholesale-sale' ||
      target === 'wholesale-sale-list' ||
      target === 'wholesale-order' ||
      target === 'wholesale-table'
    ) {
      return 'customers';
    }
    if (target === 'make-quotation' || target === 'quotation-list') {
      return 'sale-quotation';
    }
    if (
      target === 'supplier-purchase' ||
      target === 'add-supplier' ||
      target === 'supplier-table' ||
      target === 'product-table'
    ) {
      return 'supplier';
    }
    if (
      target === 'orders-manage' ||
      target === 'sale-entries' ||
      target === 'total-expenses'
    ) {
      return 'reports';
    }
    if (target === 'business-card-studio' || target === 'invoice-studio') {
      return 'customize-studio';
    }
    return null;
  };

  const selectSection = (next: AdminSection) => {
    if (!canAccessSection(next)) return;
    setSection(next);
    setOpenMenuGroup(getParentMenuGroup(next));
    setMobileMenuOpen(false);
    setGlobalSearchOpen(false);
    onSectionChange?.(next);
  };

  const globalSearchResults = useMemo(() => {
    const q = globalSearchQuery.trim().toLowerCase();
    if (!q) return [];

    const matches: Array<{
      id: string;
      category: string;
      title: string;
      subtitle: string;
      onSelect: () => void;
    }> = [];

    const rawNavPages: Array<{ id: AdminSection; label: string; keywords: string }> = [
      { id: 'dashboard', label: tr('ড্যাশবোর্ড', 'Dashboard'), keywords: 'dashboard home ড্যাশবোর্ড' },
      { id: 'event-calendar', label: tr('ইভেন্ট ক্যালেন্ডার', 'Event Calendar'), keywords: 'event calendar plan note schedule ইভেন্ট ক্যালেন্ডার প্ল্যান' },
      { id: 'inventory', label: tr('ইনভেন্টরি / স্টক', 'Inventory / Stock'), keywords: 'inventory stock ইনভেন্টরি স্টক' },
      ...(isAddProductPageVisible
        ? [{ id: 'add-product' as AdminSection, label: tr('নতুন পণ্য যোগ করুন', 'Add Product'), keywords: 'add product নতুন পণ্য' }]
        : []),
      { id: 'single-sale', label: tr('সিঙ্গেল সেল', 'Single Sale'), keywords: 'single sale pos সিঙ্গেল সেল' },
      { id: 'single-sale-list', label: tr('সিঙ্গেল সেল লিস্ট', 'Single Sale List'), keywords: 'single sale list সিঙ্গেল সেল লিস্ট' },
      { id: 'wholesale-sale', label: tr('হোলসেল সেল', 'Wholesale Sale'), keywords: 'wholesale sale pos হোলসেল সেল' },
      { id: 'wholesale-sale-list', label: tr('হোলসেল সেল লিস্ট', 'Wholesale Sale List'), keywords: 'wholesale sale list হোলসেল সেল লিস্ট' },
      ...(isWholesaleOrderPageVisible
        ? [{ id: 'wholesale-order' as AdminSection, label: tr('হোলসেল অর্ডার', 'Wholesale Order'), keywords: 'wholesale order wholesale applications হোলসেল অর্ডার হোলসেলার আবেদন' }]
        : []),
      { id: 'wholesale-table', label: tr('হোলসেল টেবিল', 'Wholesale Table'), keywords: 'wholesale table হোলসেল টেবিল' },
      { id: 'sale-entries', label: tr('সকল বিক্রয় এন্ট্রি', 'All Sale Entries'), keywords: 'sale entries memo বিক্রয় এন্ট্রি মেমো' },
      { id: 'orders-manage', label: tr('সকল অর্ডার', 'All Orders'), keywords: 'orders manage অর্ডার' },
      { id: 'supplier-table', label: tr('সাপ্লায়ার টেবিল', 'Supplier Table'), keywords: 'supplier সাপ্লায়ার' },
      { id: 'ledger', label: tr('লেজার বুক', 'General Ledger'), keywords: 'ledger হিসাব' },
      { id: 'profile', label: tr('প্রোফাইল', 'Profile'), keywords: 'profile account প্রোফাইল' },
      { id: 'settings', label: tr('সেটিংস', 'Settings'), keywords: 'settings সেটিংস' },
    ];
    const navPages = rawNavPages.filter((pg) => canAccessSection(pg.id));

    for (const pg of navPages) {
      if (
        pg.label.toLowerCase().includes(q) ||
        pg.keywords.toLowerCase().includes(q)
      ) {
        matches.push({
          id: `nav-${pg.id}`,
          category: tr('পেজ', 'Page'),
          title: pg.label,
          subtitle: tr('মেনুতে যান', 'Open section'),
          onSelect: () => selectSection(pg.id),
        });
      }
    }

    for (const p of products) {
      if (matches.length >= 10) break;
      const matchedVariant = p.variants?.find((v) => v.sku.toLowerCase().includes(q));
      const firstSku = matchedVariant?.sku || p.variants?.[0]?.sku || p.category;
      if (
        p.title.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        Boolean(matchedVariant)
      ) {
        matches.push({
          id: `prod-${p.id}`,
          category: tr('পণ্য', 'Product'),
          title: p.title,
          subtitle: `${firstSku} · ${formatBDT(p.minRetailPrice)}`,
          onSelect: () => {
            setStockSearch(matchedVariant?.sku || p.title);
            selectSection('inventory');
          },
        });
      }
    }

    if (canAccessSection('wholesale-table')) {
      for (const w of wholesalerSummaries) {
        if (matches.length >= 12) break;
        if (
          w.name.toLowerCase().includes(q) ||
          w.phone.toLowerCase().includes(q) ||
          w.companyName.toLowerCase().includes(q)
        ) {
          matches.push({
            id: `whl-${w.key}`,
            category: tr('হোলসেলার', 'Wholesaler'),
            title: w.name,
            subtitle: [w.phone, w.address].filter(Boolean).join(' · ') || tr('হোলসেল পার্টনার', 'Wholesale partner'),
            onSelect: () => {
              setSelectedWholesalerKey(w.key);
              selectSection('wholesale-table');
            },
          });
        }
      }
    }

    for (const o of orders) {
      if (matches.length >= 14) break;
      if (
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.customerPhone.toLowerCase().includes(q)
      ) {
        matches.push({
          id: `ord-${o.id}`,
          category: tr('অর্ডার', 'Order'),
          title: `#${o.orderNumber} · ${o.customerName}`,
          subtitle: `${o.customerPhone} · ${formatBDT(o.totalAmount)}`,
          onSelect: () => {
            if (isSalesman) {
              setSaleEntriesSearch(o.orderNumber);
              selectSection('sale-entries');
            } else if (o.orderType === 'WHOLESALE') {
              if (isWholesaleOrderPageVisible) {
                setWholesaleOrderSearch(o.orderNumber);
                selectSection('wholesale-order');
              } else {
                selectSection('wholesale-table');
              }
            } else {
              setOrdersManageSearch(o.orderNumber);
              selectSection('orders-manage');
            }
          },
        });
      }
    }

    return matches.slice(0, 8);
  }, [
    globalSearchQuery,
    products,
    wholesalerSummaries,
    orders,
    isAddProductPageVisible,
    isWholesaleOrderPageVisible,
    canAccessSection,
    isSalesman,
    tr,
  ]);

  const renderWebsiteWholesaleOrdersContent = () => (
    <>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white border border-zinc-200 rounded-2xl p-4 sm:p-5 text-center space-y-1">
          <p className="text-xs text-zinc-500">
            {tr('মোট হোলসেল অর্ডার', 'Total Wholesale Orders')}
          </p>
          <p className="font-mono text-xl sm:text-2xl font-bold text-[#4F46E5] tabular-nums">
            {wholesaleOnlineOrderStats.totalCount}
          </p>
        </div>
        <div className="bg-white border border-zinc-200 rounded-2xl p-4 sm:p-5 text-center space-y-1">
          <p className="text-xs text-zinc-500">
            {tr('অপেক্ষমাণ (Pending)', 'Pending Review')}
          </p>
          <p className="font-mono text-xl sm:text-2xl font-bold text-amber-600 tabular-nums">
            {wholesaleOnlineOrderStats.pendingCount}
          </p>
        </div>
        <div className="bg-white border border-zinc-200 rounded-2xl p-4 sm:p-5 text-center space-y-1">
          <p className="text-xs text-zinc-500">
            {tr('মোট অর্ডার জোড়া', 'Total Ordered Pairs')}
          </p>
          <p className="font-mono text-xl sm:text-2xl font-bold text-zinc-900 tabular-nums">
            {wholesaleOnlineOrderStats.totalPairs}
          </p>
        </div>
        <div className="bg-white border border-zinc-200 rounded-2xl p-4 sm:p-5 text-center space-y-1">
          <p className="text-xs text-zinc-500">
            {tr('মোট অর্ডার মূল্য (৳)', 'Total Order Value (৳)')}
          </p>
          <p className="font-mono text-xl sm:text-2xl font-bold text-emerald-700 tabular-nums">
            {formatBDT(wholesaleOnlineOrderStats.totalAmount)}
          </p>
        </div>
      </div>

      <div className="bg-white border border-zinc-200 rounded-2xl p-4 sm:p-6 space-y-4">
        <div className="relative flex items-center justify-between gap-2 min-h-[40px] pr-11">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <select
              value={wholesaleOrderStatusFilter}
              onChange={(e) =>
                setWholesaleOrderStatusFilter(
                  e.target.value as
                    | 'ALL'
                    | 'PENDING'
                    | 'CONFIRMED'
                    | 'SHIPPED'
                    | 'COMPLETED'
                    | 'PARTIAL_RETURN'
                    | 'CANCELLED'
                )
              }
              className="min-h-[36px] px-3 py-1 text-xs border border-zinc-200 rounded-xl bg-white"
            >
              <option value="ALL">{tr('সকল স্ট্যাটাস', 'All Statuses')}</option>
              <option value="PENDING">{tr('অপেক্ষমাণ (Pending)', 'Pending')}</option>
              <option value="CONFIRMED">{tr('কনফার্মড (Confirmed)', 'Confirmed')}</option>
              <option value="SHIPPED">{tr('শিপড (Shipped)', 'Shipped')}</option>
              <option value="COMPLETED">{tr('সম্পন্ন (Completed)', 'Completed')}</option>
              <option value="PARTIAL_RETURN">{tr('আংশিক রিটার্ন', 'Partial Return')}</option>
              <option value="CANCELLED">{tr('বাতিল (Cancelled)', 'Cancelled')}</option>
            </select>
            <span className="text-xs text-zinc-500 whitespace-nowrap">
              {tr('মোট:', 'Total:')}{' '}
              <strong className="font-mono text-[#4F46E5]">
                {wholesaleOnlineOrders.length}
              </strong>
            </span>
          </div>
          <ExpandableSearch
            value={wholesaleOrderSearch}
            onChange={setWholesaleOrderSearch}
            placeholder={tr(
              'অর্ডার নং, হোলসেলার, মোবাইল বা জুতা খুঁজুন...',
              'Search order #, wholesaler, phone, or product...'
            )}
          />
        </div>

        {/* Mobile Wholesale Order Cards */}
        <div className="md:hidden divide-y divide-zinc-100">
          {wholesaleOnlineOrders.length === 0 ? (
            <div className="py-10 text-center text-xs text-zinc-500">
              {tr('কোনো ওয়েবসাইট হোলসেল অর্ডার পাওয়া যায়নি।', 'No website wholesale orders found.')}
            </div>
          ) : (
            wholesaleOnlineOrders.map((o) => {
              const totalPairs = o.items.reduce((s, it) => s + it.quantity, 0);
              const totalModels =
                new Set(
                  o.items
                    .map((it) => (it.productTitle || '').trim().toLowerCase())
                    .filter(Boolean)
                ).size || o.items.length;
              return (
                <div key={o.id} className="py-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-mono text-[11px] text-zinc-400">
                        {formatDatePart(o.createdAt)} · {formatTimePart(o.createdAt)}
                      </p>
                      <p className="font-mono text-xs font-bold text-zinc-900">
                        {o.memo?.memoNumber || o.orderNumber} · {o.paymentMethod}
                      </p>
                      <p className="font-semibold text-sm text-zinc-900 mt-0.5">
                        {o.customerName}
                      </p>
                      <p className="text-xs text-zinc-500">
                        {[o.customerPhone, o.shippingAddress].filter(Boolean).join(' · ')}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-mono text-sm font-bold text-[#4F46E5]">
                        {formatBDT(o.totalAmount)}
                      </p>
                      <span
                        className={`inline-block mt-0.5 px-2 py-0.5 rounded font-mono text-[11px] font-semibold ${
                          o.status === 'RETURNED' || o.status === 'CANCELLED'
                            ? 'bg-rose-50 text-rose-700'
                            : o.status === 'PARTIAL_RETURN'
                            ? 'bg-amber-50 text-amber-700'
                            : o.status === 'COMPLETED'
                            ? 'bg-emerald-50 text-emerald-700'
                            : o.status === 'PENDING'
                            ? 'bg-amber-50 text-amber-700'
                            : 'bg-zinc-100 text-zinc-800'
                        }`}
                      >
                        {o.status}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 text-xs text-zinc-700 bg-zinc-50 px-3 py-2 rounded-lg font-mono">
                    <span>
                      {tr('মোট মডেল:', 'Models:')}{' '}
                      <strong className="text-zinc-900">{totalModels} {tr('টি', '')}</strong>
                    </span>
                    <span>
                      {tr('মোট স্টক:', 'Stock:')}{' '}
                      <strong className="text-[#4F46E5]">{totalPairs} {tr('জোড়া', 'pairs')}</strong>
                    </span>
                  </div>
                  {o.note && (
                    <p className="text-[11px] text-zinc-500 px-1">
                      {tr('নোট:', 'Note:')} {o.note}
                    </p>
                  )}

                  <div className="flex items-center justify-between text-[11px] font-mono">
                    <span className="text-emerald-700 font-semibold">
                      {tr('জমা:', 'Paid:')} {formatBDT(o.paidAmount)}
                    </span>
                    <span
                      className={`font-semibold ${
                        o.dueAmount > 0 ? 'text-rose-600' : 'text-zinc-500'
                      }`}
                    >
                      {tr('বকেয়া:', 'Due:')} {formatBDT(o.dueAmount)}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {o.status === 'PENDING' && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleOrderStatus(o.id, 'COMPLETED')}
                          className="min-h-[38px] inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          {tr('কনফার্ম', 'Confirm')}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOrderStatus(o.id, 'CANCELLED')}
                          className="min-h-[38px] inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-lg cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                          {tr('বাতিল', 'Cancel')}
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => setActiveMemo(o.memo || buildFallbackOrderMemo(o))}
                      className="min-h-[38px] inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-[#4F46E5] bg-[#EEF0FF] hover:bg-[#dfe2ff] rounded-lg cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      {tr('মেমো', 'Memo')}
                    </button>
                    {o.status === 'PENDING' && (
                      <button
                        type="button"
                        onClick={() => openWsOrderEditModal(o)}
                        className="min-h-[38px] inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-lg cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        {tr('এডিট', 'Edit')}
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Desktop Wholesale Orders Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-zinc-200 bg-zinc-50 text-xs text-zinc-500">
                <th className="py-3 px-4 font-medium">{tr('তারিখ ও সময়', 'Date & Time')}</th>
                <th className="py-3 px-4 font-medium">{tr('অর্ডার / মেমো', 'Order / Memo')}</th>
                <th className="py-3 px-4 font-medium">{tr('হোলসেলার ও ঠিকানা', 'Wholesaler & Address')}</th>
                <th className="py-3 px-4 font-medium text-center">{tr('মোট মডেল', 'Total Models')}</th>
                <th className="py-3 px-4 font-medium text-center">{tr('মোট স্টক', 'Total Stock')}</th>
                <th className="py-3 px-4 font-medium text-right">{tr('মোট / জমা / বকেয়া', 'Total / Paid / Due')}</th>
                <th className="py-3 px-4 font-medium">{tr('স্ট্যাটাস', 'Status')}</th>
                <th className="py-3 px-4 font-medium text-right">{tr('অ্যাকশন', 'Action')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {wholesaleOnlineOrders.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="py-10 text-center text-xs text-zinc-500"
                  >
                    {tr('কোনো ওয়েবসাইট হোলসেল অর্ডার পাওয়া যায়নি।', 'No website wholesale orders found.')}
                  </td>
                </tr>
              ) : (
                wholesaleOnlineOrders.map((o) => {
                  const totalPairs = o.items.reduce((s, it) => s + it.quantity, 0);
                  const totalModels =
                    new Set(
                      o.items
                        .map((it) => (it.productTitle || '').trim().toLowerCase())
                        .filter(Boolean)
                    ).size || o.items.length;
                  return (
                    <tr key={o.id} className="hover:bg-zinc-50">
                      <td className="py-3 px-4 text-xs text-zinc-700 whitespace-nowrap font-mono">
                        <span>{formatDatePart(o.createdAt)}</span>
                        <span className="block text-[11px] text-zinc-400">
                          {formatTimePart(o.createdAt)}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs">
                        <p className="font-bold text-zinc-900">
                          {o.memo?.memoNumber || o.orderNumber}
                        </p>
                        <span className="text-[11px] text-zinc-500">
                          {o.paymentMethod}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-zinc-900">{o.customerName}</p>
                        <p className="text-xs font-mono text-zinc-500">{o.customerPhone}</p>
                        {o.shippingAddress && (
                          <p className="text-[11px] text-zinc-500 max-w-[200px] truncate">
                            {o.shippingAddress}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-4 text-center font-mono tabular-nums whitespace-nowrap">
                        <span className="inline-flex items-center justify-center px-2.5 py-1 text-xs font-bold text-zinc-900 bg-zinc-100 rounded-lg">
                          {totalModels} {tr('টি', 'Models')}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center font-mono tabular-nums whitespace-nowrap">
                        <span className="inline-flex items-center justify-center px-2.5 py-1 text-xs font-bold text-[#4F46E5] bg-[#EEF0FF] rounded-lg">
                          {totalPairs} {tr('জোড়া', 'Pairs')}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        <span className="font-bold text-[#4F46E5] block">
                          {formatBDT(o.totalAmount)}
                        </span>
                        <span className="block text-[11px] text-emerald-700">
                          {tr('জমা:', 'Paid:')} {formatBDT(o.paidAmount)}
                        </span>
                        {o.dueAmount > 0 && (
                          <span className="block text-[11px] font-semibold text-rose-600">
                            {tr('বকেয়া:', 'Due:')} {formatBDT(o.dueAmount)}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs">
                        {o.status === 'PENDING' ? (
                          <div className="flex flex-col gap-1.5 items-start">
                            <button
                              type="button"
                              onClick={() => handleOrderStatus(o.id, 'COMPLETED')}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg cursor-pointer whitespace-nowrap"
                            >
                              <Check className="w-3 h-3" />
                              {tr('কনফার্ম', 'Confirm')}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOrderStatus(o.id, 'CANCELLED')}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg cursor-pointer whitespace-nowrap"
                            >
                              <X className="w-3 h-3" />
                              {tr('বাতিল', 'Cancel')}
                            </button>
                          </div>
                        ) : (
                          <>
                            <span
                              className={`inline-block px-2 py-0.5 rounded font-semibold ${
                                o.status === 'RETURNED' || o.status === 'CANCELLED'
                                  ? 'bg-rose-50 text-rose-700'
                                  : o.status === 'PARTIAL_RETURN'
                                  ? 'bg-amber-50 text-amber-700'
                                  : o.status === 'COMPLETED' || o.status === 'CONFIRMED'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-zinc-100 text-zinc-800'
                              }`}
                            >
                              {o.status === 'COMPLETED' || o.status === 'CONFIRMED'
                                ? tr('কনফার্মড', 'CONFIRMED')
                                : o.status === 'CANCELLED'
                                ? tr('বাতিল', 'CANCELLED')
                                : o.status}
                            </span>
                          </>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5 flex-wrap justify-end">
                          <button
                            type="button"
                            onClick={() => setActiveMemo(o.memo || buildFallbackOrderMemo(o))}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#4F46E5] bg-[#EEF0FF] hover:bg-[#dfe2ff] rounded-lg cursor-pointer"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            {tr('মেমো', 'Memo')}
                          </button>
                          {o.status === 'PENDING' && (
                            <button
                              type="button"
                              onClick={() => openWsOrderEditModal(o)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-lg cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              {tr('এডিট', 'Edit')}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );

  const renderSidebar = (isMobileDrawer = false) => {
    const collapsed = !isMobileDrawer && sidebarCollapsed;
    const activeMenuGroup = openMenuGroup;
    const isSingleSaleExpanded = activeMenuGroup === 'single-sale';
    const isCustomersExpanded = activeMenuGroup === 'customers';
    const isSaleQuotationExpanded = activeMenuGroup === 'sale-quotation';
    const isSupplierExpanded = activeMenuGroup === 'supplier';
    const isReportsExpanded = activeMenuGroup === 'reports';
    const isCustomizeStudioExpanded = activeMenuGroup === 'customize-studio';

    return (
      <div
        className={`h-full flex flex-col bg-white border-zinc-200 transition-all duration-200 ${
          isMobileDrawer
            ? 'w-full border-l'
            : collapsed
              ? 'w-[76px] border-r'
              : 'w-64 border-r'
        }`}
      >
        {/* Fixed Brand & Collapse Header */}
        <div className="px-3.5 pt-4 pb-3 border-b border-zinc-100 shrink-0">
          <div
            className={`flex items-center ${
              collapsed ? 'justify-center px-0' : 'justify-between px-2'
            }`}
          >
            {!collapsed && (
              <button
                type="button"
                onClick={() => selectSection(defaultLandingSection)}
                className="font-display text-lg font-bold tracking-tight text-[#4F46E5] cursor-pointer min-h-[40px] flex items-center gap-2 min-w-0 truncate"
              >
                {shopSettings.logoUrl && (
                  <img
                    src={shopSettings.logoUrl}
                    alt={shopSettings.shopName}
                    className="w-7 h-7 rounded-lg object-contain border border-zinc-200 bg-white shrink-0"
                  />
                )}
                <span className="truncate">{shopSettings.shopName || 'LM SHOES'}</span>
              </button>
            )}
            <div className="flex items-center gap-1">
              {!isMobileDrawer && (
                <button
                  type="button"
                  onClick={() => setSidebarCollapsed((c) => !c)}
                  aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                  title={
                    collapsed
                      ? tr('মেনু বড় করুন', 'Expand menu')
                      : tr('মেনু ছোট করুন', 'Collapse menu')
                  }
                  className="min-h-[36px] min-w-[36px] flex items-center justify-center text-zinc-500 hover:text-[#4F46E5] hover:bg-[#EEF0FF] rounded-lg cursor-pointer transition-colors"
                >
                  {collapsed ? (
                    <ChevronsRight className="w-4 h-4" />
                  ) : (
                    <ChevronsLeft className="w-4 h-4" />
                  )}
                </button>
              )}
              {isMobileDrawer && (
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close sidebar"
                  className="min-h-[36px] min-w-[36px] flex items-center justify-center text-zinc-500 hover:text-zinc-900 rounded-lg cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Nav Items */}
        <div
          className={`p-3.5 flex-1 ${
            collapsed ? 'overflow-visible' : 'overflow-y-auto sidebar-scroll'
          }`}
        >
          <nav className="space-y-1">
            {orderedSidebarMenuIds.map((menuId) => {
              switch (menuId) {
                case 'dashboard':
                  return canAccessSection('dashboard') ? (
                    <button
                      key="dashboard"
                      type="button"
                      onClick={() => selectSection('dashboard')}
                      title={collapsed ? tr('ড্যাশবোর্ড', 'Dashboard') : undefined}
                      className={navBtnClass(section === 'dashboard')}
                    >
                      <Home className="w-4 h-4 shrink-0" />
                      {!collapsed && <span>{tr('ড্যাশবোর্ড', 'Dashboard')}</span>}
                    </button>
                  ) : null;

                case 'event-calendar':
                  return canAccessSection('event-calendar') ? (
                    <button
                      key="event-calendar"
                      type="button"
                      onClick={() => selectSection('event-calendar')}
                      title={collapsed ? tr('ইভেন্ট ক্যালেন্ডার', 'Event Calendar') : undefined}
                      className={navBtnClass(section === 'event-calendar')}
                    >
                      <Calendar className="w-4 h-4 shrink-0" />
                      {!collapsed && <span>{tr('ইভেন্ট ক্যালেন্ডার', 'Event Calendar')}</span>}
                    </button>
                  ) : null;

                case 'add-product':
                  return canAccessSection('add-product') && isAddProductPageVisible ? (
                    <button
                      key="add-product"
                      type="button"
                      onClick={() => selectSection('add-product')}
                      title={collapsed ? tr('পণ্য যোগ করুন', 'Add Product') : undefined}
                      className={navBtnClass(section === 'add-product')}
                    >
                      <Plus className="w-4 h-4 shrink-0" />
                      {!collapsed && <span>{tr('পণ্য যোগ করুন', 'Add Product')}</span>}
                    </button>
                  ) : null;

                case 'inventory':
                  return (
                    <button
                      key="inventory"
                      type="button"
                      onClick={() => selectSection('inventory')}
                      title={collapsed ? tr('ইনভেন্টরি লিস্ট', 'Inventory List') : undefined}
                      className={navBtnClass(section === 'inventory')}
                    >
                      <Boxes className="w-4 h-4 shrink-0" />
                      {!collapsed && <span>{tr('ইনভেন্টরি লিস্ট', 'Inventory List')}</span>}
                    </button>
                  );

                case 'shop-page':
                  return canAccessSection('shop-page') ? (
                    <button
                      key="shop-page"
                      type="button"
                      onClick={() => selectSection('shop-page')}
                      title={collapsed ? tr('শপ পেজ', 'Shop Page') : undefined}
                      className={navBtnClass(section === 'shop-page')}
                    >
                      <Store className="w-4 h-4 shrink-0" />
                      {!collapsed && <span>{tr('শপ পেজ (Shop Page)', 'Shop Page')}</span>}
                    </button>
                  ) : null;

                case 'single-sale':
                  return (
                    <div key="single-sale" className="relative">
                      <button
                        type="button"
                        title={collapsed ? tr('সিঙ্গেল সেল', 'Single Sale') : undefined}
                        onClick={() => {
                          if (collapsed) {
                            setSidebarCollapsed(false);
                            setOpenMenuGroup('single-sale');
                          } else if (openMenuGroup === 'single-sale') {
                            setOpenMenuGroup(null);
                          } else {
                            setOpenMenuGroup('single-sale');
                          }
                        }}
                        className={`w-full min-h-[44px] flex items-center ${
                          collapsed ? 'justify-center px-2' : 'justify-between px-3.5'
                        } py-2.5 text-sm font-medium rounded-xl cursor-pointer transition-colors ${
                          section === 'single-sale' || section === 'single-sale-list'
                            ? 'text-[#4F46E5] bg-[#EEF0FF]/70 font-semibold'
                            : 'text-zinc-700 hover:bg-zinc-100'
                        }`}
                      >
                        <span className="flex items-center gap-3">
                          <ShoppingBag className="w-4 h-4 shrink-0" />
                          {!collapsed && <span>{tr('সিঙ্গেল সেল', 'Single Sale')}</span>}
                        </span>
                        {!collapsed && (
                          <ChevronRight
                            className={`w-3.5 h-3.5 transition-transform duration-300 ${
                              isSingleSaleExpanded ? 'rotate-90' : ''
                            }`}
                          />
                        )}
                      </button>
                      {!collapsed && (
                        <div
                          aria-hidden={!isSingleSaleExpanded}
                          className={`grid transition-[grid-template-rows,opacity] duration-300 ease-in-out ${
                            isSingleSaleExpanded
                              ? 'grid-rows-[1fr] opacity-100'
                              : 'grid-rows-[0fr] opacity-0 pointer-events-none'
                          }`}
                        >
                          <div className="overflow-hidden">
                            <div className="pl-7 pr-1 py-1 space-y-1">
                              <button
                                type="button"
                                tabIndex={isSingleSaleExpanded ? 0 : -1}
                                onClick={() => selectSection('single-sale')}
                                className={navBtnClass(section === 'single-sale')}
                              >
                                <span className="text-xs">{tr('সিঙ্গেল সেল', 'Single Sale')}</span>
                              </button>
                              <button
                                type="button"
                                tabIndex={isSingleSaleExpanded ? 0 : -1}
                                onClick={() => selectSection('single-sale-list')}
                                className={navBtnClass(section === 'single-sale-list')}
                              >
                                <span className="text-xs">{tr('সিঙ্গেল সেল লিস্ট', 'Single Sale List')}</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );

                case 'wholesale':
                  return (
                    <div key="wholesale" className="relative">
                      <button
                        type="button"
                        title={collapsed ? tr('হোলসেল', 'Wholesale') : undefined}
                        onClick={() => {
                          if (collapsed) {
                            setSidebarCollapsed(false);
                            setOpenMenuGroup('customers');
                          } else if (openMenuGroup === 'customers') {
                            setOpenMenuGroup(null);
                          } else {
                            setOpenMenuGroup('customers');
                          }
                        }}
                        className={`w-full min-h-[44px] flex items-center ${
                          collapsed ? 'justify-center px-2' : 'justify-between px-3.5'
                        } py-2.5 text-sm font-medium rounded-xl cursor-pointer transition-colors ${
                          section === 'wholesale-sale' ||
                          section === 'wholesale-sale-list' ||
                          section === 'wholesale-order' ||
                          section === 'wholesale-table'
                            ? 'text-[#4F46E5] bg-[#EEF0FF]/70 font-semibold'
                            : 'text-zinc-700 hover:bg-zinc-100'
                        }`}
                      >
                        <span className="flex items-center gap-3">
                          <Users className="w-4 h-4 shrink-0" />
                          {!collapsed && <span>{tr('হোলসেল', 'Wholesale')}</span>}
                        </span>
                        {!collapsed && (
                          <ChevronRight
                            className={`w-3.5 h-3.5 transition-transform duration-300 ${
                              isCustomersExpanded ? 'rotate-90' : ''
                            }`}
                          />
                        )}
                      </button>
                      {!collapsed && (
                        <div
                          aria-hidden={!isCustomersExpanded}
                          className={`grid transition-[grid-template-rows,opacity] duration-300 ease-in-out ${
                            isCustomersExpanded
                              ? 'grid-rows-[1fr] opacity-100'
                              : 'grid-rows-[0fr] opacity-0 pointer-events-none'
                          }`}
                        >
                          <div className="overflow-hidden">
                            <div className="pl-7 pr-1 py-1 space-y-1">
                              <button
                                type="button"
                                tabIndex={isCustomersExpanded ? 0 : -1}
                                onClick={() => selectSection('wholesale-sale')}
                                className={navBtnClass(section === 'wholesale-sale')}
                              >
                                <span className="text-xs">{tr('হোলসেল সেল', 'Wholesale Sale')}</span>
                              </button>
                              <button
                                type="button"
                                tabIndex={isCustomersExpanded ? 0 : -1}
                                onClick={() => selectSection('wholesale-sale-list')}
                                className={navBtnClass(section === 'wholesale-sale-list')}
                              >
                                <span className="text-xs">{tr('হোলসেল সেল লিস্ট', 'Wholesale Sale List')}</span>
                              </button>
                              {canAccessSection('wholesale-order') && isWholesaleOrderPageVisible && (
                                <button
                                  type="button"
                                  tabIndex={isCustomersExpanded ? 0 : -1}
                                  onClick={() => selectSection('wholesale-order')}
                                  className={navBtnClass(section === 'wholesale-order')}
                                >
                                  <span className="text-xs flex items-center justify-between w-full gap-2">
                                    <span>{tr('হোলসেল অর্ডার', 'Wholesale Order')}</span>
                                    {wholesaleOnlineOrderStats.pendingCount +
                                      wholesaleOverviewStats.pendingCount >
                                      0 && (
                                      <span className="px-1.5 py-0.5 text-[10px] font-mono font-bold rounded-full bg-amber-500 text-white">
                                        {wholesaleOnlineOrderStats.pendingCount +
                                          wholesaleOverviewStats.pendingCount}
                                      </span>
                                    )}
                                  </span>
                                </button>
                              )}
                              {canAccessSection('wholesale-table') && (
                                <button
                                  type="button"
                                  tabIndex={isCustomersExpanded ? 0 : -1}
                                  onClick={() => {
                                    setSelectedWholesalerKey(null);
                                    selectSection('wholesale-table');
                                  }}
                                  className={navBtnClass(section === 'wholesale-table')}
                                >
                                  <span className="text-xs">{tr('হোলসেল টেবিল', 'Wholesale Table')}</span>
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );

                case 'sale-quotation':
                  return (
                    <div key="sale-quotation" className="relative">
                      <button
                        type="button"
                        title={collapsed ? tr('সেল কোটেশন', 'Sale Quotation') : undefined}
                        onClick={() => {
                          if (collapsed) {
                            setSidebarCollapsed(false);
                            setOpenMenuGroup('sale-quotation');
                          } else if (openMenuGroup === 'sale-quotation') {
                            setOpenMenuGroup(null);
                          } else {
                            setOpenMenuGroup('sale-quotation');
                          }
                        }}
                        className={`w-full min-h-[44px] flex items-center ${
                          collapsed ? 'justify-center px-2' : 'justify-between px-3.5'
                        } py-2.5 text-sm font-medium rounded-xl cursor-pointer transition-colors ${
                          section === 'make-quotation' || section === 'quotation-list'
                            ? 'text-[#4F46E5] bg-[#EEF0FF]/70 font-semibold'
                            : 'text-zinc-700 hover:bg-zinc-100'
                        }`}
                      >
                        <span className="flex items-center gap-3">
                          <ClipboardList className="w-4 h-4 shrink-0" />
                          {!collapsed && (
                            <span>{tr('সেল কোটেশন', 'Sale Quotation')}</span>
                          )}
                        </span>
                        {!collapsed && (
                          <ChevronRight
                            className={`w-3.5 h-3.5 transition-transform duration-300 ${
                              isSaleQuotationExpanded ? 'rotate-90' : ''
                            }`}
                          />
                        )}
                      </button>
                      {!collapsed && (
                        <div
                          aria-hidden={!isSaleQuotationExpanded}
                          className={`grid transition-[grid-template-rows,opacity] duration-300 ease-in-out ${
                            isSaleQuotationExpanded
                              ? 'grid-rows-[1fr] opacity-100'
                              : 'grid-rows-[0fr] opacity-0 pointer-events-none'
                          }`}
                        >
                          <div className="overflow-hidden">
                            <div className="pl-7 pr-1 py-1 space-y-1">
                              <button
                                type="button"
                                tabIndex={isSaleQuotationExpanded ? 0 : -1}
                                onClick={() => {
                                  setEditingQuotation(null);
                                  selectSection('make-quotation');
                                }}
                                className={navBtnClass(section === 'make-quotation')}
                              >
                                <span className="text-xs">{tr('মেক কোটেশন', 'Make Quotation')}</span>
                              </button>
                              <button
                                type="button"
                                tabIndex={isSaleQuotationExpanded ? 0 : -1}
                                onClick={() => selectSection('quotation-list')}
                                className={navBtnClass(section === 'quotation-list')}
                              >
                                <span className="text-xs">{tr('কোটেশন লিস্ট', 'Quotation List')}</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );

                case 'supplier':
                  return canAccessSection('supplier-purchase') ? (
                    <div key="supplier" className="relative">
                      <button
                        type="button"
                        title={collapsed ? tr('সাপ্লায়ার (Supplier)', 'Supplier') : undefined}
                        onClick={() => {
                          if (collapsed) {
                            setSidebarCollapsed(false);
                            setOpenMenuGroup('supplier');
                          } else if (openMenuGroup === 'supplier') {
                            setOpenMenuGroup(null);
                          } else {
                            setOpenMenuGroup('supplier');
                          }
                        }}
                        className={`w-full min-h-[44px] flex items-center ${
                          collapsed ? 'justify-center px-2' : 'justify-between px-3.5'
                        } py-2.5 text-sm font-medium rounded-xl cursor-pointer transition-colors ${
                          section === 'supplier-purchase' ||
                          section === 'add-supplier' ||
                          section === 'supplier-table' ||
                          section === 'product-table'
                            ? 'text-[#4F46E5] bg-[#EEF0FF]/70 font-semibold'
                            : 'text-zinc-700 hover:bg-zinc-100'
                        }`}
                      >
                        <span className="flex items-center gap-3">
                          <Truck className="w-4 h-4 shrink-0" />
                          {!collapsed && <span>{tr('সাপ্লায়ার (Supplier)', 'Suppliers')}</span>}
                        </span>
                        {!collapsed && (
                          <ChevronRight
                            className={`w-3.5 h-3.5 transition-transform duration-300 ${
                              isSupplierExpanded ? 'rotate-90' : ''
                            }`}
                          />
                        )}
                      </button>
                      {!collapsed && (
                        <div
                          aria-hidden={!isSupplierExpanded}
                          className={`grid transition-[grid-template-rows,opacity] duration-300 ease-in-out ${
                            isSupplierExpanded
                              ? 'grid-rows-[1fr] opacity-100'
                              : 'grid-rows-[0fr] opacity-0 pointer-events-none'
                          }`}
                        >
                          <div className="overflow-hidden">
                            <div className="pl-7 pr-1 py-1 space-y-1">
                              <button
                                type="button"
                                tabIndex={isSupplierExpanded ? 0 : -1}
                                onClick={() => selectSection('supplier-purchase')}
                                className={navBtnClass(section === 'supplier-purchase')}
                              >
                                <span className="text-xs">{tr('পণ্য ক্রয় (Bulk)', 'Bulk Purchase')}</span>
                              </button>
                              <button
                                type="button"
                                tabIndex={isSupplierExpanded ? 0 : -1}
                                onClick={() => selectSection('add-supplier')}
                                className={navBtnClass(section === 'add-supplier')}
                              >
                                <span className="text-xs">{tr('সাপ্লায়ার যোগ করুন', 'Add Supplier')}</span>
                              </button>
                              <button
                                type="button"
                                tabIndex={isSupplierExpanded ? 0 : -1}
                                onClick={() => {
                                  setSelectedSupplierId(null);
                                  selectSection('supplier-table');
                                }}
                                className={navBtnClass(section === 'supplier-table')}
                              >
                                <span className="text-xs">{tr('সাপ্লায়ার টেবিল', 'Supplier Table')}</span>
                              </button>
                              <button
                                type="button"
                                tabIndex={isSupplierExpanded ? 0 : -1}
                                onClick={() => selectSection('product-table')}
                                className={navBtnClass(section === 'product-table')}
                              >
                                <span className="text-xs">{tr('প্রোডাক্ট টেবিল', 'Product Table')}</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  ) : null;

                case 'reports':
                  return (
                    <div key="reports" className="relative">
                      <button
                        type="button"
                        title={collapsed ? tr('হিসাব ও রিপোর্ট', 'Reports & Orders') : undefined}
                        onClick={() => {
                          if (collapsed) {
                            setSidebarCollapsed(false);
                            setOpenMenuGroup('reports');
                          } else if (openMenuGroup === 'reports') {
                            setOpenMenuGroup(null);
                          } else {
                            setOpenMenuGroup('reports');
                          }
                        }}
                        className={`w-full min-h-[44px] flex items-center ${
                          collapsed ? 'justify-center px-2' : 'justify-between px-3.5'
                        } py-2.5 text-sm font-medium rounded-xl cursor-pointer transition-colors ${
                          section === 'orders-manage' ||
                          section === 'sale-entries' ||
                          section === 'total-expenses'
                            ? 'text-[#4F46E5] bg-[#EEF0FF]/70 font-semibold'
                            : 'text-zinc-700 hover:bg-zinc-100'
                        }`}
                      >
                        <span className="flex items-center gap-3">
                          <BarChart3 className="w-4 h-4 shrink-0" />
                          {!collapsed && <span>{tr('হিসাব ও রিপোর্ট', 'Reports & Orders')}</span>}
                        </span>
                        {!collapsed && (
                          <ChevronRight
                            className={`w-3.5 h-3.5 transition-transform duration-300 ${
                              isReportsExpanded ? 'rotate-90' : ''
                            }`}
                          />
                        )}
                      </button>
                      {!collapsed && (
                        <div
                          aria-hidden={!isReportsExpanded}
                          className={`grid transition-[grid-template-rows,opacity] duration-300 ease-in-out ${
                            isReportsExpanded
                              ? 'grid-rows-[1fr] opacity-100'
                              : 'grid-rows-[0fr] opacity-0 pointer-events-none'
                          }`}
                        >
                          <div className="overflow-hidden">
                            <div className="pl-7 pr-1 py-1 space-y-1">
                              {canAccessSection('orders-manage') && (
                                <button
                                  type="button"
                                  tabIndex={isReportsExpanded ? 0 : -1}
                                  onClick={() => selectSection('orders-manage')}
                                  className={navBtnClass(section === 'orders-manage')}
                                >
                                  <span className="text-xs">{tr('সকল অর্ডার স্ট্যাটাস', 'All Order Status')}</span>
                                </button>
                              )}
                              <button
                                type="button"
                                tabIndex={isReportsExpanded ? 0 : -1}
                                onClick={() => selectSection('sale-entries')}
                                className={navBtnClass(section === 'sale-entries')}
                              >
                                <span className="text-xs">{tr('সকল বিক্রয় এন্ট্রি', 'All Sale Entries')}</span>
                              </button>
                              {canAccessSection('total-expenses') && (
                                <button
                                  type="button"
                                  tabIndex={isReportsExpanded ? 0 : -1}
                                  onClick={() => selectSection('total-expenses')}
                                  className={navBtnClass(section === 'total-expenses')}
                                >
                                  <span className="text-xs">{tr('মোট খরচ', 'Total Expenses')}</span>
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );

                case 'staff':
                  return canAccessSection('staff') ? (
                    <button
                      key="staff"
                      type="button"
                      onClick={() => selectSection('staff')}
                      title={collapsed ? tr('স্টাফ ম্যানেজমেন্ট', 'Staff Management') : undefined}
                      className={navBtnClass(section === 'staff')}
                    >
                      <UserPlus className="w-4 h-4 shrink-0" />
                      {!collapsed && <span>{tr('স্টাফ ম্যানেজমেন্ট', 'Staff Management')}</span>}
                    </button>
                  ) : null;

                case 'expenses':
                  return canAccessSection('expenses') ? (
                    <button
                      key="expenses"
                      type="button"
                      onClick={() => selectSection('expenses')}
                      title={collapsed ? tr('দোকান খরচ', 'Shop Expenses') : undefined}
                      className={navBtnClass(section === 'expenses')}
                    >
                      <Wallet className="w-4 h-4 shrink-0" />
                      {!collapsed && <span>{tr('দোকান খরচ', 'Shop Expenses')}</span>}
                    </button>
                  ) : null;

                case 'invoices':
                  return (
                    <button
                      key="invoices"
                      type="button"
                      onClick={() => selectSection('invoices')}
                      title={collapsed ? tr('ইনভয়েস সমূহ', 'Invoices') : undefined}
                      className={navBtnClass(section === 'invoices')}
                    >
                      <FileSpreadsheet className="w-4 h-4 shrink-0" />
                      {!collapsed && <span>{tr('ইনভয়েস সমূহ', 'Invoices')}</span>}
                    </button>
                  );

                case 'customize-studio':
                  return canAccessSection('invoice-studio') ? (
                    <div key="customize-studio" className="relative">
                      <button
                        type="button"
                        title={collapsed ? tr('Customize Studio', 'Customize Studio') : undefined}
                        onClick={() => {
                          if (collapsed) {
                            setSidebarCollapsed(false);
                            setOpenMenuGroup('customize-studio');
                          } else if (openMenuGroup === 'customize-studio') {
                            setOpenMenuGroup(null);
                          } else {
                            setOpenMenuGroup('customize-studio');
                          }
                        }}
                        className={`w-full min-h-[44px] flex items-center ${
                          collapsed ? 'justify-center px-2' : 'justify-between px-3.5'
                        } py-2.5 text-sm font-medium rounded-xl cursor-pointer transition-colors ${
                          section === 'business-card-studio' || section === 'invoice-studio'
                            ? 'text-[#4F46E5] bg-[#EEF0FF]/70 font-semibold'
                            : 'text-zinc-700 hover:bg-zinc-100'
                        }`}
                      >
                        <span className="flex items-center gap-3">
                          <Palette className="w-4 h-4 shrink-0" />
                          {!collapsed && <span>Customize Studio</span>}
                        </span>
                        {!collapsed && (
                          <ChevronRight
                            className={`w-3.5 h-3.5 transition-transform duration-300 ${
                              isCustomizeStudioExpanded ? 'rotate-90' : ''
                            }`}
                          />
                        )}
                      </button>
                      {!collapsed && (
                        <div
                          aria-hidden={!isCustomizeStudioExpanded}
                          className={`grid transition-[grid-template-rows,opacity] duration-300 ease-in-out ${
                            isCustomizeStudioExpanded
                              ? 'grid-rows-[1fr] opacity-100'
                              : 'grid-rows-[0fr] opacity-0 pointer-events-none'
                          }`}
                        >
                          <div className="overflow-hidden">
                            <div className="pl-7 pr-1 py-1 space-y-1">
                              <button
                                type="button"
                                tabIndex={isCustomizeStudioExpanded ? 0 : -1}
                                onClick={() => selectSection('business-card-studio')}
                                className={navBtnClass(section === 'business-card-studio')}
                              >
                                <CreditCard className="w-3.5 h-3.5 shrink-0" />
                                <span className="text-xs">
                                  {tr('Business Card', 'Business Card')}
                                </span>
                              </button>
                              <button
                                type="button"
                                tabIndex={isCustomizeStudioExpanded ? 0 : -1}
                                onClick={() => selectSection('invoice-studio')}
                                className={navBtnClass(section === 'invoice-studio')}
                              >
                                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                                <span className="text-xs">
                                  {tr('Invoice Studio', 'Invoice Studio')}
                                </span>
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  ) : null;

                case 'ledger':
                  return canAccessSection('ledger') ? (
                    <button
                      key="ledger"
                      type="button"
                      onClick={() => selectSection('ledger')}
                      title={collapsed ? tr('লেজার বুক', 'General Ledger') : undefined}
                      className={navBtnClass(section === 'ledger')}
                    >
                      <BookOpen className="w-4 h-4 shrink-0" />
                      {!collapsed && <span>{tr('লেজার বুক', 'General Ledger')}</span>}
                    </button>
                  ) : null;

                case 'profile':
                  return (
                    <button
                      key="profile"
                      type="button"
                      onClick={() => selectSection('profile')}
                      title={collapsed ? tr('প্রোফাইল', 'Profile') : undefined}
                      className={navBtnClass(section === 'profile')}
                    >
                      <User className="w-4 h-4 shrink-0" />
                      {!collapsed && <span>{tr('প্রোফাইল', 'Profile')}</span>}
                    </button>
                  );

                case 'settings':
                  return canAccessSection('settings') ? (
                    <button
                      key="settings"
                      type="button"
                      onClick={() => selectSection('settings')}
                      title={collapsed ? tr('সেটিংস', 'Settings') : undefined}
                      className={navBtnClass(section === 'settings')}
                    >
                      <Settings className="w-4 h-4 shrink-0" />
                      {!collapsed && <span>{tr('সেটিংস', 'Settings')}</span>}
                    </button>
                  ) : null;

                default:
                  return null;
              }
            })}
          </nav>
        </div>

        {/* Fixed Sidebar Footer */}
        <div className="border-t border-zinc-100 shrink-0">
          <div className="p-3">
            <button
              type="button"
              onClick={onExitAdmin}
              title={collapsed ? tr('স্টোরফ্রন্ট দেখুন', 'View Storefront') : undefined}
              className="w-full flex items-center justify-center gap-2 py-2 px-3 text-xs font-medium text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-xl cursor-pointer transition-colors"
            >
              <Store className="w-3.5 h-3.5 shrink-0" />
              {!collapsed && <span>{tr('স্টোরফ্রন্ট', 'Storefront')}</span>}
            </button>
          </div>

          <div
            className={`w-full bg-[#FAFAFA] border-t border-zinc-200/80 px-3 py-2.5 flex items-center ${
              collapsed ? 'flex-col gap-2' : 'justify-between gap-2'
            }`}
          >
            <button
              type="button"
              onClick={() => selectSection('profile')}
              title={
                profile?.name ||
                firebaseUser?.displayName ||
                tr('প্রোফাইল দেখুন', 'View Profile')
              }
              className={`flex items-center gap-2.5 min-w-0 rounded-xl p-1 hover:bg-zinc-200/60 transition-colors cursor-pointer ${
                collapsed ? 'justify-center' : 'flex-1 text-left'
              }`}
            >
              {firebaseUser?.photoURL ? (
                <img
                  src={firebaseUser.photoURL}
                  alt={profile?.name || 'Profile'}
                  referrerPolicy="no-referrer"
                  className="w-8 h-8 rounded-full object-cover border border-zinc-200 shrink-0"
                />
              ) : (
                <span className="w-8 h-8 rounded-full bg-[#EEF0FF] text-[#4F46E5] border border-[#4F46E5]/20 flex items-center justify-center shrink-0">
                  <User className="w-4 h-4" />
                </span>
              )}
              {!collapsed && (
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-zinc-900 truncate">
                    {profile?.name || firebaseUser?.displayName || tr('অ্যাডমিন', 'Admin')}
                  </p>
                  <p className="text-[10px] font-mono text-zinc-500 truncate">
                    {profile?.role || 'STAFF'}
                  </p>
                </div>
              )}
            </button>

            <button
              type="button"
              onClick={logout}
              title={tr('লগআউট', 'Sign Out')}
              aria-label={tr('লগআউট', 'Sign Out')}
              className="w-9 h-9 flex items-center justify-center text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-xl cursor-pointer transition-colors shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden bg-[#F8F9FC] text-zinc-900 flex overflow-x-clip">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block shrink-0 h-screen z-30">
        {renderSidebar(false)}
      </aside>

      {/* Mobile Right Slide-In Sidebar Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex justify-end">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.22 }}
              className="fixed inset-0 bg-black/45 backdrop-blur-[2px]"
              onClick={() => setMobileMenuOpen(false)}
            />
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 30, stiffness: 320 }}
              className="relative z-10 w-[72%] max-w-[320px] h-[100dvh]"
            >
              {renderSidebar(true)}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col lg:h-screen lg:overflow-y-auto">
        {/* Mobile Top Bar: Fixed at top when scrolling */}
        <header className="lg:hidden fixed top-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-b border-zinc-200 px-3.5 h-14 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => selectSection(defaultLandingSection)}
            className="font-display font-bold text-lg text-[#4F46E5] tracking-tight truncate flex items-center gap-2 min-w-0 cursor-pointer"
          >
            {shopSettings.logoUrl && (
              <img
                src={shopSettings.logoUrl}
                alt={shopSettings.shopName}
                className="w-7 h-7 rounded-lg object-contain border border-zinc-200 bg-white shrink-0"
              />
            )}
            <span className="truncate">{shopSettings.shopName || 'LM SHOES'}</span>
          </button>

          <div className="flex items-center gap-2 shrink-0">
            {canManageAllOps && (
              <button
                type="button"
                onClick={() => setNotifModalOpen(true)}
                aria-label={tr('নোটিফিকেশন', 'Notifications')}
                className="relative min-h-[40px] min-w-[40px] flex items-center justify-center bg-zinc-50 hover:bg-zinc-100 border border-zinc-200 rounded-xl text-zinc-700 cursor-pointer transition-colors"
              >
                <Bell className="w-[18px] h-[18px]" />
                {unreadNotifCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 bg-rose-600 text-white font-mono text-[10px] font-bold flex items-center justify-center rounded-full shadow-xs">
                    {unreadNotifCount > 99 ? '99+' : unreadNotifCount}
                  </span>
                )}
              </button>
            )}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label={tr('মেনু খুলুন', 'Open menu')}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center text-zinc-800 bg-zinc-50 hover:bg-zinc-100 border border-zinc-200 rounded-xl cursor-pointer transition-colors shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
          </div>
        </header>

        {/* Persistent Desktop Top Header across every Admin page */}
        <header className="hidden lg:flex sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-zinc-200 px-8 h-14 items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-2 text-xs text-zinc-500 min-w-0">
            <span className="font-semibold text-zinc-800">
              {shopSettings.shopName || 'LM SHOES'}
            </span>
            <span>/</span>
            <span className="truncate font-medium text-[#4F46E5]">
              {
                ({
                  dashboard: tr('ড্যাশবোর্ড সারসংক্ষেপ', 'Dashboard Overview'),
                  'event-calendar': tr('ইভেন্ট ও প্ল্যান ক্যালেন্ডার', 'Event & Plan Calendar'),
                  'add-product': tr('নতুন পণ্য যোগ করুন', 'Add Product'),
                  inventory: tr('ইনভেন্টরি লিস্ট', 'Inventory List'),
                  'shop-page': tr('শপ পেজ (Shop Page)', 'Shop Page'),
                  'single-sale': tr('সিঙ্গেল সেল', 'Single Sale'),
                  'single-sale-list': tr('সিঙ্গেল সেল লিস্ট', 'Single Sale List'),
                  'wholesale-sale': tr('হোলসেল সেল', 'Wholesale Sale'),
                  'wholesale-sale-list': tr('হোলসেল সেল লিস্ট', 'Wholesale Sale List'),
                  'wholesale-order': tr('হোলসেল অর্ডার (Wholesale Order)', 'Wholesale Orders'),
                  'wholesale-table': tr('হোলসেল টেবিল', 'Wholesale Table'),
                  'make-quotation': tr('সেল কোটেশন / মেক কোটেশন', 'Sale Quotation / Make Quotation'),
                  'quotation-list': tr('সেল কোটেশন / কোটেশন লিস্ট', 'Sale Quotation / Quotation List'),
                  'supplier-purchase': tr('সাপ্লায়ার / পণ্য ক্রয় (Bulk)', 'Suppliers / Bulk Purchase'),
                  'add-supplier': tr('সাপ্লায়ার যোগ করুন', 'Add Supplier'),
                  'supplier-table': tr('সাপ্লায়ার টেবিল', 'Supplier Table'),
                  'product-table': tr('প্রোডাক্ট টেবিল', 'Product Table'),
                  'orders-manage': tr('সকল অর্ডার ম্যানেজমেন্ট', 'All Orders Management'),
                  'sale-entries': tr('হিসাব ও রিপোর্ট / সকল বিক্রয় এন্ট্রি', 'Reports / All Sale Entries'),
                  'total-expenses': tr('হিসাব ও রিপোর্ট / মোট খরচ', 'Reports / Total Expenses'),
                  staff: tr('স্টাফ ও বেতন ব্যবস্থাপনা', 'Staff & Payroll'),
                  expenses: tr('দোকানের খরচ', 'Shop Expenses'),
                  invoices: tr('ইনভয়েস ও ক্যাশ মেমো', 'Invoices & Cash Memos'),
                  'invoice-studio': tr('Customize Studio / ইনভয়েস স্টুডিও', 'Customize Studio / Invoice Studio'),
                  'business-card-studio': tr('Customize Studio / বিজনেস কার্ড', 'Customize Studio / Business Card'),
                  ledger: tr('হিসাবের খাতা (Ledger)', 'Accounting Ledger'),
                  profile: tr('প্রোফাইল ও সেটিংস', 'Profile & Settings'),
                  settings: tr('দোকান সেটিংস', 'Shop Settings'),
                } as Record<AdminSection, string>)[section]
              }
            </span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {/* Quick Global Search Bar (Left of Clock) */}
            <div ref={globalSearchRef} className="relative w-56 xl:w-72">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={globalSearchQuery}
                onFocus={() => setGlobalSearchOpen(true)}
                onChange={(e) => {
                  setGlobalSearchQuery(e.target.value);
                  setGlobalSearchOpen(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setGlobalSearchOpen(false);
                  } else if (e.key === 'Enter' && globalSearchResults.length > 0) {
                    e.preventDefault();
                    globalSearchResults[0].onSelect();
                    setGlobalSearchQuery('');
                    setGlobalSearchOpen(false);
                  }
                }}
                placeholder={tr('যেকোনো কিছু খুঁজুন...', 'Search anything...')}
                aria-label={tr('অ্যাডমিন প্যানেল খুঁজুন', 'Search admin panel')}
                className="w-full h-9 pl-9 pr-8 text-xs bg-zinc-50 hover:bg-zinc-100/80 focus:bg-white border border-zinc-200 focus:border-[#4F46E5] rounded-full text-zinc-800 placeholder:text-zinc-400 focus:outline-none transition-colors"
              />
              {globalSearchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setGlobalSearchQuery('');
                    setGlobalSearchOpen(false);
                  }}
                  aria-label={tr('খোঁজ মুছুন', 'Clear search')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}

              {globalSearchOpen && globalSearchQuery.trim() && (
                <div className="absolute right-0 top-full mt-2 w-80 bg-white border border-zinc-200 rounded-2xl shadow-xl p-1.5 z-50 space-y-0.5 max-h-96 overflow-y-auto">
                  {globalSearchResults.length === 0 ? (
                    <div className="px-3 py-5 text-center text-xs text-zinc-500">
                      {tr('খোঁজার সাথে কিছু পাওয়া যায়নি।', 'No matching results found.')}
                    </div>
                  ) : (
                    globalSearchResults.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          item.onSelect();
                          setGlobalSearchQuery('');
                          setGlobalSearchOpen(false);
                        }}
                        className="w-full text-left px-3 py-2 rounded-xl hover:bg-[#EEF0FF]/70 transition-colors flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-zinc-900 truncate">
                            {item.title}
                          </p>
                          <p className="text-[11px] text-zinc-500 truncate">
                            {item.subtitle}
                          </p>
                        </div>
                        <span className="text-[10px] font-medium text-[#4F46E5] shrink-0">
                          {item.category}
                        </span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* Live Current Time Blue Button */}
            <button
              type="button"
              title={currentTime.toLocaleDateString('en-GB', {
                weekday: 'short',
                day: '2-digit',
                month: 'short',
                year: 'numeric',
              })}
              className="h-9 px-3.5 inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-mono text-xs font-semibold tabular-nums rounded-xl shadow-2xs transition-colors whitespace-nowrap shrink-0"
            >
              <Clock className="w-3.5 h-3.5 shrink-0" />
              <span>{formattedCurrentTime}</span>
            </button>

            {/* Notification Bell Icon (Admin & Store Manager only) */}
            {canManageAllOps && (
              <button
                type="button"
                onClick={() => setNotifModalOpen(true)}
                aria-label={tr('নোটিফিকেশন দেখুন', 'View notifications')}
                title={tr(
                  'কম স্টক ও নতুন অর্ডার নোটিফিকেশন',
                  'Low stock & new order notifications'
                )}
                className="relative w-9 h-9 inline-flex items-center justify-center bg-white border border-zinc-200 rounded-xl text-zinc-700 hover:bg-zinc-50 hover:border-[#4F46E5]/50 transition-colors cursor-pointer shadow-2xs"
              >
                <Bell
                  className={`w-[17px] h-[17px] ${
                    unreadNotifCount > 0 ? 'text-[#4F46E5]' : 'text-zinc-700'
                  }`}
                />
                {unreadNotifCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 bg-rose-600 text-white font-mono text-[10px] font-bold flex items-center justify-center rounded-full shadow-xs">
                    {unreadNotifCount > 99 ? '99+' : unreadNotifCount}
                  </span>
                )}
              </button>
            )}

            {/* Top-Right Circular Profile Icon (Click-only Dropdown) */}
            <div ref={profileMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setProfileMenuOpen((v) => !v)}
                aria-label={tr('প্রোফাইল মেনু', 'Profile menu')}
                aria-expanded={profileMenuOpen}
                className="w-9 h-9 rounded-full inline-flex items-center justify-center bg-[#EEF0FF] border-2 border-[#4F46E5]/70 text-[#4F46E5] hover:border-[#4F46E5] overflow-hidden transition-all duration-300 cursor-pointer shadow-2xs"
              >
                {firebaseUser?.photoURL ? (
                  <img
                    src={firebaseUser.photoURL}
                    alt={profile?.name || 'Profile'}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <User className="w-[17px] h-[17px]" />
                )}
              </button>

              <div
                className={`absolute right-0 top-full pt-2 w-64 z-50 transition-all duration-300 ease-out origin-top-right ${
                  profileMenuOpen
                    ? 'opacity-100 translate-y-0 scale-100 pointer-events-auto'
                    : 'opacity-0 -translate-y-1.5 scale-95 pointer-events-none'
                }`}
              >
                <div className="bg-white border border-zinc-200 rounded-2xl shadow-xl p-2 space-y-1">
                  <div className="px-3 py-2 border-b border-zinc-100">
                    <p className="text-xs font-semibold text-zinc-900 truncate">
                      {profile?.name || firebaseUser?.displayName || tr('অ্যাডমিন', 'Admin')}
                    </p>
                    <p className="text-[11px] text-zinc-500 truncate">
                      {profile?.email || firebaseUser?.email || ''}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      selectSection('profile');
                      setProfileMenuOpen(false);
                    }}
                    className="w-full flex items-center justify-between gap-2.5 px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-100 hover:text-zinc-900 rounded-xl transition-colors cursor-pointer text-left"
                  >
                    <span className="flex items-center gap-2.5">
                      <User className="w-3.5 h-3.5 text-[#4F46E5]" />
                      <span>{tr('প্রোফাইল', 'Profile')}</span>
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 text-zinc-400" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      selectSection(defaultLandingSection);
                      setProfileMenuOpen(false);
                    }}
                    className="w-full flex items-center justify-between gap-2.5 px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-100 hover:text-zinc-900 rounded-xl transition-colors cursor-pointer text-left"
                  >
                    <span className="flex items-center gap-2.5">
                      <Shield className="w-3.5 h-3.5 text-[#4F46E5]" />
                      <span>
                        {isSalesman
                          ? tr('বিক্রয় কাউন্টার', 'Sales Counter')
                          : tr('অ্যাডমিন প্যানেল', 'Admin Panel')}
                      </span>
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 text-zinc-400" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onExitAdmin();
                      setProfileMenuOpen(false);
                    }}
                    className="w-full flex items-center justify-between gap-2.5 px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-100 hover:text-zinc-900 rounded-xl transition-colors cursor-pointer text-left"
                  >
                    <span className="flex items-center gap-2.5">
                      <Store className="w-3.5 h-3.5 text-zinc-500" />
                      <span>{tr('স্টোরফ্রন্ট দেখুন', 'View Storefront')}</span>
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 text-zinc-400" />
                  </button>

                  {/* Expandable Theme Accordion */}
                  <div className="rounded-xl overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setThemeExpanded((prev) => !prev)}
                      aria-expanded={themeExpanded}
                      className="w-full flex items-center justify-between gap-2.5 px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-100 hover:text-zinc-900 rounded-xl transition-colors cursor-pointer text-left"
                    >
                      <span className="flex items-center gap-2.5">
                        {theme === 'dark' ? (
                          <Moon className="w-3.5 h-3.5 text-amber-500" />
                        ) : (
                          <Sun className="w-3.5 h-3.5 text-amber-500" />
                        )}
                        <span>{tr('থিম', 'Theme')}</span>
                      </span>
                      <span className="flex items-center gap-1.5 text-[11px] text-zinc-500">
                        <span>
                          {theme === 'dark'
                            ? tr('ডার্ক', 'Dark')
                            : tr('লাইট', 'Light')}
                        </span>
                        <ChevronRight
                          className={`w-3.5 h-3.5 text-zinc-400 transition-transform duration-300 ${
                            themeExpanded ? 'rotate-90' : ''
                          }`}
                        />
                      </span>
                    </button>

                    <div
                      className={`grid transition-all duration-300 ease-out ${
                        themeExpanded
                          ? 'grid-rows-[1fr] opacity-100 mt-1.5'
                          : 'grid-rows-[0fr] opacity-0'
                      }`}
                    >
                      <div className="overflow-hidden">
                        <div className="grid grid-cols-2 gap-1.5 px-1 pb-1">
                          <button
                            type="button"
                            onClick={() => setTheme('dark')}
                            className={`flex items-center justify-center gap-1.5 py-2 px-2.5 text-xs font-medium rounded-lg border transition-all duration-200 cursor-pointer ${
                              theme === 'dark'
                                ? 'border-amber-500 bg-amber-500/15 text-amber-400 shadow-2xs'
                                : 'border-zinc-200 text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900'
                            }`}
                          >
                            <Moon className="w-3.5 h-3.5" />
                            <span>{tr('ডার্ক', 'Dark')}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setTheme('light')}
                            className={`flex items-center justify-center gap-1.5 py-2 px-2.5 text-xs font-medium rounded-lg border transition-all duration-200 cursor-pointer ${
                              theme === 'light'
                                ? 'border-amber-500 bg-amber-50 text-amber-700 shadow-2xs'
                                : 'border-zinc-200 text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900'
                            }`}
                          >
                            <Sun className="w-3.5 h-3.5" />
                            <span>{tr('লাইট', 'Light')}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="pt-1 mt-1 border-t border-zinc-100">
                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        logout();
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 rounded-xl transition-colors cursor-pointer text-left"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>{tr('লগআউট', 'Sign out')}</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 w-full px-4 sm:px-6 lg:px-8 pt-[72px] pb-24 lg:py-6 space-y-6">
          {toast && (
            <div className="p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm rounded-xl flex items-center justify-between">
              <span>{toast}</span>
              <button
                type="button"
                onClick={() => setToast(null)}
                className="p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {error && (
            <div className="p-3.5 bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl flex items-center justify-between">
              <span>{error}</span>
              <button
                type="button"
                onClick={() => setError(null)}
                className="p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* ================= 1. DASHBOARD OVERVIEW ================= */}
          {section === 'dashboard' && canAccessSection('dashboard') && (() => {
            const totalModels = overview?.totalModels ?? products.length;
            const totalStockPairs = overview?.totalStockPairs ?? 0;
            const totalSales = overview?.totalSales ?? 0;
            const todaySales = overview?.todaySales ?? 0;
            const weekSales = overview?.weekSales ?? 0;
            const monthSales = overview?.monthSales ?? 0;
            const totalExpenses = overview?.totalExpenses ?? 0;
            const totalCostOfGoods = overview?.totalCostOfGoods ?? 0;
            const netProfit = overview?.netProfit ?? 0;
            const marginRate = overview?.marginRate ?? 0;
            const lowStockCount = overview?.lowStockCount ?? 0;
            const okStockCount = Math.max(0, inventory.length - lowStockCount);
            const categoriesCount = new Set(products.map((p) => p.category).filter(Boolean)).size;
            const monthSharePct =
              monthSales > 0 ? Math.min(100, Math.round((weekSales / monthSales) * 100)) : 0;
            const todayKey = new Date().toISOString().slice(0, 10);
            const todayOrdersCount = orders.filter(
              (o) => o.status !== 'CANCELLED' && (o.createdAt || '').slice(0, 10) === todayKey
            ).length;
            const currentMonthYear = new Date().toLocaleDateString('en-GB', {
              month: 'long',
              year: 'numeric',
            });

            // 7-day SVG Spline Chart geometry
            const svgW = 640;
            const svgH = 186;
            const padL = 26;
            const padR = 26;
            const padT = 26;
            const padB = 18;
            const plotW = svgW - padL - padR;
            const plotH = svgH - padT - padB;
            const baselineY = padT + plotH;
            const { days: chartDays, maxVal: chartMaxVal, peakIdx } = dashboardWeeklyChart;
            const activeChartIdx = hoveredChartIdx ?? peakIdx;

            const salesPoints = chartDays.map((d, idx) => ({
              x: padL + (idx / Math.max(1, chartDays.length - 1)) * plotW,
              y: baselineY - (d.sales / Math.max(1, chartMaxVal)) * (plotH - 10),
            }));
            const profitPoints = chartDays.map((d, idx) => ({
              x: padL + (idx / Math.max(1, chartDays.length - 1)) * plotW,
              y: baselineY - (Math.max(0, d.profit) / Math.max(1, chartMaxVal)) * (plotH - 10),
            }));
            const salesPaths = buildSmoothAreaPaths(salesPoints, baselineY);
            const profitPaths = buildSmoothAreaPaths(profitPoints, baselineY);

            return (
              <div className="space-y-4 sm:space-y-5">
                {/* Header Row */}
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 sm:gap-4">
                  <div>
                    <h1 className="font-display text-xl sm:text-[26px] font-bold text-zinc-900 tracking-tight">
                      {tr('ড্যাশবোর্ড সারসংক্ষেপ', 'Dashboard Overview')}
                    </h1>
                    <p className="text-[11px] sm:text-sm text-zinc-500 mt-0.5">
                      {tr(
                        'আপনার জুতার ব্যবসার বাস্তব সময়ের তথ্য ও পারফরম্যান্স',
                        'Real-time overview of your footwear sales, inventory, and profit performance'
                      )}
                    </p>
                  </div>
                </div>

                {/* Top 6 Colorful Pastel-Tint KPI Cards */}
                <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-2.5 sm:gap-3.5">
                  {/* 1. Total Models (Indigo) */}
                  <div className="rounded-xl sm:rounded-2xl p-2.5 sm:p-4 bg-gradient-to-br from-[#F5F7FF] to-[#E8EDFF]/80 border border-indigo-200/80 shadow-xs flex flex-col justify-between gap-1.5 sm:gap-3">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-[11px] sm:text-xs font-semibold text-zinc-600 leading-tight truncate">
                        {tr('মোট মডেল', 'Total Models')}
                      </span>
                      <span className="w-6 h-6 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl bg-[#4F46E5] text-white flex items-center justify-center shrink-0 shadow-xs">
                        <Boxes className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                      </span>
                    </div>
                    <div>
                      <p className="font-mono text-lg sm:text-2xl font-bold text-[#3730A3] tabular-nums leading-none">
                        {totalModels}
                      </p>
                      <div className="flex items-center justify-between gap-1.5 mt-1.5 sm:mt-2">
                        <span className="text-[10px] sm:text-[11px] font-medium text-indigo-700/80 truncate">
                          {categoriesCount > 0
                            ? `${categoriesCount} ${tr('টি ক্যাটাগরি', 'categories')}`
                            : tr('সক্রিয় মডেল', 'Active models')}
                        </span>
                        <span className="w-7 sm:w-10 h-1 sm:h-1.5 rounded-full bg-indigo-200 overflow-hidden shrink-0">
                          <span className="block h-full w-3/4 rounded-full bg-[#4F46E5]" />
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* 2. Total Stock (Cyan / Sky) */}
                  <div className="rounded-xl sm:rounded-2xl p-2.5 sm:p-4 bg-gradient-to-br from-[#F0F9FF] to-[#DFF3FE]/85 border border-sky-200/80 shadow-xs flex flex-col justify-between gap-1.5 sm:gap-3">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-[11px] sm:text-xs font-semibold text-zinc-600 leading-tight truncate">
                        {tr('মোট স্টক (জোড়া)', 'Total Stock')}
                      </span>
                      <span className="w-6 h-6 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl bg-[#0284C7] text-white flex items-center justify-center shrink-0 shadow-xs">
                        <PackagePlus className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                      </span>
                    </div>
                    <div>
                      <p className="font-mono text-lg sm:text-2xl font-bold text-[#0369A1] tabular-nums leading-none">
                        {totalStockPairs}
                      </p>
                      <div className="flex items-center justify-between gap-1.5 mt-1.5 sm:mt-2">
                        <span className="text-[10px] sm:text-[11px] font-medium text-sky-700/80 truncate">
                          {inventory.length} {tr('টি ভ্যারিয়েন্ট', 'SKUs')}
                        </span>
                        <span className="w-7 sm:w-10 h-1 sm:h-1.5 rounded-full bg-sky-200 overflow-hidden shrink-0">
                          <span className="block h-full w-4/5 rounded-full bg-[#0284C7]" />
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* 3. Total Sales (Emerald) */}
                  <div className="rounded-xl sm:rounded-2xl p-2.5 sm:p-4 bg-gradient-to-br from-[#ECFDF5] to-[#D1FAE5]/75 border border-emerald-200/80 shadow-xs flex flex-col justify-between gap-1.5 sm:gap-3">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-[11px] sm:text-xs font-semibold text-zinc-600 leading-tight truncate">
                        {tr('সর্বমোট বিক্রি', 'Total Sales')}
                      </span>
                      <span className="w-6 h-6 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl bg-[#10B981] text-white flex items-center justify-center shrink-0 shadow-xs">
                        <TrendingUp className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                      </span>
                    </div>
                    <div>
                      <p className="font-mono text-base sm:text-xl font-bold text-[#047857] tabular-nums truncate leading-none">
                        {formatBDT(totalSales)}
                      </p>
                      <div className="flex items-center justify-between gap-1.5 mt-1.5 sm:mt-2">
                        <span className="text-[10px] sm:text-[11px] font-medium text-emerald-700/85 truncate">
                          {overview?.totalInvoices ?? orders.length} {tr('ইনভয়েস', 'invoices')}
                        </span>
                        <svg viewBox="0 0 36 14" className="w-7 h-3 sm:w-9 sm:h-3.5 shrink-0 text-emerald-600 fill-none stroke-current" strokeWidth="1.8" strokeLinecap="round">
                          <path d="M2 11 L10 7 L18 9 L26 4 L34 2" />
                        </svg>
                      </div>
                    </div>
                  </div>

                  {/* 4. Today's Sales (Amber) */}
                  <div className="rounded-xl sm:rounded-2xl p-2.5 sm:p-4 bg-gradient-to-br from-[#FFFBEB] to-[#FEF3C7]/80 border border-amber-200/80 shadow-xs flex flex-col justify-between gap-1.5 sm:gap-3">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-[11px] sm:text-xs font-semibold text-zinc-600 leading-tight truncate">
                        {tr('আজকের বিক্রি', "Today's Sales")}
                      </span>
                      <span className="w-6 h-6 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl bg-[#F59E0B] text-white flex items-center justify-center shrink-0 shadow-xs">
                        <Calendar className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                      </span>
                    </div>
                    <div>
                      <p className="font-mono text-base sm:text-xl font-bold text-[#B45309] tabular-nums truncate leading-none">
                        {formatBDT(todaySales)}
                      </p>
                      <div className="flex items-center justify-between gap-1.5 mt-1.5 sm:mt-2">
                        <span className="text-[10px] sm:text-[11px] font-medium text-amber-800/80 truncate">
                          {todayOrdersCount > 0
                            ? `${todayOrdersCount} ${tr('আজকের অর্ডার', 'orders today')}`
                            : tr('আজ কোনো বিক্রি নেই', 'No sales today')}
                        </span>
                        <svg viewBox="0 0 36 14" className="w-7 h-3 sm:w-9 sm:h-3.5 shrink-0 text-amber-500 fill-none stroke-current" strokeWidth="1.8" strokeLinecap="round">
                          <path d="M2 10 L12 10 L20 7 L28 9 L34 6" />
                        </svg>
                      </div>
                    </div>
                  </div>

                  {/* 5. Weekly Sales (Violet) */}
                  <div className="rounded-xl sm:rounded-2xl p-2.5 sm:p-4 bg-gradient-to-br from-[#F5F3FF] to-[#EDE9FE]/85 border border-violet-200/80 shadow-xs flex flex-col justify-between gap-1.5 sm:gap-3">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-[11px] sm:text-xs font-semibold text-zinc-600 leading-tight truncate">
                        {tr('এ সপ্তাহের বিক্রি', 'Weekly Sales')}
                      </span>
                      <span className="w-6 h-6 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl bg-[#7C3AED] text-white flex items-center justify-center shrink-0 shadow-xs">
                        <TrendingUp className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                      </span>
                    </div>
                    <div>
                      <p className="font-mono text-base sm:text-xl font-bold text-[#6D28D9] tabular-nums truncate leading-none">
                        {formatBDT(weekSales)}
                      </p>
                      <div className="flex items-center justify-between gap-1.5 mt-1.5 sm:mt-2">
                        <span className="text-[10px] sm:text-[11px] font-medium text-violet-700/85 truncate">
                          {monthSharePct}% {tr('মাসিক শেয়ার', 'of month')}
                        </span>
                        <svg viewBox="0 0 36 14" className="w-7 h-3 sm:w-9 sm:h-3.5 shrink-0 text-violet-600 fill-none stroke-current" strokeWidth="1.8" strokeLinecap="round">
                          <path d="M2 12 L10 9 L19 10 L27 5 L34 2" />
                        </svg>
                      </div>
                    </div>
                  </div>

                  {/* 6. Monthly Sales (Royal Blue) */}
                  <div className="rounded-xl sm:rounded-2xl p-2.5 sm:p-4 bg-gradient-to-br from-[#EFF6FF] to-[#DBEAFE]/85 border border-blue-200/80 shadow-xs flex flex-col justify-between gap-1.5 sm:gap-3">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-[11px] sm:text-xs font-semibold text-zinc-600 leading-tight truncate">
                        {tr('এ মাসের বিক্রি', 'Monthly Sales')}
                      </span>
                      <span className="w-6 h-6 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl bg-[#2563EB] text-white flex items-center justify-center shrink-0 shadow-xs">
                        <BarChart3 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                      </span>
                    </div>
                    <div>
                      <p className="font-mono text-base sm:text-xl font-bold text-[#1D4ED8] tabular-nums truncate leading-none">
                        {formatBDT(monthSales)}
                      </p>
                      <div className="flex items-center justify-between gap-1.5 mt-1.5 sm:mt-2">
                        <span className="text-[10px] sm:text-[11px] font-medium text-blue-700/85 truncate">
                          {currentMonthYear}
                        </span>
                        <svg viewBox="0 0 36 14" className="w-7 h-3 sm:w-9 sm:h-3.5 shrink-0 text-blue-600 fill-none stroke-current" strokeWidth="1.8" strokeLinecap="round">
                          <path d="M2 11 L11 8 L20 6 L28 4 L34 2" />
                        </svg>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Middle Row: Interactive 7-Day Spline Area Chart + Business KPIs & Top Selling */}
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
                  {/* Left: Sales & Profit Analytics Chart */}
                  <div className="xl:col-span-7 bg-white border border-zinc-200 rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h2 className="font-display text-base sm:text-lg font-bold text-zinc-900">
                          {tr(
                            'বিক্রি ও লাভের গ্রাফ (Sales & Profit Analytics)',
                            'Sales & Profit Analytics'
                          )}
                        </h2>
                        <p className="text-xs text-zinc-500 mt-0.5">
                          {tr(
                            'গত ৭ দিনের দৈনিক বিক্রি, ক্রয়মূল্য, খরচ ও নিট লাভ পর্যালোচনা',
                            'Last 7 days sales, product cost (COGS), expenses, and net profit'
                          )}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-indigo-50 text-[#4F46E5] border border-indigo-200/70 tabular-nums">
                          <span className="w-2 h-2 rounded-full bg-[#4F46E5]" />
                          {tr('মোট বিক্রি:', 'Sales:')} {formatBDT(totalSales)}
                        </span>
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200/70 tabular-nums">
                          <span className="w-2 h-2 rounded-full bg-amber-500" />
                          {tr('ক্রয়মূল্য:', 'COGS:')} {formatBDT(totalCostOfGoods)}
                        </span>
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200/70 tabular-nums">
                          <span className="w-2 h-2 rounded-full bg-rose-500" />
                          {tr('মোট খরচ:', 'Exp:')} {formatBDT(totalExpenses)}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border tabular-nums ${
                            netProfit >= 0
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200/70'
                              : 'bg-rose-50 text-rose-700 border-rose-200/70'
                          }`}
                        >
                          <span
                            className={`w-2 h-2 rounded-full ${
                              netProfit >= 0 ? 'bg-emerald-500' : 'bg-rose-500'
                            }`}
                          />
                          {tr('নিট লাভ:', 'Net:')} {formatBDT(netProfit)}
                        </span>
                      </div>
                    </div>

                    {/* Interactive SVG Spline Area Chart */}
                    <div className="relative pt-2">
                      {chartDays[activeChartIdx] && (
                        <div className="mb-2 flex items-center justify-center">
                          <div className="inline-flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 px-3 py-1 rounded-xl bg-zinc-900 text-white text-[11px] font-mono shadow-sm tabular-nums">
                            <span className="font-sans font-semibold text-indigo-200">
                              {chartDays[activeChartIdx].label}:
                            </span>
                            <span>
                              {tr('বিক্রি', 'Sales')} {formatBDT(chartDays[activeChartIdx].sales)}
                            </span>
                            <span className="text-zinc-500">·</span>
                            <span className="text-amber-300">
                              {tr('ক্রয়', 'COGS')} {formatBDT(chartDays[activeChartIdx].cogs)}
                            </span>
                            <span className="text-zinc-500">·</span>
                            <span className="text-rose-300">
                              {tr('খরচ', 'Exp')} {formatBDT(chartDays[activeChartIdx].expense)}
                            </span>
                            <span className="text-zinc-500">·</span>
                            <span
                              className={
                                chartDays[activeChartIdx].profit >= 0
                                  ? 'text-emerald-300'
                                  : 'text-rose-300'
                              }
                            >
                              {tr('নিট লাভ', 'Net')} {formatBDT(chartDays[activeChartIdx].profit)}
                            </span>
                          </div>
                        </div>
                      )}

                      <svg
                        viewBox={`0 0 ${svgW} ${svgH}`}
                        className="w-full h-44 sm:h-48 overflow-visible"
                        role="img"
                        aria-label={tr('৭ দিনের বিক্রি ও লাভের গ্রাফ', '7-day sales and profit chart')}
                      >
                        <defs>
                          <linearGradient id="dashSalesFill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#6366F1" stopOpacity="0.28" />
                            <stop offset="100%" stopColor="#6366F1" stopOpacity="0.02" />
                          </linearGradient>
                          <linearGradient id="dashProfitFill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#10B981" stopOpacity="0.24" />
                            <stop offset="100%" stopColor="#10B981" stopOpacity="0.02" />
                          </linearGradient>
                        </defs>

                        {/* Horizontal dashed grid lines */}
                        {[0, 0.33, 0.66, 1].map((t) => {
                          const y = padT + t * plotH;
                          return (
                            <line
                              key={t}
                              x1={padL}
                              x2={svgW - padR}
                              y1={y}
                              y2={y}
                              stroke="#E4E4E7"
                              strokeDasharray="4 4"
                              strokeWidth="1"
                            />
                          );
                        })}

                        {/* Vertical highlight guide for active day */}
                        {salesPoints[activeChartIdx] && (
                          <line
                            x1={salesPoints[activeChartIdx].x}
                            x2={salesPoints[activeChartIdx].x}
                            y1={padT}
                            y2={baselineY}
                            stroke="#6366F1"
                            strokeDasharray="3 3"
                            strokeWidth="1.2"
                            opacity="0.5"
                          />
                        )}

                        {/* Area fills */}
                        {salesPaths.areaPath && (
                          <path d={salesPaths.areaPath} fill="url(#dashSalesFill)" />
                        )}
                        {profitPaths.areaPath && (
                          <path d={profitPaths.areaPath} fill="url(#dashProfitFill)" />
                        )}

                        {/* Smooth Spline Lines */}
                        {salesPaths.linePath && (
                          <path
                            d={salesPaths.linePath}
                            fill="none"
                            stroke="#4F46E5"
                            strokeWidth="2.5"
                            strokeLinecap="round"
                          />
                        )}
                        {profitPaths.linePath && (
                          <path
                            d={profitPaths.linePath}
                            fill="none"
                            stroke="#10B981"
                            strokeWidth="2.2"
                            strokeLinecap="round"
                          />
                        )}

                        {/* Interactive Dots & Weekday Labels */}
                        {chartDays.map((day, idx) => {
                          const sp = salesPoints[idx];
                          const pp = profitPoints[idx];
                          const isActive = idx === activeChartIdx;
                          return (
                            <g
                              key={day.dateKey}
                              className="cursor-pointer"
                              onMouseEnter={() => setHoveredChartIdx(idx)}
                              onClick={() => setHoveredChartIdx(idx)}
                            >
                              <rect
                                x={sp.x - 24}
                                y={padT}
                                width={48}
                                height={plotH + 22}
                                fill="transparent"
                              />
                              <circle
                                cx={pp.x}
                                cy={pp.y}
                                r={isActive ? 4.5 : 3}
                                fill="#10B981"
                                stroke="#FFFFFF"
                                strokeWidth="1.5"
                              />
                              <circle
                                cx={sp.x}
                                cy={sp.y}
                                r={isActive ? 5.5 : 3.5}
                                fill="#4F46E5"
                                stroke="#FFFFFF"
                                strokeWidth="2"
                              />
                              <text
                                x={sp.x}
                                y={svgH - 2}
                                textAnchor="middle"
                                className={`text-[11px] ${
                                  isActive ? 'fill-[#4F46E5] font-bold' : 'fill-zinc-500 font-medium'
                                }`}
                              >
                                {day.label}
                              </text>
                            </g>
                          );
                        })}
                      </svg>
                    </div>

                    {/* Footer Financial Summary Cards */}
                    <div className="pt-3.5 border-t border-zinc-100 grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3 w-full">
                      <div className="rounded-xl p-2.5 sm:p-3 bg-indigo-50/70 border border-indigo-200/75 flex items-center gap-2.5 min-w-0">
                        <span className="w-8 h-8 rounded-full border-2 border-[#4F46E5] bg-white text-[#4F46E5] font-mono text-[10px] font-bold flex items-center justify-center shrink-0">
                          {ringPercentages.salesPct}%
                        </span>
                        <div className="min-w-0">
                          <p className="font-mono text-xs sm:text-[13px] font-bold text-zinc-900 tabular-nums truncate">
                            {formatBDT(totalSales)}
                          </p>
                          <p className="text-[11px] text-zinc-600 truncate">
                            {tr('মোট বিক্রি', 'Total Sales')}
                          </p>
                        </div>
                      </div>

                      <div className="rounded-xl p-2.5 sm:p-3 bg-amber-50/70 border border-amber-200/75 flex items-center gap-2.5 min-w-0">
                        <span className="w-8 h-8 rounded-full border-2 border-amber-500 bg-white text-amber-700 font-mono text-[10px] font-bold flex items-center justify-center shrink-0">
                          {ringPercentages.cogsPct}%
                        </span>
                        <div className="min-w-0">
                          <p className="font-mono text-xs sm:text-[13px] font-bold text-amber-700 tabular-nums truncate">
                            {formatBDT(totalCostOfGoods)}
                          </p>
                          <p className="text-[11px] text-zinc-600 truncate">
                            {tr('পণ্যের ক্রয়মূল্য', 'Product COGS')}
                          </p>
                        </div>
                      </div>

                      <div className="rounded-xl p-2.5 sm:p-3 bg-rose-50/70 border border-rose-200/75 flex items-center gap-2.5 min-w-0">
                        <span className="w-8 h-8 rounded-full border-2 border-rose-500 bg-white text-rose-600 font-mono text-[10px] font-bold flex items-center justify-center shrink-0">
                          {ringPercentages.expPct}%
                        </span>
                        <div className="min-w-0">
                          <p className="font-mono text-xs sm:text-[13px] font-bold text-rose-600 tabular-nums truncate">
                            {formatBDT(totalExpenses)}
                          </p>
                          <p className="text-[11px] text-zinc-600 truncate">
                            {tr('মোট খরচ', 'Expenses')}
                          </p>
                        </div>
                      </div>

                      <div
                        className={`rounded-xl p-2.5 sm:p-3 border flex items-center gap-2.5 min-w-0 ${
                          netProfit >= 0
                            ? 'bg-emerald-50/70 border-emerald-200/75'
                            : 'bg-rose-50/70 border-rose-200/75'
                        }`}
                      >
                        <span
                          className={`w-8 h-8 rounded-full border-2 bg-white font-mono text-[10px] font-bold flex items-center justify-center shrink-0 ${
                            netProfit >= 0
                              ? 'border-emerald-500 text-emerald-700'
                              : 'border-rose-500 text-rose-600'
                          }`}
                        >
                          {ringPercentages.profitPct}%
                        </span>
                        <div className="min-w-0">
                          <p
                            className={`font-mono text-xs sm:text-[13px] font-bold tabular-nums truncate ${
                              netProfit >= 0 ? 'text-emerald-700' : 'text-rose-600'
                            }`}
                          >
                            {formatBDT(netProfit)}
                          </p>
                          <p className="text-[11px] text-zinc-600 truncate">
                            {tr('নিট লাভ', 'Net Profit')}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Right Column: Business KPIs + Top Selling Products */}
                  <div className="xl:col-span-5 flex flex-col gap-5">
                    {/* Business Performance (KPIs) */}
                    <div className="bg-white border border-zinc-200 rounded-2xl p-5 space-y-3.5">
                      <h2 className="font-display text-base font-bold text-zinc-900">
                        {tr('বিজনেস পারফরম্যান্স (KPIs)', 'Business Performance (KPIs)')}
                      </h2>

                      <div className="p-3.5 rounded-xl bg-gradient-to-r from-[#F8F9FF] to-[#EEF2FF]/70 border border-indigo-200/70 flex items-center justify-between gap-3">
                        <div>
                          <p className="text-xs text-zinc-600">
                            {tr('লাভের হার (Margin Rate)', 'Profit Margin Rate')}
                          </p>
                          <p className="font-mono text-2xl font-bold text-[#4F46E5] tabular-nums mt-0.5">
                            {marginRate}%
                          </p>
                        </div>
                        <div className="flex flex-col items-end gap-1.5">
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-700">
                            {marginRate >= 20
                              ? tr('চমৎকার পারফরম্যান্স', 'Strong Margin')
                              : tr('স্বাভাবিক হার', 'Active Margin')}
                          </span>
                          <svg viewBox="0 0 48 16" className="w-12 h-4 text-emerald-600 fill-none stroke-current" strokeWidth="2" strokeLinecap="round">
                            <path d="M2 13 L13 9 L23 11 L35 5 L46 2" />
                          </svg>
                        </div>
                      </div>

                      <div className="p-3.5 rounded-xl bg-gradient-to-r from-[#FFFDF5] to-[#FEF3C7]/55 border border-amber-200/80 flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <p className="text-xs text-zinc-600">
                            {tr('রি-অর্ডার অ্যালার্ট (কম স্টক)', 'Reorder Alert (Low Stock)')}
                          </p>
                          <p className="font-mono text-xl font-bold text-amber-700 tabular-nums mt-0.5">
                            {lowStockCount} {tr('টি SKU', 'SKUs')}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setNotifTab('stock');
                            setNotifModalOpen(true);
                          }}
                          className="min-h-[34px] px-3 py-1.5 rounded-xl bg-amber-100 hover:bg-amber-200/80 text-amber-900 text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                        >
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                          <span>{tr('দ্রুত স্টক রিভিউ করুন', 'Review Low Stock')}</span>
                        </button>
                      </div>

                      {((overview?.totalDamagedPairs ?? 0) > 0 ||
                        (overview?.totalReturnedPairs ?? 0) > 0) && (
                        <button
                          type="button"
                          onClick={() => selectSection('orders-manage')}
                          className="w-full text-left flex items-center justify-between p-3.5 rounded-xl bg-rose-50/75 border border-rose-200 hover:border-rose-300 transition-colors cursor-pointer"
                        >
                          <div>
                            <p className="text-xs text-rose-700 font-medium">
                              {tr('রিটার্ন ও ড্যামেজ স্টক', 'Returns & Damaged Stock')}
                            </p>
                            <p className="font-mono text-sm font-bold text-rose-700 tabular-nums mt-0.5">
                              {overview?.totalReturnedPairs ?? 0} {tr('রিটার্ন', 'returned')} ·{' '}
                              {overview?.totalDamagedPairs ?? 0} {tr('ড্যামেজ', 'damaged')}
                            </p>
                          </div>
                          <RotateCcw className="w-5 h-5 text-rose-600 shrink-0" />
                        </button>
                      )}
                    </div>

                    {/* Top Selling Products */}
                    <div className="bg-white border border-zinc-200 rounded-2xl p-5 space-y-3.5 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="font-display text-base font-bold text-zinc-900">
                          {tr('সেরা বিক্রিত জুতা (Top Selling)', 'Top Selling Footwear')}
                        </h2>
                        <button
                          type="button"
                          onClick={() => selectSection('orders-manage')}
                          className="text-xs font-semibold text-[#4F46E5] hover:underline cursor-pointer"
                        >
                          {tr('রিপোর্ট', 'Orders')}
                        </button>
                      </div>

                      {topSellingProducts.length === 0 ? (
                        <div className="py-6 text-center text-xs text-zinc-500">
                          {tr('এখনো পর্যাপ্ত বিক্রির তথ্য নেই।', 'Not enough order data yet.')}
                        </div>
                      ) : (
                        <div className="space-y-3">
                          {topSellingProducts.map((item, idx) => {
                            const barColors = [
                              'from-[#4F46E5] to-[#7C3AED]',
                              'from-[#0284C7] to-[#4F46E5]',
                              'from-[#10B981] to-[#059669]',
                            ];
                            return (
                              <div key={item.title} className="space-y-1.5">
                                <div className="flex items-center justify-between gap-2.5">
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    {item.imageUrl ? (
                                      <img
                                        src={item.imageUrl}
                                        alt={item.title}
                                        referrerPolicy="no-referrer"
                                        className="w-8 h-8 rounded-lg object-cover border border-zinc-200 shrink-0"
                                      />
                                    ) : (
                                      <span className="w-8 h-8 rounded-lg bg-[#EEF0FF] text-[#4F46E5] flex items-center justify-center shrink-0">
                                        <ShoppingBag className="w-4 h-4" />
                                      </span>
                                    )}
                                    <span className="text-xs font-semibold text-zinc-900 truncate">
                                      {item.title}
                                    </span>
                                  </div>
                                  <span className="text-xs font-mono text-zinc-600 shrink-0 tabular-nums">
                                    {tr('বিক্রি:', 'Sold:')} {item.qty} {tr('জোড়া', 'pairs')}
                                  </span>
                                </div>
                                <div className="flex items-center gap-2.5">
                                  <div className="flex-1 h-2 rounded-full bg-zinc-100 overflow-hidden">
                                    <div
                                      className={`h-full rounded-full bg-gradient-to-r ${barColors[idx % barColors.length]}`}
                                      style={{ width: `${item.sharePct}%` }}
                                    />
                                  </div>
                                  <span className="font-mono text-[11px] font-semibold text-zinc-700 tabular-nums w-9 text-right">
                                    {item.sharePct}%
                                  </span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Bottom: Live Inventory Snapshot with Quick Filter Pills */}
                <div className="bg-white border border-zinc-200 rounded-2xl p-4 sm:p-6 space-y-4">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div>
                      <h2 className="font-display text-lg font-bold text-zinc-900">
                        {tr('আপনার স্টকের তালিকা', 'Your Stock List')}
                      </h2>
                      <p className="text-xs text-zinc-500">
                        {tr('স্টকের পরিমাণ, সাইজ ও মূল্য তালিকা', 'Live stock levels, sizes, and pricing overview')}
                      </p>
                    </div>

                    <div className="relative flex items-center justify-between gap-2 min-h-[38px] pr-11">
                      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 min-w-0">
                        <button
                          type="button"
                          onClick={() => setDashStockFilter('ALL')}
                          className={`min-h-[34px] px-3 py-1 rounded-full text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                            dashStockFilter === 'ALL'
                              ? 'bg-[#EEF0FF] text-[#4F46E5] border border-indigo-200'
                              : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'
                          }`}
                        >
                          {tr('সব পণ্য', 'All')} ({inventory.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => setDashStockFilter('LOW')}
                          className={`min-h-[34px] px-3 py-1 rounded-full text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                            dashStockFilter === 'LOW'
                              ? 'bg-amber-100 text-amber-800 border border-amber-300'
                              : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'
                          }`}
                        >
                          {tr('কম স্টক', 'Low Stock')} ({lowStockCount})
                        </button>
                        <button
                          type="button"
                          onClick={() => setDashStockFilter('OK')}
                          className={`min-h-[34px] px-3 py-1 rounded-full text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                            dashStockFilter === 'OK'
                              ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                              : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'
                          }`}
                        >
                          {tr('পর্যাপ্ত স্টক', 'Healthy')} ({okStockCount})
                        </button>
                      </div>

                      <ExpandableSearch
                        value={stockSearch}
                        onChange={setStockSearch}
                        placeholder={tr('নাম বা SKU লিখে খুঁজুন...', 'Search name or SKU...')}
                        expandedWidthClass="w-full sm:w-64 lg:w-72"
                      />
                    </div>
                  </div>

                  {/* Mobile Cards */}
                  <div className="md:hidden divide-y divide-zinc-100 rounded-xl overflow-hidden border border-zinc-100">
                    {dashboardStockPreview.slice(0, 12).map((row) => (
                      <div
                        key={row.id}
                        className={`py-3 px-2.5 space-y-2 transition-colors ${
                          row.availableQty <= 0
                            ? 'bg-rose-50/85'
                            : row.isLowStock
                            ? 'bg-amber-50/75'
                            : 'bg-white'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            {row.imageUrl ? (
                              <img
                                src={row.imageUrl}
                                alt={row.productTitle}
                                referrerPolicy="no-referrer"
                                className="w-10 h-10 rounded-lg object-cover border border-zinc-200 shrink-0"
                              />
                            ) : (
                              <span className="w-10 h-10 rounded-lg bg-zinc-100 flex items-center justify-center shrink-0">
                                <Boxes className="w-4 h-4 text-zinc-400" />
                              </span>
                            )}
                            <div className="min-w-0">
                              <p className="font-medium text-sm text-zinc-900 truncate">
                                {row.productTitle}
                              </p>
                              <p className="text-xs text-zinc-500 font-mono truncate">
                                {row.sku}
                                {!isUnsizedValue(row.size)
                                  ? ` · ${tr('সাইজ', 'Size')} ${row.size}`
                                  : ''}{' '}
                                ({row.color})
                              </p>
                            </div>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded-full font-mono text-[11px] font-bold shrink-0 whitespace-nowrap ${
                              row.availableQty <= 0
                                ? 'bg-rose-100/80 text-rose-700'
                                : row.isLowStock
                                ? 'bg-amber-100/80 text-amber-800'
                                : 'bg-emerald-50 text-emerald-700'
                            }`}
                          >
                            {row.availableQty} {tr('জোড়া', 'pairs')}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2 text-xs font-mono text-zinc-600 whitespace-nowrap pt-0.5">
                          <span>
                            {tr('খুচরা', 'Retail')}:{' '}
                            <strong className="font-semibold text-zinc-900">
                              {formatBDT(row.retailPrice)}
                            </strong>
                          </span>
                          <span>
                            {tr('পাইকারি', 'Wholesale')}:{' '}
                            <strong className="font-semibold text-zinc-800">
                              {formatBDT(row.wholesalePrice)}
                            </strong>
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Desktop Table */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="border-b border-zinc-200 text-xs text-zinc-500">
                          <th className="py-2.5 px-3 font-medium">
                            {tr('পণ্য ও সাইজ', 'Product & Size')}
                          </th>
                          <th className="py-2.5 px-3 font-medium">SKU</th>
                          <th className="py-2.5 px-3 font-medium text-right">
                            {tr('খুচরা মূল্য', 'Retail')}
                          </th>
                          <th className="py-2.5 px-3 font-medium text-right">
                            {tr('পাইকারি', 'Wholesale')}
                          </th>
                          <th className="py-2.5 px-3 font-medium text-right">
                            {tr('স্টক স্ট্যাটাস', 'Stock Status')}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-100">
                        {dashboardStockPreview.slice(0, 12).map((row) => (
                          <tr
                            key={row.id}
                            className={`transition-colors ${
                              row.availableQty <= 0
                                ? 'bg-rose-50/85 hover:bg-rose-100/70'
                                : row.isLowStock
                                ? 'bg-amber-50/75 hover:bg-amber-100/65'
                                : 'hover:bg-zinc-50/80'
                            }`}
                          >
                            <td className="py-2.5 px-3">
                              <div className="flex items-center gap-3">
                                {row.imageUrl ? (
                                  <img
                                    src={row.imageUrl}
                                    alt={row.productTitle}
                                    referrerPolicy="no-referrer"
                                    className="w-9 h-9 rounded-lg object-cover border border-zinc-200 shrink-0"
                                  />
                                ) : (
                                  <span className="w-9 h-9 rounded-lg bg-zinc-100 flex items-center justify-center shrink-0">
                                    <Boxes className="w-4 h-4 text-zinc-400" />
                                  </span>
                                )}
                                <div className="min-w-0">
                                  <p className="font-semibold text-zinc-900 truncate">
                                    {row.productTitle}
                                  </p>
                                  <p className="text-[11px] text-zinc-500">
                                    {!isUnsizedValue(row.size)
                                      ? `${tr('সাইজ', 'Size')} ${row.size} · `
                                      : ''}
                                    {row.color}
                                  </p>
                                </div>
                              </div>
                            </td>
                            <td className="py-2.5 px-3 font-mono text-xs text-zinc-600">
                              {row.sku}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-semibold text-zinc-900 tabular-nums">
                              {formatBDT(row.retailPrice)}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums text-zinc-600">
                              {formatBDT(row.wholesalePrice)}
                            </td>
                            <td className="py-2.5 px-3 text-right">
                              <span
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold tabular-nums whitespace-nowrap ${
                                  row.availableQty <= 0
                                    ? 'bg-rose-100/80 text-rose-700 border border-rose-200'
                                    : row.isLowStock
                                    ? 'bg-amber-100/80 text-amber-800 border border-amber-200'
                                    : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                }`}
                              >
                                <span
                                  className={`w-1.5 h-1.5 rounded-full ${
                                    row.availableQty <= 0
                                      ? 'bg-rose-500'
                                      : row.isLowStock
                                      ? 'bg-amber-500'
                                      : 'bg-emerald-500'
                                  }`}
                                />
                                {row.availableQty} {tr('জোড়া', 'pairs')}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* ================= 2. ADD PRODUCT ================= */}
          {section === 'add-product' && canAccessSection('add-product') && isAddProductPageVisible && (
            <div className="w-full space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h1 className="font-display text-xl sm:text-2xl font-bold text-zinc-900">
                    {tr('নতুন জুতা / পণ্য যোগ করুন', 'Add New Shoe / Product')}
                  </h1>
                  <p className="text-xs sm:text-sm text-zinc-500 mt-0.5">
                    {tr(
                      'মডেল, মূল্য, সাপ্লায়ার, সাইজ অনুযায়ী স্টক ও ফরম্যাটেড বিবরণ দিয়ে নতুন পণ্য পাবলিশ করুন।',
                      'Publish a new product with pricing, supplier info, size-wise stock, and formatted description.'
                    )}
                  </p>
                </div>
              </div>

              <form
                onSubmit={handleCreateProduct}
                className="bg-white border border-zinc-200 rounded-2xl p-5 sm:p-7 space-y-6"
              >
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 xl:gap-8 items-start">
                  {/* Left Column: Core Product Details, Pricing, Supplier & Rich Text Description */}
                  <div className="xl:col-span-7 space-y-5">
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 mb-1">
                        {tr('জুতার নাম / মডেল', 'Shoe Name / Model')}
                      </label>
                      <input
                        type="text"
                        required
                        value={npTitle}
                        onChange={(e) => setNpTitle(e.target.value)}
                        placeholder={tr(
                          'যেমন: LM Classic Leather Derby',
                          'e.g. LM Classic Leather Derby'
                        )}
                        className="w-full px-3.5 py-2.5 text-sm border border-zinc-200 rounded-xl focus:outline-none focus:border-[#4F46E5]"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-zinc-700 mb-1">
                          {tr('ক্যাটাগরি (জেন্ডার)', 'Category (Gender)')}
                        </label>
                        <select
                          value={npGender}
                          onChange={(e) => setNpGender(e.target.value)}
                          className="w-full px-3.5 py-2.5 text-sm border border-zinc-200 rounded-xl bg-white"
                        >
                          <option value="MEN">MEN</option>
                          <option value="WOMEN">WOMEN</option>
                          <option value="KIDS">KIDS</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-zinc-700 mb-1">
                          {tr('ধরন', 'Type / Style')}
                        </label>
                        <input
                          type="text"
                          required
                          value={npCategory}
                          placeholder={tr(
                            'যেমন: Formal / Loafer / Sneaker',
                            'e.g. Formal / Loafer / Sneaker'
                          )}
                          onChange={(e) => setNpCategory(e.target.value)}
                          className="w-full px-3.5 py-2.5 text-sm border border-zinc-200 rounded-xl focus:outline-none focus:border-[#4F46E5]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-zinc-700 mb-1">
                          {tr('রং', 'Color')}
                        </label>
                        <input
                          type="text"
                          required
                          value={npColor}
                          placeholder={tr(
                            'যেমন: Black / Tan / White',
                            'e.g. Black / Tan / White'
                          )}
                          onChange={(e) => setNpColor(e.target.value)}
                          className="w-full px-3.5 py-2.5 text-sm border border-zinc-200 rounded-xl focus:outline-none focus:border-[#4F46E5]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-zinc-700 mb-1">
                          {tr('ক্রয় মূল্য (৳)', 'Purchase / Cost Price (৳)')}
                        </label>
                        <input
                          type="number"
                          min={0}
                          required
                          value={npCostPrice === 0 ? '' : npCostPrice}
                          placeholder={tr('যেমন: 2400', 'e.g. 2400')}
                          onChange={(e) =>
                            setNpCostPrice(Math.max(0, Number(e.target.value || 0)))
                          }
                          className="w-full px-3.5 py-2.5 text-sm font-mono border border-zinc-200 rounded-xl focus:outline-none focus:border-[#4F46E5]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-zinc-700 mb-1">
                          {tr('খুচরা মূল্য (৳)', 'Retail Price (৳)')}
                        </label>
                        <input
                          type="number"
                          min={0}
                          required
                          value={npRetail === 0 ? '' : npRetail}
                          placeholder={tr('যেমন: 4490', 'e.g. 4490')}
                          onChange={(e) =>
                            setNpRetail(Math.max(0, Number(e.target.value || 0)))
                          }
                          className="w-full px-3.5 py-2.5 text-sm font-mono border border-zinc-200 rounded-xl focus:outline-none focus:border-[#4F46E5]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-zinc-700 mb-1">
                          {tr('পাইকারি মূল্য (৳)', 'Wholesale Price (৳)')}
                        </label>
                        <input
                          type="number"
                          min={0}
                          required
                          value={npWholesale === 0 ? '' : npWholesale}
                          placeholder={tr('যেমন: 3100', 'e.g. 3100')}
                          onChange={(e) =>
                            setNpWholesale(Math.max(0, Number(e.target.value || 0)))
                          }
                          className="w-full px-3.5 py-2.5 text-sm font-mono border border-zinc-200 rounded-xl focus:outline-none focus:border-[#4F46E5]"
                        />
                      </div>
                    </div>

                    {/* Supplier Name with Auto-Suggest + Paid Amount */}
                    <div
                      className={`grid grid-cols-1 gap-4 ${
                        npSupplierName.trim() !== '' ? 'md:grid-cols-2' : ''
                      }`}
                    >
                      <div className="relative">
                        <label className="block text-xs font-medium text-zinc-700 mb-1">
                          {tr('সাপ্লায়ারের নাম (Supplier Name)', 'Supplier Name')}
                        </label>
                        <div className="relative">
                          <Truck className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type="text"
                            value={npSupplierName}
                            onFocus={() => setNpSupplierDropdownOpen(true)}
                            onBlur={() =>
                              setTimeout(() => setNpSupplierDropdownOpen(false), 150)
                            }
                            onChange={(e) => {
                              setNpSupplierName(e.target.value);
                              setNpSupplierId(null);
                              setNpSupplierDropdownOpen(true);
                            }}
                            placeholder={tr(
                              'সাপ্লায়ারের নাম লিখুন (যেমন: Apex Tannery)...',
                              'Type supplier name (e.g. Apex Tannery)...'
                            )}
                            className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 text-sm border border-zinc-200 rounded-xl focus:outline-none focus:border-[#4F46E5]"
                          />
                        </div>
                        {npSupplierDropdownOpen &&
                          (supplierSuggestions.length > 0 || npSupplierName.trim() !== '') && (
                            <div className="absolute z-20 mt-1 w-full bg-white border border-zinc-200 rounded-xl shadow-lg divide-y divide-zinc-100 max-h-56 overflow-y-auto">
                              {supplierSuggestions.map((sup) => (
                                <button
                                  key={sup.id}
                                  type="button"
                                  onMouseDown={(e) => {
                                    e.preventDefault();
                                    setNpSupplierName(sup.name);
                                    setNpSupplierId(sup.id);
                                    setNpSupplierDropdownOpen(false);
                                  }}
                                  className="w-full px-4 py-2.5 text-left flex items-center justify-between hover:bg-[#EEF0FF]/60 cursor-pointer text-sm"
                                >
                                  <div>
                                    <span className="font-semibold text-zinc-900">
                                      {sup.name}
                                    </span>
                                    {sup.companyName && (
                                      <span className="text-xs text-zinc-500 ml-2">
                                        ({sup.companyName})
                                      </span>
                                    )}
                                  </div>
                                  {sup.phone && (
                                    <span className="text-xs font-mono text-zinc-500">
                                      {sup.phone}
                                    </span>
                                  )}
                                </button>
                              ))}
                              {npSupplierName.trim() &&
                                !suppliersList.some(
                                  (s) =>
                                    s.name.toLowerCase() ===
                                    npSupplierName.trim().toLowerCase()
                                ) && (
                                  <div className="px-4 py-2 text-xs text-zinc-500 bg-zinc-50">
                                    {tr(
                                      'নতুন সাপ্লায়ার হিসেবে সেভ হবে:',
                                      'Will save as new supplier:'
                                    )}{' '}
                                    <strong className="text-[#4F46E5]">
                                      {npSupplierName.trim()}
                                    </strong>
                                  </div>
                                )}
                            </div>
                          )}
                      </div>

                      {npSupplierName.trim() !== '' && (() => {
                        const matchedSupDue =
                          (npSupplierId
                            ? supplierSummaries.find((s) => s.id === npSupplierId)?.dueAmount
                            : supplierSummaries.find(
                                (s) =>
                                  s.name.trim().toLowerCase() ===
                                  npSupplierName.trim().toLowerCase()
                              )?.dueAmount) ?? 0;
                        return (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label className="block text-xs font-medium text-zinc-700 mb-1">
                                {tr('পূর্বের বকেয়া (৳)', 'Previous Due (৳)')}
                              </label>
                              <div
                                className={`w-full min-h-[44px] px-3.5 py-2.5 flex items-center text-sm font-mono font-bold rounded-xl border ${
                                  matchedSupDue > 0
                                    ? 'bg-amber-50 border-amber-200 text-amber-800'
                                    : 'bg-zinc-50 border-zinc-200 text-zinc-500'
                                }`}
                              >
                                {formatBDT(matchedSupDue)}
                              </div>
                            </div>
                            <div>
                              <label className="block text-xs font-medium text-zinc-700 mb-1">
                                {tr(
                                  'নগদ পরিশোধ (৳) — ফাঁকা রাখলে বকেয়া',
                                  'Cash Paid (৳) — blank = full due'
                                )}
                              </label>
                              <input
                                type="number"
                                min={0}
                                value={npSupplierPaidAmount}
                                placeholder="0"
                                onChange={(e) => setNpSupplierPaidAmount(e.target.value)}
                                className="w-full min-h-[44px] px-3.5 py-2.5 text-sm font-mono border border-zinc-200 rounded-xl focus:outline-none focus:border-[#4F46E5]"
                              />
                            </div>
                          </div>
                        );
                      })()}
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                        {tr('বিবরণ (টেক্সট এডিটর)', 'Description (Rich Text Editor)')}
                      </label>
                      <RichTextEditor
                        value={npDesc}
                        onChange={setNpDesc}
                        placeholder={tr(
                          'জুতার চামড়া, সোল ও আরাম সম্পর্কে বিস্তারিত বিবরণ লিখুন...',
                          'Write a detailed description of leather, sole, and comfort...'
                        )}
                      />
                    </div>
                  </div>

                  {/* Right Column: Studio Image Preview & 5 Size/Stock Slots */}
                  <div className="xl:col-span-5 space-y-5">
                    <div className="bg-zinc-50 border border-zinc-200 rounded-2xl p-4 space-y-3">
                      <div>
                        <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                          {tr('স্টুডিও ছবি নির্বাচন করুন', 'Select Studio Image')}
                        </label>
                        <select
                          value={npImage}
                          onChange={(e) => setNpImage(e.target.value)}
                          className="w-full px-3.5 py-2.5 text-sm border border-zinc-200 rounded-xl bg-white"
                        >
                          {STUDIO_IMAGE_PRESETS.map((p) => (
                            <option key={p.url} value={p.url}>
                              {p.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="h-44 w-full rounded-xl overflow-hidden bg-white border border-zinc-200 flex items-center justify-center">
                        <img
                          src={npImage}
                          alt={npTitle || 'Product Preview'}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    </div>

                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label className="block text-xs font-medium text-zinc-700">
                          {tr(
                            'সাইজ ও শুরুর স্টক (৫টি ঘর — ১টি বাধ্যতামূলক)',
                            'Sizes & Stock (5 slots — min 1 required)'
                          )}
                        </label>
                        <span className="text-[11px] font-mono text-zinc-500">
                          {tr('সক্রিয়:', 'Active:')}{' '}
                          <strong className="text-[#4F46E5]">
                            {
                              npSizeRows.filter(
                                (r) =>
                                  r.size.trim() !== '' &&
                                  Math.trunc(Number(r.stockQty || 0)) > 0
                              ).length
                            }
                            /5
                          </strong>
                        </span>
                      </div>

                      <div className="bg-zinc-50 border border-zinc-200 rounded-2xl p-3.5 space-y-2.5">
                        <div className="hidden sm:grid grid-cols-12 gap-2.5 text-[11px] font-medium text-zinc-500 px-1">
                          <span className="col-span-3">{tr('বক্স', 'Slot')}</span>
                          <span className="col-span-4">{tr('সাইজ', 'Size')}</span>
                          <span className="col-span-5">{tr('পরিমাণ (জোড়া)', 'Qty (Pairs)')}</span>
                        </div>

                        {npSizeRows.map((row, idx) => {
                          const sizePlaceholder = ['39', '40', '41', '42', '43'][idx] || '40';
                          const numericQty = row.stockQty.trim() === ''
                            ? 0
                            : Math.max(0, Math.trunc(Number(row.stockQty) || 0));

                          return (
                            <div
                              key={idx}
                              className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center bg-white border border-zinc-200 rounded-xl p-2.5 sm:px-3 sm:py-2"
                            >
                              <div className="sm:col-span-3 flex items-center justify-between sm:justify-start gap-1.5">
                                <span className="text-xs font-mono font-semibold text-zinc-600">
                                  {tr(`সাইজ #${idx + 1}`, `Slot #${idx + 1}`)}
                                </span>
                                <span className="sm:hidden text-[10px] text-zinc-400">
                                  {tr('ঐচ্ছিক (অন্তত ১টি)', 'Optional (min 1)')}
                                </span>
                              </div>

                              <div className="sm:col-span-4">
                                <input
                                  type="text"
                                  value={row.size}
                                  placeholder={sizePlaceholder}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setNpSizeError(null);
                                    setNpSizeRows((prev) =>
                                      prev.map((item, i) =>
                                        i === idx ? { ...item, size: val } : item
                                      )
                                    );
                                  }}
                                  className="w-full min-h-[40px] px-3 py-1.5 text-sm font-mono border border-zinc-200 rounded-lg focus:outline-none focus:border-[#4F46E5]"
                                />
                              </div>

                              <div className="sm:col-span-5">
                                <div className="flex items-center border border-zinc-200 rounded-lg overflow-hidden bg-white">
                                  <button
                                    type="button"
                                    aria-label={tr('পরিমাণ কমান', 'Decrease quantity')}
                                    onClick={() => {
                                      const nextVal = Math.max(0, numericQty - 1);
                                      setNpSizeError(null);
                                      setNpSizeRows((prev) =>
                                        prev.map((item, i) =>
                                          i === idx
                                            ? {
                                                ...item,
                                                stockQty: nextVal === 0 ? '' : String(nextVal),
                                              }
                                            : item
                                        )
                                      );
                                    }}
                                    className="w-9 h-[40px] flex items-center justify-center text-zinc-600 hover:bg-zinc-100 cursor-pointer shrink-0"
                                  >
                                    <Minus className="w-3.5 h-3.5" />
                                  </button>
                                  <input
                                    type="number"
                                    min={0}
                                    value={row.stockQty}
                                    placeholder="0"
                                    onChange={(e) => {
                                      const raw = e.target.value;
                                      setNpSizeError(null);
                                      setNpSizeRows((prev) =>
                                        prev.map((item, i) =>
                                          i === idx ? { ...item, stockQty: raw } : item
                                        )
                                      );
                                    }}
                                    className="w-full h-[40px] text-center font-mono text-sm font-semibold border-x border-zinc-200 focus:outline-none"
                                  />
                                  <button
                                    type="button"
                                    aria-label={tr('পরিমাণ বাড়ান', 'Increase quantity')}
                                    onClick={() => {
                                      const nextVal = numericQty + 1;
                                      setNpSizeError(null);
                                      setNpSizeRows((prev) =>
                                        prev.map((item, i) =>
                                          i === idx
                                            ? { ...item, stockQty: String(nextVal) }
                                            : item
                                        )
                                      );
                                    }}
                                    className="w-9 h-[40px] flex items-center justify-center text-zinc-600 hover:bg-zinc-100 cursor-pointer shrink-0"
                                  >
                                    <Plus className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {npSizeError && (
                        <p className="text-xs font-medium text-rose-600 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5">
                          {npSizeError}
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                <div className="pt-4 border-t border-zinc-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="text-xs text-zinc-500">
                    {tr('মোট শুরুর স্টক:', 'Total initial stock:')}{' '}
                    <strong className="font-mono text-zinc-900">
                      {npSizeRows.reduce(
                        (sum, r) =>
                          r.size.trim() !== ''
                            ? sum + Math.max(0, Math.trunc(Number(r.stockQty) || 0))
                            : sum,
                        0
                      )}{' '}
                      {tr('জোড়া', 'pairs')}
                    </strong>
                  </div>

                  <button
                    type="submit"
                    className="inline-flex items-center justify-center gap-2 px-7 py-3 text-sm font-semibold text-white bg-[#4F46E5] hover:bg-[#4338CA] rounded-xl cursor-pointer shadow-sm"
                  >
                    <PackagePlus className="w-4 h-4" />
                    {tr('পণ্য ও স্টক পাবলিশ করুন', 'Publish Product & Stock')}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* ================= 3. INVENTORY LIST ================= */}
          {section === 'inventory' && (
            <div className="space-y-5 sm:space-y-6">
              <div className="relative flex items-center justify-between gap-3 min-h-[40px]">
                <h1 className="font-display text-xl sm:text-2xl font-bold text-zinc-900 truncate pr-11 sm:pr-0">
                  {tr('ইনভেন্টরি লিস্ট', 'Inventory List')}
                </h1>
                <div className="flex items-center gap-2.5 shrink-0">
                  <div className="relative w-9 h-9 sm:h-[38px]">
                    <ExpandableSearch
                      value={stockSearch}
                      onChange={setStockSearch}
                      placeholder={tr('মডেল বা SKU খুঁজুন...', 'Search model or SKU...')}
                      expandedWidthClass="w-[calc(100vw-2.25rem)] max-w-[340px] sm:w-72 lg:w-80"
                    />
                  </div>
                  {canManageAllOps && (
                    <button
                      type="button"
                      onClick={() =>
                        selectSection(
                          isAddProductPageVisible ? 'add-product' : 'supplier-purchase'
                        )
                      }
                      className="hidden sm:inline-flex items-center justify-center min-h-[38px] px-4 py-2 text-xs font-semibold text-white bg-[#4F46E5] hover:bg-[#4338CA] rounded-xl cursor-pointer whitespace-nowrap shrink-0"
                    >
                      {tr('+ নতুন পণ্য', '+ New Product')}
                    </button>
                  )}
                </div>
              </div>

              <div className="bg-white border border-zinc-200 rounded-2xl overflow-hidden">
                {/* Mobile Cards */}
                <div className="md:hidden divide-y divide-zinc-100">
                  {filteredInventory.map((row) => {
                    const canDeleteZeroStockRow =
                      canDelete &&
                      row.stockQty === 0 &&
                      row.reservedQty === 0 &&
                      (row.quotationQty || 0) === 0;
                    return (
                      <div key={row.id} className="p-4 space-y-2.5">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="font-mono text-[11px] text-zinc-400">
                              {formatDatePart(row.productCreatedAt)}
                            </p>
                            <p className="font-semibold text-sm text-zinc-900">
                              {row.productTitle}
                            </p>
                            <p className="text-xs text-zinc-500">
                              {row.gender} · {row.category} · {row.color}
                            </p>
                            <p className="font-mono text-xs text-zinc-500 mt-0.5">
                              {tr('বিক্রয়', 'Sold')}:{' '}
                              <span className="font-semibold text-zinc-700">
                                {row.soldQty ?? 0} {tr('জোড়া', 'pairs')}
                              </span>
                              {(row.quotationQty || 0) > 0 && (
                                <>
                                  {' '}
                                  · {tr('কোটেশন স্টক', 'Quotation')}:{' '}
                                  <span className="font-semibold text-amber-600">
                                    {row.quotationQty}
                                  </span>
                                </>
                              )}
                            </p>
                          </div>
                          <div className="text-right shrink-0">
                            <span
                              className={`font-mono text-sm font-bold block ${
                                row.isLowStock ? 'text-rose-600' : 'text-emerald-700'
                              }`}
                            >
                              {row.availableQty} {tr('জোড়া', 'pairs')}
                            </span>
                            {(row.damagedQty || 0) > 0 && (
                              <span className="inline-block mt-0.5 px-1.5 py-0.5 text-[10px] font-mono font-semibold text-rose-700 bg-rose-50 rounded">
                                {tr('ড্যামেজ:', 'Damaged:')} {row.damagedQty}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center justify-between gap-2 pt-1">
                          <div className="text-xs font-mono text-zinc-600 space-y-0.5">
                            {canSeeCostPrice && (
                              <p>
                                {tr('ক্রয়', 'Cost')}:{' '}
                                <span className="font-semibold text-zinc-800">
                                  {formatBDT(row.costPrice || 0)}
                                </span>
                              </p>
                            )}
                            <p>
                              {tr('খুচরা', 'Retail')}:{' '}
                              <span className="font-semibold text-zinc-900">
                                {formatBDT(row.retailPrice)}
                              </span>
                            </p>
                            <p>
                              {tr('পাইকারি', 'Wholesale')}:{' '}
                              <span className="font-semibold text-zinc-800">
                                {formatBDT(row.wholesalePrice)}
                              </span>
                            </p>
                          </div>
                          {canManageAllOps && (
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  setAdjustRow(row);
                                  setAdjustDelta(20);
                                }}
                                title={tr('স্টক আপডেট করুন', 'Update Stock')}
                                aria-label={tr('স্টক আপডেট করুন', 'Update Stock')}
                                className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center text-[#4F46E5] bg-[#EEF0FF] hover:bg-[#dfe2ff] rounded-lg cursor-pointer transition-colors"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              {canDeleteZeroStockRow && (
                                <button
                                  type="button"
                                  onClick={() => setDeleteInventoryTarget(row)}
                                  title={tr('পণ্য ডিলিট করুন', 'Delete Product')}
                                  aria-label={tr('পণ্য ডিলিট করুন', 'Delete Product')}
                                  className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg cursor-pointer transition-colors"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-zinc-200 bg-zinc-50 text-xs text-zinc-500">
                        <th className="py-3 px-4 font-medium">
                          {tr('তারিখ ও সময়', 'Date & Time')}
                        </th>
                        <th className="py-3 px-4 font-medium">{tr('পণ্য', 'Product')}</th>
                        <th className="py-3 px-4 font-medium">SKU</th>
                        {canSeeCostPrice && (
                          <th className="py-3 px-4 font-medium text-right">
                            {tr('ক্রয় (৳)', 'Cost (৳)')}
                          </th>
                        )}
                        <th className="py-3 px-4 font-medium text-right">
                          {tr('খুচরা (৳)', 'Retail (৳)')}
                        </th>
                        <th className="py-3 px-4 font-medium text-right">
                          {tr('পাইকারি (৳)', 'Wholesale (৳)')}
                        </th>
                        <th className="py-3 px-4 font-medium text-right">
                          {tr('বিক্রয় পরিমাণ', 'Sale Qty')}
                        </th>
                        <th className="py-3 px-4 font-medium text-right">
                          {tr('মোট স্টক', 'Total Stock')}
                        </th>
                        <th className="py-3 px-4 font-medium text-right">
                          {tr('রিজার্ভড', 'Reserved')}
                        </th>
                        <th className="py-3 px-4 font-medium text-right">
                          {tr('কোটেশন স্টক', 'Quotation Stock')}
                        </th>
                        <th className="py-3 px-4 font-medium text-right">
                          {tr('বিক্রয়যোগ্য', 'Available')}
                        </th>
                        {canManageAllOps && (
                          <th className="py-3 px-4 font-medium text-right">
                            {tr('অ্যাকশন', 'Action')}
                          </th>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100">
                      {filteredInventory.map((row) => {
                        const canDeleteZeroStockRow =
                          canDelete &&
                          row.stockQty === 0 &&
                          row.reservedQty === 0 &&
                          (row.quotationQty || 0) === 0;
                        return (
                          <tr key={row.id} className="hover:bg-zinc-50">
                            <td className="py-3 px-4 text-xs text-zinc-700 whitespace-nowrap font-mono">
                              <span>{formatDatePart(row.productCreatedAt)}</span>
                              {formatTimePart(row.productCreatedAt) && (
                                <span className="block text-[11px] text-zinc-400">
                                  {formatTimePart(row.productCreatedAt)}
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-4">
                              <p className="font-medium text-zinc-900">
                                {row.productTitle}
                              </p>
                              <p className="text-xs text-zinc-500">
                                {row.gender} · {row.category} · {row.color}
                                {row.supplierName ? ` · ${row.supplierName}` : ''}
                              </p>
                            </td>
                            <td className="py-3 px-4 font-mono text-xs text-zinc-600">
                              {row.sku}
                            </td>
                            {canSeeCostPrice && (
                              <td className="py-3 px-4 text-right font-mono tabular-nums text-zinc-600">
                                {formatBDT(row.costPrice || 0)}
                              </td>
                            )}
                            <td className="py-3 px-4 text-right font-mono tabular-nums">
                              {formatBDT(row.retailPrice)}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums text-zinc-600">
                              {formatBDT(row.wholesalePrice)}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-[#4F46E5]">
                              {row.soldQty ?? 0}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums">
                              <span>{row.stockQty}</span>
                              {(row.damagedQty || 0) > 0 && (
                                <span className="block text-[10px] font-semibold text-rose-600">
                                  {tr('ড্যামেজ:', 'Damaged:')} {row.damagedQty}
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums text-zinc-500">
                              {row.reservedQty}
                            </td>
                            <td
                              className={`py-3 px-4 text-right font-mono tabular-nums ${
                                (row.quotationQty || 0) > 0
                                  ? 'font-bold text-amber-600'
                                  : 'text-zinc-400'
                              }`}
                            >
                              {row.quotationQty ?? 0}
                            </td>
                            <td
                              className={`py-3 px-4 text-right font-mono tabular-nums font-bold ${
                                row.isLowStock ? 'text-rose-600' : 'text-emerald-700'
                              }`}
                            >
                              {row.availableQty}
                            </td>
                            {canManageAllOps && (
                              <td className="py-3 px-4 text-right">
                                <div className="inline-flex items-center justify-end gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setAdjustRow(row);
                                      setAdjustDelta(20);
                                    }}
                                    title={tr('স্টক আপডেট করুন', 'Update Stock')}
                                    aria-label={tr('স্টক আপডেট করুন', 'Update Stock')}
                                    className="w-9 h-9 inline-flex items-center justify-center text-[#4F46E5] bg-[#EEF0FF] hover:bg-[#dfe2ff] rounded-lg cursor-pointer transition-colors"
                                  >
                                    <Pencil className="w-4 h-4" />
                                  </button>
                                  {canDeleteZeroStockRow && (
                                    <button
                                      type="button"
                                      onClick={() => setDeleteInventoryTarget(row)}
                                      title={tr('পণ্য ডিলিট করুন', 'Delete Product')}
                                      aria-label={tr('পণ্য ডিলিট করুন', 'Delete Product')}
                                      className="w-9 h-9 inline-flex items-center justify-center text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg cursor-pointer transition-colors"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  )}
                                </div>
                              </td>
                            )}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ================= 3B. WEBSITE SHOP PAGE STOCK ALLOCATION ================= */}
          {section === 'shop-page' && canAccessSection('shop-page') && (
            <div className="space-y-6">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                  <h1 className="font-display text-xl sm:text-2xl font-bold text-zinc-900">
                    {tr('শপ পেজ (Website Shop Stock)', 'Shop Page (Website Stock)')}
                  </h1>
                  <p className="text-xs sm:text-sm text-zinc-500 mt-0.5">
                    {tr(
                      'এখান থেকে পণ্যের যে সাইজ ও পরিমাণ সিলেক্ট করে দেবেন, শুধু সেগুলোই ওয়েবসাইটের শপ/হোম পেজে দেখাবে। হোলসেল পেজে সবসময় মূল গুদামের পুরো স্টক থাকবে।',
                      'Select the exact sizes and quantities to display on the website Shop/Index page. The Wholesale portal always retains full warehouse inventory.'
                    )}
                  </p>
                </div>

                {dirtyShopUpdates.length > 0 && (
                  <button
                    type="button"
                    disabled={shopSaving}
                    onClick={() => handleSaveShopAllocations(dirtyShopUpdates)}
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#4F46E5] hover:bg-[#4338CA] rounded-xl cursor-pointer shadow-sm disabled:opacity-50 shrink-0"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {shopSaving
                      ? tr('সেভ হচ্ছে...', 'Saving...')
                      : tr(
                          `সব পরিবর্তন সেভ করুন (${dirtyShopUpdates.length})`,
                          `Save All Changes (${dirtyShopUpdates.length})`
                        )}
                  </button>
                )}
              </div>

              {/* KPI Summary Strip */}
              <div className="grid grid-cols-3 gap-2 sm:gap-4">
                <div className="bg-white border border-zinc-200 rounded-xl sm:rounded-2xl p-2.5 sm:p-5 text-center sm:text-left min-w-0">
                  <p className="text-[10px] sm:text-xs font-medium text-zinc-500 leading-tight truncate">
                    {tr('লাইভ মডেল', 'Live Models')}
                  </p>
                  <p className="font-mono text-base sm:text-2xl font-bold text-[#4F46E5] mt-1 tabular-nums whitespace-nowrap">
                    {shopPageStats.liveModels}{' '}
                    <span className="text-[11px] sm:text-sm font-normal text-zinc-500">
                      / {shopPageStats.totalModels}
                    </span>
                  </p>
                </div>
                <div className="bg-white border border-zinc-200 rounded-xl sm:rounded-2xl p-2.5 sm:p-5 text-center sm:text-left min-w-0">
                  <p className="text-[10px] sm:text-xs font-medium text-zinc-500 leading-tight truncate">
                    {tr('বরাদ্দকৃত জুতা', 'Shop Allocated')}
                  </p>
                  <p className="font-mono text-base sm:text-2xl font-bold text-emerald-700 mt-1 tabular-nums whitespace-nowrap">
                    {shopPageStats.allocatedPairs}{' '}
                    <span className="text-[10px] sm:text-sm font-semibold">{tr('জোড়া', 'pairs')}</span>
                  </p>
                </div>
                <div className="bg-white border border-zinc-200 rounded-xl sm:rounded-2xl p-2.5 sm:p-5 text-center sm:text-left min-w-0">
                  <p className="text-[10px] sm:text-xs font-medium text-zinc-500 leading-tight truncate">
                    {tr('গুদামে স্টক', 'Warehouse Stock')}
                  </p>
                  <p className="font-mono text-base sm:text-2xl font-bold text-zinc-900 mt-1 tabular-nums whitespace-nowrap">
                    {shopPageStats.warehousePairs}{' '}
                    <span className="text-[10px] sm:text-sm font-semibold">{tr('জোড়া', 'pairs')}</span>
                  </p>
                </div>
              </div>

              {/* Search & Filter Bar (single row with expandable search icon on right) */}
              <div className="relative flex items-center justify-between gap-2 min-h-[40px] pr-11">
                <div className="inline-flex items-center gap-1 sm:gap-1.5 bg-white border border-zinc-200 p-1 rounded-xl overflow-x-auto no-scrollbar max-w-full">
                  {(
                    [
                      { key: 'ALL', bn: 'সব পণ্য', en: 'All Products' },
                      { key: 'LIVE', bn: 'শপে লাইভ', en: 'Live on Shop' },
                      { key: 'HIDDEN', bn: 'শপে বন্ধ', en: 'Hidden' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setShopFilterTab(tab.key)}
                      className={`px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                        shopFilterTab === tab.key
                          ? 'bg-[#4F46E5] text-white'
                          : 'text-zinc-600 hover:bg-zinc-100'
                      }`}
                    >
                      {tr(tab.bn, tab.en)}
                    </button>
                  ))}
                </div>

                <ExpandableSearch
                  value={shopSearch}
                  onChange={setShopSearch}
                  placeholder={tr(
                    'মডেল, সাইজ বা SKU খুঁজুন...',
                    'Search model, size, or SKU...'
                  )}
                />
              </div>

              {/* Product Shop Allocation Cards */}
              {filteredShopProducts.length === 0 ? (
                <div className="bg-white border border-zinc-200 rounded-2xl p-12 text-center space-y-2">
                  <p className="text-sm font-semibold text-zinc-900">
                    {tr('কোনো পণ্য পাওয়া যায়নি', 'No matching products found')}
                  </p>
                  <p className="text-xs text-zinc-500">
                    {tr(
                      'অন্য ফিল্টার বা সার্চ শব্দ ব্যবহার করে দেখুন।',
                      'Try switching tabs or clearing your search query.'
                    )}
                  </p>
                </div>
              ) : (
                <div className="space-y-5">
                  {filteredShopProducts.map((product) => {
                    const usesJsonShopSizes =
                      (product.shopSizes && product.shopSizes.length > 0) ||
                      product.variants.some((v) => isUnsizedValue(v.size));

                    const configuredJsonSizes = product.shopSizes || [];
                    const jsonDraftMap = shopJsonDrafts[product.id];
                    const hasJsonDraft = Boolean(jsonDraftMap);

                    const effectiveJsonList = configuredJsonSizes.map((entry) => {
                      const draftVal =
                        jsonDraftMap && jsonDraftMap[entry.size] !== undefined
                          ? jsonDraftMap[entry.size]
                          : entry.qty;
                      return {
                        size: entry.size,
                        qty: Math.max(0, Math.min(product.totalAvailable, draftVal)),
                        savedQty: entry.qty,
                      };
                    });

                    const jsonDraftTotal = effectiveJsonList.reduce(
                      (s, x) => s + x.qty,
                      0
                    );
                    const jsonIsDirty =
                      hasJsonDraft &&
                      effectiveJsonList.some((x) => x.qty !== x.savedQty);

                    const sizedShopVariants = product.variants.filter(
                      (v) => !isUnsizedValue(v.size)
                    );
                    const unsizedMainStock = product.variants
                      .filter((v) => isUnsizedValue(v.size))
                      .reduce((s, v) => s + v.availableQty, 0);

                    const productDirtyUpdates = sizedShopVariants
                      .filter(
                        (v) =>
                          shopDrafts[v.id] !== undefined &&
                          shopDrafts[v.id] !== v.shopQty
                      )
                      .map((v) => ({
                        variantId: v.id,
                        shopQty: shopDrafts[v.id],
                      }));

                    const draftShopTotal = sizedShopVariants.reduce((sum, v) => {
                      const val =
                        shopDrafts[v.id] !== undefined ? shopDrafts[v.id] : v.shopQty;
                      return sum + Math.min(v.availableQty, Math.max(0, val));
                    }, 0);

                    const isCurrentlyVisibleOnShop = usesJsonShopSizes
                      ? effectiveJsonList.some((s) => s.qty > 0)
                      : product.variants.some(
                          (v) =>
                            (shopDrafts[v.id] !== undefined
                              ? shopDrafts[v.id]
                              : v.shopQty) > 0
                        );

                    return (
                      <div
                        key={product.id}
                        className="bg-white border border-zinc-200 rounded-2xl overflow-hidden"
                      >
                        {/* Product Header */}
                        <div className="p-4 sm:p-5 bg-zinc-50/70 border-b border-zinc-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                          <div className="flex items-center gap-3.5">
                            <img
                              src={product.imageUrl}
                              alt={product.title}
                              className="w-14 h-14 rounded-xl object-cover border border-zinc-200 bg-white shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <h3 className="font-display text-base font-bold text-zinc-900">
                                  {product.title}
                                </h3>
                                <span
                                  className={`px-2 py-0.5 text-[11px] font-semibold rounded-md ${
                                    product.totalShopAvailable > 0
                                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                      : 'bg-zinc-100 text-zinc-600 border border-zinc-200'
                                  }`}
                                >
                                  {product.totalShopAvailable > 0
                                    ? tr(
                                        `শপে লাইভ: ${product.totalShopAvailable} জোড়া`,
                                        `Live on Shop: ${product.totalShopAvailable} pairs`
                                      )
                                    : tr('শপে অপ্রকাশিত', 'Hidden from Shop')}
                                </span>
                              </div>
                              <p className="text-xs text-zinc-500 mt-0.5">
                                {product.gender} · {product.category} ·{' '}
                                {tr('খুচরা:', 'Retail:')}{' '}
                                <span className="font-mono font-semibold text-zinc-800">
                                  {formatBDT(product.minRetailPrice)}
                                </span>{' '}
                                · {tr('মোট গুদাম স্টক:', 'Warehouse Stock:')}{' '}
                                <span className="font-mono font-semibold text-zinc-900">
                                  {product.totalAvailable} {tr('জোড়া', 'pairs')}
                                </span>
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => setShopSplitProduct(product)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#4F46E5] bg-[#EEF0FF] hover:bg-[#dfe2ff] rounded-xl cursor-pointer transition-colors"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              {tr('সাইজ ও ছবি সিলেক্ট করুন', 'Select Sizes & Photo')}
                            </button>

                            {isCurrentlyVisibleOnShop && (
                              <button
                                type="button"
                                disabled={shopSaving}
                                onClick={() => {
                                  if (usesJsonShopSizes) {
                                    handleSaveProductShopSizes(
                                      product.id,
                                      [],
                                      tr(
                                        `"${product.title}" ওয়েবসাইট শপ থেকে বন্ধ করা হয়েছে।`,
                                        `"${product.title}" hidden from website shop.`
                                      )
                                    );
                                  } else {
                                    handleSaveShopAllocations(
                                      product.variants.map((v) => ({
                                        variantId: v.id,
                                        shopQty: 0,
                                      })),
                                      tr(
                                        `"${product.title}" ওয়েবসাইট শপ থেকে বন্ধ করা হয়েছে।`,
                                        `"${product.title}" hidden from website shop.`
                                      )
                                    );
                                  }
                                }}
                                className="px-3 py-2 text-xs font-medium text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-xl cursor-pointer disabled:opacity-50"
                              >
                                {tr('শপ থেকে বন্ধ করুন (০)', 'Hide from Shop (0)')}
                              </button>
                            )}

                            <button
                              type="button"
                              disabled={
                                shopSaving ||
                                (usesJsonShopSizes
                                  ? !jsonIsDirty || jsonDraftTotal > product.totalAvailable
                                  : productDirtyUpdates.length === 0)
                              }
                              onClick={() => {
                                if (usesJsonShopSizes) {
                                  const nextList = effectiveJsonList
                                    .filter((x) => x.qty > 0)
                                    .map((x) => ({ size: x.size, qty: x.qty }));
                                  handleSaveProductShopSizes(
                                    product.id,
                                    nextList,
                                    tr(
                                      `"${product.title}"-এর শপ স্টক আপডেট হয়েছে (মোট ${jsonDraftTotal} জোড়া)।`,
                                      `Updated "${product.title}" shop stock (${jsonDraftTotal} pairs live).`
                                    )
                                  );
                                } else {
                                  handleSaveShopAllocations(
                                    productDirtyUpdates,
                                    tr(
                                      `"${product.title}"-এর শপ স্টক আপডেট হয়েছে (মোট ${draftShopTotal} জোড়া)।`,
                                      `Updated "${product.title}" shop stock (${draftShopTotal} pairs live).`
                                    )
                                  );
                                }
                              }}
                              className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                                (usesJsonShopSizes
                                  ? jsonIsDirty
                                  : productDirtyUpdates.length > 0)
                                  ? 'bg-[#4F46E5] hover:bg-[#4338CA] text-white shadow-sm'
                                  : 'bg-zinc-100 text-zinc-500 border border-zinc-200'
                              }`}
                            >
                              <Check className="w-3.5 h-3.5" />
                              {(usesJsonShopSizes
                                ? jsonIsDirty
                                : productDirtyUpdates.length > 0)
                                ? tr('সেভ করুন', 'Save')
                                : tr('সেভ করা আছে', 'Saved')}
                            </button>
                          </div>
                        </div>

                        {unsizedMainStock > 0 && configuredJsonSizes.length === 0 && (
                          <div className="px-4 sm:px-5 py-2.5 bg-amber-50/70 border-b border-amber-200/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                            <span className="text-amber-900">
                              {tr(
                                `গুদামে ${unsizedMainStock} জোড়া মূল স্টক আছে — শপ পেজে দেখাতে চাইলে "সাইজ ও ছবি সিলেক্ট করুন" বাটনে ক্লিক করে সাইজ ও পরিমাণ দিন।`,
                                `${unsizedMainStock} pairs available in warehouse — click "Select Sizes & Photo" to choose sizes & quantities for Website Shop.`
                              )}
                            </span>
                          </div>
                        )}

                        {/* Shop Sizes Table */}
                        <div className="overflow-x-auto">
                          <table className="w-full text-sm">
                            <thead>
                              <tr className="border-b border-zinc-200 text-[11px] uppercase tracking-wider text-zinc-500">
                                <th className="py-2.5 px-4 text-left w-16">
                                  {tr('সিলেক্ট', 'Show')}
                                </th>
                                <th className="py-2.5 px-4 text-left">
                                  {tr('সাইজ ও SKU', 'Size & SKU')}
                                </th>
                                <th className="py-2.5 px-4 text-right">
                                  {tr('আসল গুদাম স্টক', 'Warehouse Stock')}
                                </th>
                                <th className="py-2.5 px-4 text-right">
                                  {tr('বাকি স্টক', 'Remaining Stock')}
                                </th>
                                <th className="py-2.5 px-4 text-right w-52">
                                  {tr('ওয়েবসাইট শপ পরিমাণ', 'Website Shop Qty')}
                                </th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-zinc-100">
                              {usesJsonShopSizes ? (
                                effectiveJsonList.length === 0 ? (
                                  <tr>
                                    <td
                                      colSpan={5}
                                      className="py-6 px-4 text-center text-xs text-zinc-500"
                                    >
                                      {tr(
                                        'এখনও শপ পেজের জন্য কোনো সাইজ নির্বাচন করা হয়নি। উপরে "সাইজ ও ছবি সিলেক্ট করুন" বাটনে ক্লিক করুন।',
                                        'No sizes selected for Website Shop yet. Click "Select Sizes & Photo" above.'
                                      )}
                                    </td>
                                  </tr>
                                ) : (
                                  effectiveJsonList.map((entry) => {
                                    const otherTotal = Math.max(
                                      0,
                                      jsonDraftTotal - entry.qty
                                    );
                                    const maxForThisSize = Math.max(
                                      0,
                                      product.totalAvailable - otherTotal
                                    );
                                    const isSelected = entry.qty > 0;
                                    const isDirty = entry.qty !== entry.savedQty;
                                    const primaryVar = product.variants[0];

                                    const updateJsonSize = (nextVal: number) => {
                                      const clamped = Math.max(
                                        0,
                                        Math.min(maxForThisSize, Math.trunc(nextVal || 0))
                                      );
                                      setShopJsonDrafts((prev) => ({
                                        ...prev,
                                        [product.id]: {
                                          ...(prev[product.id] || {}),
                                          [entry.size]: clamped,
                                        },
                                      }));
                                    };

                                    return (
                                      <tr
                                        key={`${product.id}-${entry.size}`}
                                        className={
                                          isDirty
                                            ? 'bg-[#EEF0FF]/40'
                                            : isSelected
                                            ? 'bg-emerald-50/25'
                                            : 'hover:bg-zinc-50/60'
                                        }
                                      >
                                        <td className="py-3 px-4">
                                          <input
                                            type="checkbox"
                                            disabled={maxForThisSize <= 0}
                                            checked={isSelected}
                                            onChange={(e) => {
                                              if (e.target.checked) {
                                                updateJsonSize(
                                                  entry.savedQty > 0
                                                    ? Math.min(entry.savedQty, maxForThisSize)
                                                    : Math.min(2, maxForThisSize)
                                                );
                                              } else {
                                                updateJsonSize(0);
                                              }
                                            }}
                                            aria-label={tr(
                                              `সাইজ ${entry.size} ওয়েবসাইটে দেখান`,
                                              `Show size ${entry.size} on shop`
                                            )}
                                            className="w-4 h-4 accent-[#4F46E5] rounded cursor-pointer disabled:opacity-40"
                                          />
                                        </td>
                                        <td className="py-3 px-4">
                                          <div className="flex items-center gap-2">
                                            <span className="inline-flex items-center justify-center min-w-[36px] px-2 py-0.5 text-xs font-mono font-bold bg-zinc-100 text-zinc-900 rounded-md border border-zinc-200">
                                              {entry.size}
                                            </span>
                                            <div>
                                              <p className="text-xs font-mono text-zinc-700">
                                                {primaryVar?.sku || '—'}
                                              </p>
                                              <p className="text-[11px] text-zinc-500">
                                                {primaryVar?.color || 'Assorted'} ·{' '}
                                                {formatBDT(product.minRetailPrice)}
                                              </p>
                                            </div>
                                          </div>
                                        </td>
                                        <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-zinc-900">
                                          {product.totalAvailable} {tr('জোড়া', 'pcs')}
                                        </td>
                                        <td className="py-3 px-4 text-right font-mono tabular-nums text-zinc-600">
                                          {Math.max(0, product.totalAvailable - jsonDraftTotal)}{' '}
                                          {tr('জোড়া', 'pcs')}
                                        </td>
                                        <td className="py-3 px-4">
                                          <div className="flex items-center justify-end gap-2">
                                            <div className="inline-flex items-center border border-zinc-200 rounded-lg overflow-hidden bg-white">
                                              <button
                                                type="button"
                                                disabled={entry.qty <= 0}
                                                onClick={() => updateJsonSize(entry.qty - 1)}
                                                aria-label={tr('পরিমাণ কমান', 'Decrease shop qty')}
                                                className="w-8 h-8 flex items-center justify-center text-zinc-600 hover:bg-zinc-100 disabled:opacity-35 cursor-pointer"
                                              >
                                                <Minus className="w-3.5 h-3.5" />
                                              </button>
                                              <input
                                                type="number"
                                                min={0}
                                                max={maxForThisSize}
                                                disabled={maxForThisSize <= 0}
                                                value={entry.qty}
                                                onChange={(e) =>
                                                  updateJsonSize(Number(e.target.value || 0))
                                                }
                                                className="w-14 h-8 text-center font-mono text-xs font-bold border-x border-zinc-200 focus:outline-none disabled:opacity-40"
                                              />
                                              <button
                                                type="button"
                                                disabled={entry.qty >= maxForThisSize}
                                                onClick={() => updateJsonSize(entry.qty + 1)}
                                                aria-label={tr('পরিমাণ বাড়ান', 'Increase shop qty')}
                                                className="w-8 h-8 flex items-center justify-center text-zinc-600 hover:bg-zinc-100 disabled:opacity-35 cursor-pointer"
                                              >
                                                <Plus className="w-3.5 h-3.5" />
                                              </button>
                                            </div>
                                          </div>
                                        </td>
                                      </tr>
                                    );
                                  })
                                )
                              ) : sizedShopVariants.length === 0 ? (
                                <tr>
                                  <td
                                    colSpan={5}
                                    className="py-6 px-4 text-center text-xs text-zinc-500"
                                  >
                                    {tr(
                                      'এখনও শপ পেজের জন্য কোনো সাইজ নির্বাচন করা হয়নি। উপরে "সাইজ ও ছবি সিলেক্ট করুন" বাটনে ক্লিক করুন।',
                                      'No sizes selected for Website Shop yet. Click "Select Sizes & Photo" above.'
                                    )}
                                  </td>
                                </tr>
                              ) : (
                                sizedShopVariants.map((v) => {
                                  const currentVal =
                                    shopDrafts[v.id] !== undefined
                                      ? shopDrafts[v.id]
                                      : v.shopQty;
                                  const effectiveShop = Math.min(
                                    v.availableQty,
                                    Math.max(0, currentVal)
                                  );
                                  const keptForWholesale = Math.max(
                                    0,
                                    v.availableQty - effectiveShop
                                  );
                                  const isDirty =
                                    shopDrafts[v.id] !== undefined &&
                                    shopDrafts[v.id] !== v.shopQty;
                                  const isSelected = effectiveShop > 0;

                                  const updateDraft = (nextVal: number) => {
                                    const clamped = Math.max(
                                      0,
                                      Math.min(v.availableQty, Math.trunc(nextVal || 0))
                                    );
                                    setShopDrafts((prev) => ({
                                      ...prev,
                                      [v.id]: clamped,
                                    }));
                                  };

                                  return (
                                    <tr
                                      key={v.id}
                                      className={
                                        isDirty
                                          ? 'bg-[#EEF0FF]/40'
                                          : isSelected
                                          ? 'bg-emerald-50/25'
                                          : 'hover:bg-zinc-50/60'
                                      }
                                    >
                                      <td className="py-3 px-4">
                                        <input
                                          type="checkbox"
                                          disabled={v.availableQty <= 0}
                                          checked={isSelected}
                                          onChange={(e) => {
                                            if (e.target.checked) {
                                              updateDraft(
                                                v.shopQty > 0
                                                  ? Math.min(v.shopQty, v.availableQty)
                                                  : Math.min(6, v.availableQty)
                                              );
                                            } else {
                                              updateDraft(0);
                                            }
                                          }}
                                          aria-label={tr(
                                            `সাইজ ${v.size} ওয়েবসাইটে দেখান`,
                                            `Show size ${v.size} on shop`
                                          )}
                                          className="w-4 h-4 accent-[#4F46E5] rounded cursor-pointer disabled:opacity-40"
                                        />
                                      </td>
                                      <td className="py-3 px-4">
                                        <div className="flex items-center gap-2">
                                          <span className="inline-flex items-center justify-center min-w-[36px] px-2 py-0.5 text-xs font-mono font-bold bg-zinc-100 text-zinc-900 rounded-md border border-zinc-200">
                                            {formatSizeLabel(v.size)}
                                          </span>
                                          <div>
                                            <p className="text-xs font-mono text-zinc-700">
                                              {v.sku}
                                            </p>
                                            <p className="text-[11px] text-zinc-500">
                                              {v.color} · {formatBDT(v.retailPrice)}
                                            </p>
                                          </div>
                                        </div>
                                      </td>
                                      <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-zinc-900">
                                        {v.availableQty} {tr('জোড়া', 'pcs')}
                                      </td>
                                      <td className="py-3 px-4 text-right font-mono tabular-nums text-zinc-600">
                                        {keptForWholesale} {tr('জোড়া', 'pcs')}
                                      </td>
                                      <td className="py-3 px-4">
                                        <div className="flex items-center justify-end gap-2">
                                          <div className="inline-flex items-center border border-zinc-200 rounded-lg overflow-hidden bg-white">
                                            <button
                                              type="button"
                                              disabled={effectiveShop <= 0}
                                              onClick={() => updateDraft(effectiveShop - 1)}
                                              aria-label={tr('পরিমাণ কমান', 'Decrease shop qty')}
                                              className="w-8 h-8 flex items-center justify-center text-zinc-600 hover:bg-zinc-100 disabled:opacity-35 cursor-pointer"
                                            >
                                              <Minus className="w-3.5 h-3.5" />
                                            </button>
                                            <input
                                              type="number"
                                              min={0}
                                              max={v.availableQty}
                                              disabled={v.availableQty <= 0}
                                              value={effectiveShop}
                                              onChange={(e) =>
                                                updateDraft(Number(e.target.value || 0))
                                              }
                                              className="w-14 h-8 text-center font-mono text-xs font-bold border-x border-zinc-200 focus:outline-none disabled:opacity-40"
                                            />
                                            <button
                                              type="button"
                                              disabled={effectiveShop >= v.availableQty}
                                              onClick={() => updateDraft(effectiveShop + 1)}
                                              aria-label={tr('পরিমাণ বাড়ান', 'Increase shop qty')}
                                              className="w-8 h-8 flex items-center justify-center text-zinc-600 hover:bg-zinc-100 disabled:opacity-35 cursor-pointer"
                                            >
                                              <Plus className="w-3.5 h-3.5" />
                                            </button>
                                          </div>
                                        </div>
                                      </td>
                                    </tr>
                                  );
                                })
                              )}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ================= 4. SINGLE SALE POS ================= */}
          {section === 'single-sale' && (
            <div className="space-y-6">
              <h1 className="font-display text-2xl font-bold text-zinc-900">
                {tr('সিঙ্গেল সেল (Single Sale)', 'Single Sale POS')}
              </h1>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-8 space-y-6">
                  {/* Customer Info */}
                  <div className="bg-white border border-zinc-200 rounded-2xl p-6 space-y-4">
                    <h2 className="font-display text-base font-bold text-zinc-900">
                      {tr('গ্রাহকের তথ্য', 'Customer Information')}
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs text-zinc-600 mb-1">
                          {tr('গ্রাহকের নাম (ঐচ্ছিক)', 'Customer Name (Optional)')}
                        </label>
                        <input
                          type="text"
                          value={posCustomerName}
                          onChange={(e) => setPosCustomerName(e.target.value)}
                          placeholder={tr('নাম লিখুন...', 'Enter name...')}
                          className="w-full px-3.5 py-2.5 text-sm border border-zinc-200 rounded-xl focus:outline-none focus:border-[#4F46E5]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-zinc-600 mb-1">
                          {tr('মোবাইল নম্বর (ঐচ্ছিক)', 'Mobile Number (Optional)')}
                        </label>
                        <input
                          type="tel"
                          value={posCustomerPhone}
                          onChange={(e) => setPosCustomerPhone(e.target.value)}
                          placeholder={tr('নম্বর লিখুন...', 'Enter phone number...')}
                          className="w-full px-3.5 py-2.5 text-sm border border-zinc-200 rounded-xl focus:outline-none focus:border-[#4F46E5]"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Product Selector + Cart */}
                  <div className="bg-white border border-zinc-200 rounded-2xl p-6 space-y-5">
                    <h2 className="font-display text-base font-bold text-zinc-900">
                      {tr('পণ্য নির্বাচন করুন', 'Select Products')}
                    </h2>
                    <div className="relative">
                      <input
                        type="text"
                        value={posSearch}
                        onChange={(e) => setPosSearch(e.target.value)}
                        placeholder={tr(
                          'পণ্যের নাম বা SKU লিখে খুঁজুন...',
                          'Search product name or SKU...'
                        )}
                        className="w-full px-3.5 py-2.5 text-sm border border-zinc-200 rounded-xl focus:outline-none focus:border-[#4F46E5]"
                      />
                      {posSearchResults.length > 0 && (
                        <div className="absolute z-20 mt-1 w-full bg-white border border-zinc-200 rounded-xl shadow-lg divide-y divide-zinc-100 max-h-64 overflow-y-auto">
                          {posSearchResults.map((p) => {
                            const inCartQty = posCart
                              .filter((c) => c.product.id === p.id)
                              .reduce((sum, c) => sum + c.quantity, 0);
                            const remaining = Math.max(0, p.totalAvailable - inCartQty);
                            const primarySku = p.variants[0]?.sku || '';
                            return (
                              <button
                                key={p.id}
                                type="button"
                                disabled={remaining <= 0}
                                onClick={() => handleAddPosItem(p)}
                                className="w-full px-4 py-2.5 text-left flex items-center justify-between hover:bg-zinc-50 disabled:opacity-45 cursor-pointer text-sm"
                              >
                                <div>
                                  <span className="font-medium text-zinc-900">
                                    {p.title}
                                  </span>
                                  <span className="text-xs font-mono text-zinc-500 ml-2">
                                    {p.category}
                                    {primarySku ? ` · ${primarySku}` : ''}
                                  </span>
                                </div>
                                <div className="text-right font-mono text-xs">
                                  <span className="font-bold text-[#4F46E5]">
                                    {formatBDT(p.minRetailPrice)}
                                  </span>
                                  <span
                                    className={`ml-2 ${
                                      remaining <= 0 ? 'text-rose-600 font-semibold' : 'text-zinc-500'
                                    }`}
                                  >
                                    ({tr('স্টক', 'Stock')}: {remaining})
                                  </span>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <div className="space-y-3">
                      <h3 className="text-sm font-semibold text-zinc-900">
                        {tr('কার্ট (Cart)', 'Cart')}
                      </h3>

                      {/* Mobile POS Cart Cards */}
                      <div className="md:hidden divide-y divide-zinc-100 border border-zinc-200 rounded-xl">
                        {posCart.length === 0 ? (
                          <div className="py-8 text-center text-xs text-zinc-500">
                            {tr('কার্টে কোনো পণ্য নেই', 'No products in cart')}
                          </div>
                        ) : (
                          posCart.map((c) => {
                            const usedInCart = posCart
                              .filter((i) => i.product.id === c.product.id)
                              .reduce((sum, i) => sum + i.quantity, 0);
                            const remainingProductStock = Math.max(
                              0,
                              c.product.totalAvailable - usedInCart
                            );
                            const maxForRow = c.quantity + remainingProductStock;
                            const sizeSuggestions = Array.from(
                              new Set([
                                ...c.product.variants
                                  .map((v) => v.size.trim())
                                  .filter((sz) => !isUnsizedValue(sz)),
                                '38',
                                '39',
                                '40',
                                '41',
                                '42',
                                '43',
                                '44',
                                '45',
                              ])
                            );
                            return (
                              <div key={c.cartKey} className="p-3.5 space-y-2.5">
                                <div className="flex items-start justify-between gap-2">
                                  <div className="min-w-0">
                                    <p className="font-medium text-sm text-zinc-900 truncate">
                                      {c.product.title}
                                    </p>
                                    <p className="text-xs font-mono text-zinc-500">
                                      {c.product.category} ({tr('মোট স্টক বাকি', 'Stock left')}:{' '}
                                      {remainingProductStock})
                                    </p>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setPosCart((prev) =>
                                        prev.filter((i) => i.cartKey !== c.cartKey)
                                      )
                                    }
                                    aria-label="Remove item"
                                    className="min-h-[36px] min-w-[36px] flex items-center justify-center text-zinc-400 hover:text-rose-600 cursor-pointer shrink-0"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                                <div className="flex items-center gap-1.5">
                                  <input
                                    type="text"
                                    list={`pos-size-list-m-${c.cartKey}`}
                                    value={c.selectedSize}
                                    onChange={(e) => {
                                      const nextSize = e.target.value;
                                      setPosCart((prev) =>
                                        prev.map((item) =>
                                          item.cartKey === c.cartKey
                                            ? { ...item, selectedSize: nextSize }
                                            : item
                                        )
                                      );
                                    }}
                                    placeholder={tr('সাইজ', 'Size')}
                                    className="flex-1 min-w-0 h-9 px-2 text-xs font-mono border border-zinc-200 rounded-lg focus:outline-none focus:border-[#4F46E5]"
                                  />
                                  <datalist id={`pos-size-list-m-${c.cartKey}`}>
                                    {sizeSuggestions.map((sz) => (
                                      <option key={sz} value={sz} />
                                    ))}
                                  </datalist>
                                  {remainingProductStock > 0 && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setPosCart((prev) => [
                                          ...prev,
                                          {
                                            cartKey: `${c.product.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                                            product: c.product,
                                            selectedSize: '',
                                            quantity: 1,
                                          },
                                        ])
                                      }
                                      className="h-9 px-2 text-[10px] font-semibold text-[#4F46E5] bg-[#EEF0FF] rounded-lg cursor-pointer whitespace-nowrap shrink-0"
                                    >
                                      + {tr('সাইজ', 'Size')}
                                    </button>
                                  )}
                                  <div className="inline-flex items-center border border-zinc-200 rounded-lg bg-white overflow-hidden shrink-0 h-9">
                                    <button
                                      type="button"
                                      disabled={c.quantity <= 1}
                                      onClick={() =>
                                        setPosCart((prev) =>
                                          prev.map((item) =>
                                            item.cartKey === c.cartKey
                                              ? {
                                                  ...item,
                                                  quantity: Math.max(1, c.quantity - 1),
                                                }
                                              : item
                                          )
                                        )
                                      }
                                      aria-label="Decrease quantity"
                                      className="h-full w-7 flex items-center justify-center text-zinc-600 hover:bg-zinc-100 disabled:opacity-35 cursor-pointer"
                                    >
                                      <Minus className="w-3 h-3" />
                                    </button>
                                    <input
                                      type="number"
                                      min={1}
                                      max={maxForRow}
                                      value={c.quantity}
                                      placeholder="0"
                                      onChange={(e) => {
                                        const val = Math.max(
                                          1,
                                          Math.min(
                                            maxForRow,
                                            parseInt(e.target.value || '1', 10)
                                          )
                                        );
                                        setPosCart((prev) =>
                                          prev.map((item) =>
                                            item.cartKey === c.cartKey
                                              ? { ...item, quantity: val }
                                              : item
                                          )
                                        );
                                      }}
                                      className="w-9 h-full px-0.5 text-center font-mono text-xs border-x border-zinc-200 focus:outline-none"
                                    />
                                    <button
                                      type="button"
                                      disabled={c.quantity >= maxForRow}
                                      onClick={() =>
                                        setPosCart((prev) =>
                                          prev.map((item) =>
                                            item.cartKey === c.cartKey
                                              ? {
                                                  ...item,
                                                  quantity: Math.min(maxForRow, c.quantity + 1),
                                                }
                                              : item
                                          )
                                        )
                                      }
                                      aria-label="Increase quantity"
                                      className="h-full w-7 flex items-center justify-center text-zinc-600 hover:bg-zinc-100 disabled:opacity-35 cursor-pointer"
                                    >
                                      <Plus className="w-3 h-3" />
                                    </button>
                                  </div>
                                </div>
                                <div className="flex items-center justify-between gap-2 pt-0.5 font-mono tabular-nums border-t border-zinc-100">
                                  <span className="text-[11px] text-zinc-500">
                                    {formatBDT(c.product.minRetailPrice)} × {c.quantity}
                                  </span>
                                  <span className="text-sm font-bold text-zinc-900">
                                    {formatBDT(c.product.minRetailPrice * c.quantity)}
                                  </span>
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>

                      {/* Desktop POS Cart Table */}
                      <div className="hidden md:block overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs sm:text-sm">
                          <thead>
                            <tr className="border-b border-zinc-200 bg-zinc-50 text-xs text-zinc-500">
                              <th className="py-2.5 px-3 font-medium">
                                {tr('পণ্য ও সাইজ', 'Product & Size')}
                              </th>
                              <th className="py-2.5 px-3 font-medium text-right">
                                {tr('স্টক আছে', 'In Stock')}
                              </th>
                              <th className="py-2.5 px-3 font-medium text-right">
                                {tr('বিক্রয় পরিমাণ', 'Sale Qty')}
                              </th>
                              <th className="py-2.5 px-3 font-medium text-right">
                                {tr('খুচরা মূল্য (৳)', 'Retail Price (৳)')}
                              </th>
                              <th className="py-2.5 px-3 font-medium text-right">
                                {tr('মোট (৳)', 'Total (৳)')}
                              </th>
                              <th className="py-2.5 px-3 font-medium text-right">
                                {tr('অ্যাকশন', 'Action')}
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-zinc-100">
                            {posCart.length === 0 ? (
                              <tr>
                                <td
                                  colSpan={6}
                                  className="py-8 text-center text-xs text-zinc-500"
                                >
                                  {tr('কার্টে কোনো পণ্য নেই', 'No products in cart')}
                                </td>
                              </tr>
                            ) : (
                              posCart.map((c) => {
                                const usedInCart = posCart
                                  .filter((i) => i.product.id === c.product.id)
                                  .reduce((sum, i) => sum + i.quantity, 0);
                                const remainingProductStock = Math.max(
                                  0,
                                  c.product.totalAvailable - usedInCart
                                );
                                const maxForRow = c.quantity + remainingProductStock;
                                const sizeSuggestions = Array.from(
                                  new Set([
                                    ...c.product.variants
                                      .map((v) => v.size.trim())
                                      .filter((sz) => !isUnsizedValue(sz)),
                                    '38',
                                    '39',
                                    '40',
                                    '41',
                                    '42',
                                    '43',
                                    '44',
                                    '45',
                                  ])
                                );
                                return (
                                  <tr key={c.cartKey}>
                                    <td className="py-2.5 px-3">
                                      <p className="font-medium text-zinc-900">
                                        {c.product.title}
                                      </p>
                                      <div className="mt-1 flex items-center gap-1.5">
                                        <input
                                          type="text"
                                          list={`pos-size-list-${c.cartKey}`}
                                          value={c.selectedSize}
                                          onChange={(e) => {
                                            const nextSize = e.target.value;
                                            setPosCart((prev) =>
                                              prev.map((item) =>
                                                item.cartKey === c.cartKey
                                                  ? { ...item, selectedSize: nextSize }
                                                  : item
                                              )
                                            );
                                          }}
                                          placeholder={tr('সাইজ (ঐচ্ছিক)', 'Size (opt)')}
                                          className="w-28 px-2 py-1 text-xs font-mono border border-zinc-200 rounded-md focus:outline-none focus:border-[#4F46E5]"
                                        />
                                        <datalist id={`pos-size-list-${c.cartKey}`}>
                                          {sizeSuggestions.map((sz) => (
                                            <option key={sz} value={sz} />
                                          ))}
                                        </datalist>
                                        {remainingProductStock > 0 && (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setPosCart((prev) => [
                                                ...prev,
                                                {
                                                  cartKey: `${c.product.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                                                  product: c.product,
                                                  selectedSize: '',
                                                  quantity: 1,
                                                },
                                              ])
                                            }
                                            className="px-2 py-1 text-[11px] font-medium text-[#4F46E5] bg-[#EEF0FF] hover:bg-[#dfe2ff] rounded-md cursor-pointer whitespace-nowrap"
                                          >
                                            + {tr('সাইজ', 'Size')}
                                          </button>
                                        )}
                                      </div>
                                    </td>
                                    <td
                                      className={`py-2.5 px-3 text-right font-mono tabular-nums ${
                                        remainingProductStock <= 0
                                          ? 'text-rose-600 font-semibold'
                                          : 'text-zinc-600'
                                      }`}
                                    >
                                      {remainingProductStock}
                                    </td>
                                    <td className="py-2.5 px-3 text-right">
                                      <div className="inline-flex items-center border border-zinc-200 rounded-lg bg-white overflow-hidden">
                                        <button
                                          type="button"
                                          disabled={c.quantity <= 1}
                                          onClick={() =>
                                            setPosCart((prev) =>
                                              prev.map((item) =>
                                                item.cartKey === c.cartKey
                                                  ? {
                                                      ...item,
                                                      quantity: Math.max(
                                                        1,
                                                        c.quantity - 1
                                                      ),
                                                    }
                                                  : item
                                              )
                                            )
                                          }
                                          aria-label="Decrease quantity"
                                          className="h-8 w-8 flex items-center justify-center text-zinc-600 hover:bg-zinc-100 disabled:opacity-35 cursor-pointer"
                                        >
                                          <Minus className="w-3.5 h-3.5" />
                                        </button>
                                        <input
                                          type="number"
                                          min={1}
                                          max={maxForRow}
                                          value={c.quantity}
                                          placeholder="0"
                                          onChange={(e) => {
                                            const val = Math.max(
                                              1,
                                              Math.min(
                                                maxForRow,
                                                parseInt(e.target.value || '1', 10)
                                              )
                                            );
                                            setPosCart((prev) =>
                                              prev.map((item) =>
                                                item.cartKey === c.cartKey
                                                  ? { ...item, quantity: val }
                                                  : item
                                              )
                                            );
                                          }}
                                          className="w-11 h-8 px-1 py-1 text-center font-mono text-xs border-x border-zinc-200 focus:outline-none"
                                        />
                                        <button
                                          type="button"
                                          disabled={c.quantity >= maxForRow}
                                          onClick={() =>
                                            setPosCart((prev) =>
                                              prev.map((item) =>
                                                item.cartKey === c.cartKey
                                                  ? {
                                                      ...item,
                                                      quantity: Math.min(
                                                        maxForRow,
                                                        c.quantity + 1
                                                      ),
                                                    }
                                                  : item
                                              )
                                            )
                                          }
                                          aria-label="Increase quantity"
                                          className="h-8 w-8 flex items-center justify-center text-zinc-600 hover:bg-zinc-100 disabled:opacity-35 cursor-pointer"
                                        >
                                          <Plus className="w-3.5 h-3.5" />
                                        </button>
                                      </div>
                                    </td>
                                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                                      {formatBDT(c.product.minRetailPrice)}
                                    </td>
                                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold">
                                      {formatBDT(c.product.minRetailPrice * c.quantity)}
                                    </td>
                                    <td className="py-2.5 px-3 text-right">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setPosCart((prev) =>
                                            prev.filter((i) => i.cartKey !== c.cartKey)
                                          )
                                        }
                                        className="p-1.5 text-zinc-400 hover:text-rose-600 cursor-pointer"
                                      >
                                        <Trash2 className="w-4 h-4" />
                                      </button>
                                    </td>
                                  </tr>
                                );
                              })
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right Summary Card */}
                <div className="lg:col-span-4 bg-white border border-zinc-200 rounded-2xl p-6 space-y-4">
                  <h2 className="font-display text-lg font-bold text-zinc-900">
                    {tr('বিক্রয় সারসংক্ষেপ', 'Sale Summary')}
                  </h2>

                  <div className="space-y-3 text-sm pt-2">
                    <div className="flex justify-between text-zinc-600">
                      <span>{tr('মোট আইটেম:', 'Total Items:')}</span>
                      <span className="font-mono tabular-nums font-semibold text-zinc-900">
                        {posSummary.totalItems}
                      </span>
                    </div>
                    <div className="flex justify-between text-zinc-600">
                      <span>{tr('মোট জোড়া:', 'Total Pairs:')}</span>
                      <span className="font-mono tabular-nums font-semibold text-zinc-900">
                        {posSummary.totalPairs}
                      </span>
                    </div>
                    <div className="flex justify-between text-zinc-600">
                      <span>{tr('সাবটোটাল:', 'Subtotal:')}</span>
                      <span className="font-mono tabular-nums font-semibold text-zinc-900">
                        {formatBDT(posSummary.subtotal)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-zinc-600">
                      <div className="flex items-center gap-2">
                        <span className="whitespace-nowrap">{tr('ডিসকাউন্ট (%):', 'Discount (%):')}</span>
                        <input
                          type="number"
                          min={0}
                          max={50}
                          value={posDiscountPct === 0 ? '' : posDiscountPct}
                          placeholder="0"
                          onChange={(e) =>
                            setPosDiscountPct(
                              Math.max(0, Math.min(50, Number(e.target.value || 0)))
                            )
                          }
                          className="w-20 px-2.5 py-1 text-right font-mono text-xs border border-zinc-200 rounded-lg focus:outline-none focus:border-[#4F46E5]"
                        />
                      </div>
                      <span className="font-mono text-xs text-rose-600 tabular-nums shrink-0">
                        - {formatBDT(posSummary.discountAmount)}
                      </span>
                    </div>

                    {/* Less Checkbox + Conditional Amount */}
                    <div className="space-y-2 pt-0.5">
                      <label className="inline-flex items-center gap-2 text-zinc-700 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={posLessEnabled}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setPosLessEnabled(checked);
                            if (!checked) setPosLessAmount(0);
                          }}
                          className="w-4 h-4 rounded border-zinc-300 text-[#4F46E5] focus:ring-[#4F46E5] cursor-pointer"
                        />
                        <span className="text-xs font-medium">
                          {tr(
                            'Less (রাউন্ড / অতিরিক্ত ছাড়)',
                            'Less (Round-off / Extra Discount)'
                          )}
                        </span>
                      </label>
                      {posLessEnabled && (
                        <div className="flex items-center justify-between gap-2 pl-6">
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-zinc-500 whitespace-nowrap">Less (৳):</span>
                            <input
                              type="number"
                              min={0}
                              max={Math.max(
                                0,
                                posSummary.subtotal - posSummary.discountAmount
                              )}
                              value={posLessAmount === 0 ? '' : posLessAmount}
                              placeholder="0"
                              onChange={(e) =>
                                setPosLessAmount(
                                  Math.max(0, Number(e.target.value || 0))
                                )
                              }
                              className="w-20 px-2 py-1 text-right font-mono text-xs border border-zinc-200 rounded-lg focus:outline-none focus:border-[#4F46E5]"
                            />
                          </div>
                          <span className="font-mono text-xs text-rose-600 tabular-nums shrink-0">
                            - {formatBDT(posSummary.lessAmount)}
                          </span>
                        </div>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs text-zinc-500 mb-1">
                        {tr('পেমেন্ট মাধ্যম', 'Payment Method')}
                      </label>
                      <select
                        value={posPayment}
                        onChange={(e) => setPosPayment(e.target.value)}
                        className="w-full px-3 py-2 text-xs border border-zinc-200 rounded-xl bg-white"
                      >
                        <option value="COD">{tr('ক্যাশ', 'Cash')}</option>
                        <option value="BKASH">bKash</option>
                        <option value="NAGAD">Nagad</option>
                        <option value="BANK_TRANSFER">
                          {tr('কার্ড / ব্যাংক', 'Card / Bank')}
                        </option>
                        <option value="CREDIT_DUE">{tr('বকেয়া (Due)', 'Credit Due')}</option>
                      </select>
                    </div>

                    <div className="pt-3 border-t border-zinc-200 space-y-2.5">
                      <div className="flex justify-between items-baseline">
                        <span className="font-bold text-[#4F46E5] text-base">
                          {tr('সর্বমোট বিল:', 'Grand Total:')}
                        </span>
                        <span className="font-mono text-xl font-bold text-[#4F46E5] tabular-nums">
                          {formatBDT(posSummary.total)}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-zinc-800 whitespace-nowrap">
                          {tr('পরিশোধিত টাকা:', 'Paid Amount:')}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            min={0}
                            max={posSummary.total}
                            value={posPaidAmount}
                            placeholder={tr('পরিশোধের পরিমাণ...', 'Paid amount...')}
                            onChange={(e) => setPosPaidAmount(e.target.value)}
                            className="w-32 px-2.5 py-1.5 text-right font-mono text-xs border border-zinc-200 rounded-lg focus:outline-none focus:border-[#4F46E5]"
                          />
                          {posSummary.total > 0 && (
                            <button
                              type="button"
                              onClick={() => setPosPaidAmount(String(posSummary.total))}
                              className="px-2 py-1.5 text-[11px] font-semibold text-[#4F46E5] bg-[#EEF0FF] hover:bg-[#dfe2ff] rounded-lg cursor-pointer whitespace-nowrap"
                            >
                              {tr('পূর্ণ', 'Full')}
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="pt-2 border-t border-dashed border-zinc-200 flex justify-between items-baseline text-xs">
                        <span className="font-semibold text-orange-600">
                          {tr('বাকি টাকা (Due):', 'Due Amount:')}
                        </span>
                        <span className="font-mono text-sm font-bold text-orange-600 tabular-nums">
                          {formatBDT(posSummary.dueAmount)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={posCart.length === 0}
                    onClick={handleCompleteSingleSale}
                    className="w-full py-3 px-4 text-sm font-semibold text-white bg-[#4F46E5] hover:bg-[#4338CA] rounded-xl disabled:opacity-40 cursor-pointer transition-colors"
                  >
                    {tr('বিক্রি সম্পন্ন করুন', 'Complete Sale')}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ================= 4B. SINGLE SALE LIST ================= */}
          {section === 'single-sale-list' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between gap-2 min-h-[40px]">
                <div className="relative flex-1 min-w-0 flex items-center justify-between gap-2 pr-11">
                  <h1 className="font-display text-lg sm:text-2xl font-bold text-zinc-900 truncate">
                    {tr('সিঙ্গেল সেল লিস্ট', 'Single Sale List')}
                  </h1>
                  <ExpandableSearch
                    value={singleSaleSearch}
                    onChange={setSingleSaleSearch}
                    placeholder={tr(
                      'গ্রাহকের নাম, মোবাইল, মেমো বা পণ্য খুঁজুন...',
                      'Search customer, phone, memo, or product...'
                    )}
                    expandedWidthClass="w-full sm:w-72 lg:w-80"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => selectSection('single-sale')}
                  className="min-h-[36px] sm:min-h-[38px] inline-flex items-center justify-center gap-1 px-3 sm:px-4 py-1.5 sm:py-2 text-xs font-semibold text-white bg-[#4F46E5] hover:bg-[#4338CA] rounded-xl cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span className="sm:hidden">{tr('নতুন সেল', 'New')}</span>
                  <span className="hidden sm:inline">{tr('নতুন সিঙ্গেল সেল', 'New Single Sale')}</span>
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2 sm:gap-4">
                <div className="bg-white border border-zinc-200 rounded-xl sm:rounded-2xl p-2.5 sm:p-5 text-center space-y-0.5 sm:space-y-1 min-w-0">
                  <p className="text-[10px] sm:text-xs text-zinc-500 truncate">
                    {tr('মোট অর্ডার', 'Total Orders')}
                  </p>
                  <p className="font-mono text-base sm:text-2xl font-bold text-[#4F46E5] tabular-nums">
                    {singleSaleStats.count}
                  </p>
                </div>
                <div className="bg-white border border-zinc-200 rounded-xl sm:rounded-2xl p-2.5 sm:p-5 text-center space-y-0.5 sm:space-y-1 min-w-0">
                  <p className="text-[10px] sm:text-xs text-zinc-500 truncate">
                    {tr('মোট বিক্রি', 'Total Sales')}
                  </p>
                  <p className="font-mono text-sm sm:text-2xl font-bold text-emerald-700 tabular-nums whitespace-nowrap">
                    {formatBDT(singleSaleStats.totalSales)}
                  </p>
                </div>
                <div className="bg-white border border-zinc-200 rounded-xl sm:rounded-2xl p-2.5 sm:p-5 text-center space-y-0.5 sm:space-y-1 min-w-0">
                  <p className="text-[10px] sm:text-xs text-zinc-500 truncate">
                    {tr('ডিসকাউন্ট ও ছাড়', 'Total Discount')}
                  </p>
                  <p className="font-mono text-sm sm:text-2xl font-bold text-rose-600 tabular-nums whitespace-nowrap">
                    {formatBDT(singleSaleStats.totalSavings)}
                  </p>
                </div>
              </div>

              {/* Mobile Single Sale Individual Cards */}
              <div className="md:hidden space-y-3">
                <div className="flex items-center justify-between px-1">
                  <span className="text-xs text-zinc-500 whitespace-nowrap">
                    {tr('ফিল্টারকৃত বিক্রয়:', 'Filtered sales:')}{' '}
                    <strong className="font-mono text-[#4F46E5]">
                      {singleSaleOrders.length} {tr('টি', '')}
                    </strong>
                  </span>
                </div>
                {singleSaleOrders.length === 0 ? (
                  <div className="bg-white border border-zinc-200 rounded-2xl py-10 px-4 text-center text-xs text-zinc-500">
                    {tr('কোনো সিঙ্গেল সেল পাওয়া যায়নি।', 'No single sales found.')}
                  </div>
                ) : (
                  singleSaleOrders.map((o) => (
                    <div
                      key={o.id}
                      className="bg-white border border-zinc-200 rounded-2xl p-4 shadow-xs space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-semibold text-sm text-zinc-900">
                            {o.customerName}
                          </p>
                          <p className="text-xs font-mono text-zinc-500 mt-1.5">
                            {o.memo?.memoNumber || o.orderNumber} · {o.customerPhone}
                          </p>
                          <p className="text-[11px] text-zinc-500 mt-1">
                            {new Date(o.createdAt).toLocaleDateString('en-GB')}{' '}
                            {new Date(o.createdAt).toLocaleTimeString()} ·{' '}
                            {o.paymentMethod}
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="font-mono text-sm font-bold text-[#4F46E5]">
                            {formatBDT(o.totalAmount)}
                          </p>
                          {(o.discountAmount > 0 || o.lessAmount > 0) && (
                            <div className="text-[11px] font-mono text-rose-600 leading-tight mt-1.5 space-y-1">
                              {o.discountAmount > 0 && (
                                <p className="whitespace-nowrap">
                                  {tr('ছাড়', 'Disc')}: {formatBDT(o.discountAmount)}
                                </p>
                              )}
                              {o.lessAmount > 0 && (
                                <p className="whitespace-nowrap">
                                  Less: {formatBDT(o.lessAmount)}
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                      <p className="text-xs text-zinc-600 bg-zinc-50 px-3 py-2 rounded-lg">
                        {o.items
                          .map((i) =>
                            `${i.productTitle}${!isUnsizedValue(i.size) ? ` (${i.size})` : ''} × ${i.quantity}`
                          )
                          .join(', ')}
                      </p>
                      {o.dueAmount > 0 && (
                        <p className="text-[11px] font-mono font-semibold text-orange-600">
                          {tr('জমা:', 'Paid:')} {formatBDT(o.paidAmount)} ·{' '}
                          {tr('বাকি:', 'Due:')} {formatBDT(o.dueAmount)}
                        </p>
                      )}
                      {(o.status === 'RETURNED' || o.status === 'PARTIAL_RETURN') && (
                        <p className="text-[11px] font-mono font-semibold text-rose-600">
                          {o.status === 'RETURNED'
                            ? tr('সম্পূর্ণ রিটার্নড', 'RETURNED')
                            : tr('আংশিক রিটার্নড', 'PARTIAL RETURN')}
                          {o.refundedAmount > 0
                            ? ` · ${tr('রিফান্ড:', 'Refund:')} ${formatBDT(o.refundedAmount)}`
                            : ''}
                        </p>
                      )}
                      <div className="flex items-center gap-2">
                        {o.memo && (
                          <button
                            type="button"
                            onClick={() => setActiveMemo(o.memo)}
                            className="flex-1 min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#4F46E5] bg-[#EEF0FF] rounded-lg cursor-pointer"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            {tr('মেমো দেখুন', 'View Memo')}
                          </button>
                        )}
                        {o.dueAmount > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setDueOrder(o);
                              setDuePayAmount(o.dueAmount);
                            }}
                            className="min-h-[38px] inline-flex items-center justify-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-600 rounded-lg cursor-pointer"
                          >
                            <CreditCard className="w-3.5 h-3.5" />
                            {tr('আদায়', 'Collect')}
                          </button>
                        )}
                        {canOrderReturn(o) && (
                          <button
                            type="button"
                            onClick={() => openReturnModal(o)}
                            className="min-h-[38px] inline-flex items-center justify-center gap-1 px-3.5 py-1.5 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-lg cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            {tr('রিটার্ন', 'Return')}
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="hidden md:block bg-white border border-zinc-200 rounded-2xl p-6 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-zinc-500 whitespace-nowrap">
                    {tr('ফিল্টারকৃত বিক্রয়:', 'Filtered sales:')}{' '}
                    <strong className="font-mono text-[#4F46E5]">
                      {singleSaleOrders.length} {tr('টি', '')}
                    </strong>
                  </span>
                </div>

                {/* Desktop Table */}
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="bg-zinc-50 border-b border-zinc-200 text-xs text-zinc-500">
                        <th className="py-3 px-4 font-medium">
                          {tr('তারিখ ও সময়', 'Date & Time')}
                        </th>
                        <th className="py-3 px-4 font-medium">
                          {tr('অর্ডার / মেমো', 'Order / Memo')}
                        </th>
                        <th className="py-3 px-4 font-medium">
                          {tr('গ্রাহক ও মোবাইল', 'Customer & Phone')}
                        </th>
                        <th className="py-3 px-4 font-medium">
                          {tr('পণ্যসমূহ', 'Products')}
                        </th>
                        <th className="py-3 px-4 font-medium text-right">
                          {tr('ডিসকাউন্ট ও Less', 'Discount & Less')}
                        </th>
                        <th className="py-3 px-4 font-medium text-right">
                          {tr('সর্বমোট বিল (৳)', 'Grand Total (৳)')}
                        </th>
                        <th className="py-3 px-4 font-medium text-right">
                          {tr('অ্যাকশন', 'Action')}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100">
                      {singleSaleOrders.length === 0 ? (
                        <tr>
                          <td
                            colSpan={7}
                            className="py-10 text-center text-xs text-zinc-500"
                          >
                            {tr('কোনো সিঙ্গেল সেল পাওয়া যায়নি।', 'No single sales found.')}
                          </td>
                        </tr>
                      ) : (
                        singleSaleOrders.map((o) => (
                          <tr key={o.id} className="hover:bg-zinc-50">
                            <td className="py-3 px-4 text-xs text-zinc-700 whitespace-nowrap">
                              {new Date(o.createdAt).toLocaleDateString('en-GB')}
                              <span className="block text-[11px] text-zinc-400">
                                {new Date(o.createdAt).toLocaleTimeString()}
                              </span>
                            </td>
                            <td className="py-3 px-4 font-mono text-xs">
                              <p className="font-semibold text-zinc-900">
                                {o.memo?.memoNumber || o.orderNumber}
                              </p>
                              <span className="text-[11px] text-zinc-500">
                                {o.paymentMethod}
                              </span>
                            </td>
                            <td className="py-3 px-4">
                              <p className="font-medium text-zinc-900">
                                {o.customerName}
                              </p>
                              <p className="text-xs font-mono text-zinc-500">
                                {o.customerPhone}
                              </p>
                            </td>
                            <td className="py-3 px-4 text-xs text-zinc-600 max-w-xs">
                              {o.items
                                .map(
                                  (i) =>
                                    `${i.productTitle}${!isUnsizedValue(i.size) ? ` (${i.size})` : ''} × ${i.quantity}`
                                )
                                .join(', ')}
                            </td>
                            <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                              <span className="text-zinc-600 block">
                                {tr('ছাড়:', 'Disc:')} {formatBDT(o.discountAmount || 0)}
                              </span>
                              {o.lessAmount > 0 && (
                                <span className="text-rose-600 block">
                                  Less: {formatBDT(o.lessAmount)}
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-[#4F46E5]">
                              <span>{formatBDT(o.totalAmount)}</span>
                              {o.dueAmount > 0 && (
                                <span className="block text-[10px] font-semibold text-orange-600 mt-0.5">
                                  {tr('বাকি:', 'Due:')} {formatBDT(o.dueAmount)}
                                </span>
                              )}
                              {(o.status === 'RETURNED' || o.status === 'PARTIAL_RETURN') && (
                                <span className="block text-[10px] font-semibold text-rose-600 mt-0.5">
                                  {o.status}
                                  {o.refundedAmount > 0 ? ` (-${formatBDT(o.refundedAmount)})` : ''}
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-4 text-right">
                              <div className="inline-flex flex-col items-stretch gap-1.5 min-w-[82px]">
                                {o.memo && (
                                  <button
                                    type="button"
                                    onClick={() => setActiveMemo(o.memo)}
                                    className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#4F46E5] bg-[#EEF0FF] hover:bg-[#dfe2ff] rounded-lg cursor-pointer whitespace-nowrap"
                                  >
                                    <FileText className="w-3.5 h-3.5" />
                                    {tr('মেমো', 'Memo')}
                                  </button>
                                )}
                                {o.dueAmount > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setDueOrder(o);
                                      setDuePayAmount(o.dueAmount);
                                    }}
                                    className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg cursor-pointer whitespace-nowrap"
                                  >
                                    <CreditCard className="w-3.5 h-3.5" />
                                    {tr('আদায়', 'Collect')}
                                  </button>
                                )}
                                {canOrderReturn(o) && (
                                  <button
                                    type="button"
                                    onClick={() => openReturnModal(o)}
                                    className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-lg cursor-pointer whitespace-nowrap"
                                  >
                                    <RotateCcw className="w-3.5 h-3.5" />
                                    {tr('রিটার্ন', 'Return')}
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ================= 5A. WHOLESALE SALE POS ================= */}
          {section === 'wholesale-sale' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h1 className="font-display text-2xl font-bold text-zinc-900">
                  {tr('হোলসেল সেল (Wholesale Sale)', 'Wholesale Sale POS')}
                </h1>
                <button
                  type="button"
                  onClick={() => setShowAddPartner(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#4F46E5] hover:bg-[#4338CA] rounded-xl cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" />
                  {tr('নতুন হোলসেল পার্টনার', 'New Wholesale Partner')}
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-8 space-y-6">
                  {/* Wholesale Buyer Info */}
                  <div className="bg-white border border-zinc-200 rounded-2xl p-6 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <h2 className="font-display text-base font-bold text-zinc-900">
                        {tr('ক্রেতা / পার্টনারের তথ্য', 'Wholesale Buyer Information')}
                      </h2>
                      <div className="w-full sm:w-72">
                        <select
                          value={wsPosWholesalerId}
                          onChange={(e) => handleSelectWsPosPartner(e.target.value)}
                          className="w-full px-3 py-2 text-xs border border-zinc-200 rounded-xl bg-white focus:outline-none focus:border-[#4F46E5]"
                        >
                          <option value="">
                            {tr(
                              '-- রেজিস্টার্ড পার্টনার বাছুন (ঐচ্ছিক) --',
                              '-- Select Partner (Optional) --'
                            )}
                          </option>
                          {approvedWholesalers.map((w) => (
                            <option key={w.id} value={w.id}>
                              {w.companyName || w.name} ({w.phone || w.email})
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                      <div>
                        <label className="block text-xs text-zinc-600 mb-1">
                          {tr('ক্রেতা / দোকানের নাম (ঐচ্ছিক)', 'Buyer / Shop Name (Optional)')}
                        </label>
                        <input
                          type="text"
                          value={wsPosCustomerName}
                          onChange={(e) => setWsPosCustomerName(e.target.value)}
                          placeholder={tr('নাম বা দোকানের নাম...', 'Enter buyer or shop name...')}
                          className="w-full px-3.5 py-2.5 text-sm border border-zinc-200 rounded-xl focus:outline-none focus:border-[#4F46E5]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-zinc-600 mb-1">
                          {tr('মোবাইল নম্বর (ঐচ্ছিক)', 'Mobile Number (Optional)')}
                        </label>
                        <input
                          type="tel"
                          value={wsPosCustomerPhone}
                          onChange={(e) => setWsPosCustomerPhone(e.target.value)}
                          placeholder={tr('নম্বর লিখুন...', 'Enter phone number...')}
                          className="w-full px-3.5 py-2.5 text-sm border border-zinc-200 rounded-xl focus:outline-none focus:border-[#4F46E5]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-zinc-600 mb-1">
                          {tr('ঠিকানা / মার্কেট (ঐচ্ছিক)', 'Address / Market (Optional)')}
                        </label>
                        <input
                          type="text"
                          value={wsPosAddress}
                          onChange={(e) => setWsPosAddress(e.target.value)}
                          placeholder={tr('এলাকা বা মার্কেট...', 'Area or market...')}
                          className="w-full px-3.5 py-2.5 text-sm border border-zinc-200 rounded-xl focus:outline-none focus:border-[#4F46E5]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-zinc-600 mb-1">
                          {tr('পূর্বের বকেয়া (Previous Due)', 'Previous Due (৳)')}
                        </label>
                        <div
                          className={`w-full px-3.5 py-2.5 text-sm font-mono font-bold tabular-nums rounded-xl border ${
                            wsPosSummary.previousDue > 0
                              ? 'bg-amber-50 border-amber-200 text-amber-800'
                              : 'bg-zinc-50 border-zinc-200 text-zinc-500'
                          }`}
                        >
                          {formatBDT(wsPosSummary.previousDue)}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Product Selector + Cart */}
                  <div className="bg-white border border-zinc-200 rounded-2xl p-6 space-y-5">
                    <div className="flex items-center justify-between gap-3">
                      <h2 className="font-display text-base font-bold text-zinc-900">
                        {tr('পাইকারি পণ্য নির্বাচন করুন', 'Select Wholesale Products')}
                      </h2>
                      <button
                        type="button"
                        onClick={handleOpenWsProductPicker}
                        className="min-h-[38px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#4F46E5] hover:bg-[#4338CA] rounded-xl cursor-pointer whitespace-nowrap shadow-xs"
                      >
                        <PackagePlus className="w-4 h-4" />
                        {tr('পণ্য নির্বাচন', 'Select Products')}
                      </button>
                    </div>
                    <div className="relative">
                      <input
                        type="text"
                        value={wsPosSearch}
                        onChange={(e) => setWsPosSearch(e.target.value)}
                        placeholder={tr(
                          'পণ্যের নাম বা SKU লিখে খুঁজুন...',
                          'Search product name or SKU...'
                        )}
                        className="w-full px-3.5 py-2.5 text-sm border border-zinc-200 rounded-xl focus:outline-none focus:border-[#4F46E5]"
                      />
                      {wsPosSearchResults.length > 0 && (
                        <div className="absolute z-20 mt-1 w-full bg-white border border-zinc-200 rounded-xl shadow-lg divide-y divide-zinc-100 max-h-64 overflow-y-auto">
                          {wsPosSearchResults.map((p) => {
                            const inCartQty =
                              wsPosCart.find((c) => c.product.id === p.id)?.quantity || 0;
                            const remaining = Math.max(0, p.totalAvailable - inCartQty);
                            const primarySku = p.variants[0]?.sku || '';
                            return (
                              <button
                                key={p.id}
                                type="button"
                                disabled={remaining <= 0}
                                onClick={() => handleAddWsPosItem(p)}
                                className="w-full px-4 py-2.5 text-left flex items-center justify-between hover:bg-zinc-50 disabled:opacity-45 cursor-pointer text-sm"
                              >
                                <div>
                                  <span className="font-medium text-zinc-900">
                                    {p.title}
                                  </span>
                                  <span className="text-xs font-mono text-zinc-500 ml-2">
                                    {p.category}
                                    {primarySku ? ` · ${primarySku}` : ''}
                                  </span>
                                </div>
                                <div className="text-right font-mono text-xs">
                                  <span className="font-bold text-[#4F46E5]">
                                    {formatBDT(p.minWholesalePrice)}
                                  </span>
                                  <span
                                    className={`ml-2 ${
                                      remaining <= 0 ? 'text-rose-600 font-semibold' : 'text-zinc-500'
                                    }`}
                                  >
                                    ({tr('স্টক', 'Stock')}: {remaining})
                                  </span>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <div className="space-y-3">
                      <h3 className="text-sm font-semibold text-zinc-900">
                        {tr('হোলসেল কার্ট (Cart)', 'Wholesale Cart')}
                      </h3>

                      {/* Mobile Wholesale POS Cart Cards */}
                      <div className="md:hidden divide-y divide-zinc-100 border border-zinc-200 rounded-xl">
                        {wsPosCart.length === 0 ? (
                          <div className="py-8 text-center text-xs text-zinc-500">
                            {tr('কার্টে কোনো পণ্য নেই', 'No products in cart')}
                          </div>
                        ) : (
                          wsPosCart.map((c) => (
                            <div key={c.product.id} className="p-3.5 space-y-2.5">
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <p className="font-medium text-sm text-zinc-900 truncate">
                                    {c.product.title}
                                  </p>
                                  <p className="text-xs font-mono text-zinc-500">
                                    {c.product.category} ({tr('স্টক', 'Stock')}:{' '}
                                    {Math.max(0, c.product.totalAvailable - c.quantity)})
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setWsPosCart((prev) =>
                                      prev.filter((i) => i.product.id !== c.product.id)
                                    )
                                  }
                                  aria-label="Remove item"
                                  className="min-h-[36px] min-w-[36px] flex items-center justify-center text-zinc-400 hover:text-rose-600 cursor-pointer shrink-0"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                              <div className="space-y-2">
                                <div className="flex items-center gap-2">
                                  <div className="inline-flex items-center border border-zinc-200 rounded-lg bg-white overflow-hidden h-9">
                                    <button
                                      type="button"
                                      disabled={c.quantity <= 1}
                                      onClick={() =>
                                        setWsPosCart((prev) =>
                                          prev.map((item) =>
                                            item.product.id === c.product.id
                                              ? {
                                                  ...item,
                                                  quantity: Math.max(1, c.quantity - 6),
                                                }
                                              : item
                                          )
                                        )
                                      }
                                      aria-label={tr('৬ জোড়া কমান', 'Decrease by 6')}
                                      className="h-full w-9 flex items-center justify-center text-zinc-600 hover:bg-zinc-100 disabled:opacity-35 cursor-pointer"
                                    >
                                      <Minus className="w-3.5 h-3.5" />
                                    </button>
                                    <input
                                      type="text"
                                      inputMode="numeric"
                                      value={c.quantity > 0 ? String(c.quantity) : ''}
                                      placeholder="0"
                                      onFocus={(e) => e.currentTarget.select()}
                                      onClick={(e) => e.currentTarget.select()}
                                      onChange={(e) => {
                                        const digits = e.target.value.replace(/\D/g, '');
                                        const val =
                                          digits === ''
                                            ? 0
                                            : Math.min(
                                                c.product.totalAvailable,
                                                parseInt(digits, 10)
                                              );
                                        setWsPosCart((prev) =>
                                          prev.map((item) =>
                                            item.product.id === c.product.id
                                              ? { ...item, quantity: val }
                                              : item
                                          )
                                        );
                                      }}
                                      onBlur={() => {
                                        if (c.quantity < 1) {
                                          setWsPosCart((prev) =>
                                            prev.map((item) =>
                                              item.product.id === c.product.id
                                                ? { ...item, quantity: 1 }
                                                : item
                                            )
                                          );
                                        }
                                      }}
                                      className="w-12 h-full px-1 text-center font-mono text-xs border-x border-zinc-200 focus:outline-none"
                                    />
                                    <button
                                      type="button"
                                      disabled={c.quantity >= c.product.totalAvailable}
                                      onClick={() =>
                                        setWsPosCart((prev) =>
                                          prev.map((item) =>
                                            item.product.id === c.product.id
                                              ? {
                                                  ...item,
                                                  quantity: Math.min(
                                                    c.product.totalAvailable,
                                                    c.quantity + 6
                                                  ),
                                                }
                                              : item
                                          )
                                        )
                                      }
                                      aria-label={tr('৬ জোড়া বাড়ান', 'Increase by 6')}
                                      className="h-full w-9 flex items-center justify-center text-zinc-600 hover:bg-zinc-100 disabled:opacity-35 cursor-pointer"
                                    >
                                      <Plus className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>
                                <div className="flex items-center justify-between gap-2 pt-0.5 font-mono tabular-nums border-t border-zinc-100">
                                  <span className="text-[11px] text-zinc-500">
                                    {formatBDT(c.product.minWholesalePrice)} × {c.quantity}
                                  </span>
                                  <span className="text-sm font-bold text-zinc-900">
                                    {formatBDT(c.product.minWholesalePrice * c.quantity)}
                                  </span>
                                </div>
                              </div>
                            </div>
                          ))
                        )}
                      </div>

                      {/* Desktop Wholesale POS Cart Table */}
                      <div className="hidden md:block overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs sm:text-sm">
                          <thead>
                            <tr className="border-b border-zinc-200 bg-zinc-50 text-xs text-zinc-500">
                              <th className="py-2.5 px-3 font-medium">
                                {tr('পণ্য', 'Product')}
                              </th>
                              <th className="py-2.5 px-3 font-medium text-right">
                                {tr('স্টক আছে', 'In Stock')}
                              </th>
                              <th className="py-2.5 px-3 font-medium text-right">
                                {tr('বিক্রয় পরিমাণ', 'Sale Qty')}
                              </th>
                              <th className="py-2.5 px-3 font-medium text-right">
                                {tr('পাইকারি মূল্য (৳)', 'Wholesale Rate (৳)')}
                              </th>
                              <th className="py-2.5 px-3 font-medium text-right">
                                {tr('মোট (৳)', 'Total (৳)')}
                              </th>
                              <th className="py-2.5 px-3 font-medium text-right">
                                {tr('অ্যাকশন', 'Action')}
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-zinc-100">
                            {wsPosCart.length === 0 ? (
                              <tr>
                                <td
                                  colSpan={6}
                                  className="py-8 text-center text-xs text-zinc-500"
                                >
                                  {tr('কার্টে কোনো পণ্য নেই', 'No products in cart')}
                                </td>
                              </tr>
                            ) : (
                              wsPosCart.map((c) => (
                                <tr key={c.product.id}>
                                  <td className="py-2.5 px-3">
                                    <p className="font-medium text-zinc-900">
                                      {c.product.title}
                                    </p>
                                    <p className="text-xs font-mono text-zinc-500">
                                      {c.product.gender} · {c.product.category}
                                    </p>
                                  </td>
                                  <td
                                    className={`py-2.5 px-3 text-right font-mono tabular-nums ${
                                      c.product.totalAvailable - c.quantity <= 0
                                        ? 'text-rose-600 font-semibold'
                                        : 'text-zinc-600'
                                    }`}
                                  >
                                    {Math.max(0, c.product.totalAvailable - c.quantity)}
                                  </td>
                                  <td className="py-2.5 px-3 text-right">
                                    <div className="inline-flex items-center border border-zinc-200 rounded-lg bg-white overflow-hidden">
                                      <button
                                        type="button"
                                        disabled={c.quantity <= 1}
                                        onClick={() =>
                                          setWsPosCart((prev) =>
                                            prev.map((item) =>
                                              item.product.id === c.product.id
                                                ? {
                                                    ...item,
                                                    quantity: Math.max(
                                                      1,
                                                      c.quantity - 6
                                                    ),
                                                  }
                                                : item
                                            )
                                          )
                                        }
                                        aria-label={tr('৬ জোড়া কমান', 'Decrease by 6')}
                                        className="h-8 w-8 flex items-center justify-center text-zinc-600 hover:bg-zinc-100 disabled:opacity-35 cursor-pointer"
                                      >
                                        <Minus className="w-3.5 h-3.5" />
                                      </button>
                                      <input
                                        type="text"
                                        inputMode="numeric"
                                        value={c.quantity > 0 ? String(c.quantity) : ''}
                                        placeholder="0"
                                        onFocus={(e) => e.currentTarget.select()}
                                        onClick={(e) => e.currentTarget.select()}
                                        onChange={(e) => {
                                          const digits = e.target.value.replace(/\D/g, '');
                                          const val =
                                            digits === ''
                                              ? 0
                                              : Math.min(
                                                  c.product.totalAvailable,
                                                  parseInt(digits, 10)
                                                );
                                          setWsPosCart((prev) =>
                                            prev.map((item) =>
                                              item.product.id === c.product.id
                                                ? { ...item, quantity: val }
                                                : item
                                            )
                                          );
                                        }}
                                        onBlur={() => {
                                          if (c.quantity < 1) {
                                            setWsPosCart((prev) =>
                                              prev.map((item) =>
                                                item.product.id === c.product.id
                                                  ? { ...item, quantity: 1 }
                                                  : item
                                              )
                                            );
                                          }
                                        }}
                                        className="w-12 h-8 px-1 py-1 text-center font-mono text-xs border-x border-zinc-200 focus:outline-none"
                                      />
                                      <button
                                        type="button"
                                        disabled={c.quantity >= c.product.totalAvailable}
                                        onClick={() =>
                                          setWsPosCart((prev) =>
                                            prev.map((item) =>
                                              item.product.id === c.product.id
                                                ? {
                                                    ...item,
                                                    quantity: Math.min(
                                                      c.product.totalAvailable,
                                                      c.quantity + 6
                                                    ),
                                                  }
                                                : item
                                            )
                                          )
                                        }
                                        aria-label={tr('৬ জোড়া বাড়ান', 'Increase by 6')}
                                        className="h-8 w-8 flex items-center justify-center text-zinc-600 hover:bg-zinc-100 disabled:opacity-35 cursor-pointer"
                                      >
                                        <Plus className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </td>
                                  <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                                    {formatBDT(c.product.minWholesalePrice)}
                                  </td>
                                  <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold">
                                    {formatBDT(c.product.minWholesalePrice * c.quantity)}
                                  </td>
                                  <td className="py-2.5 px-3 text-right">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setWsPosCart((prev) =>
                                          prev.filter((i) => i.product.id !== c.product.id)
                                        )
                                      }
                                      className="p-1.5 text-zinc-400 hover:text-rose-600 cursor-pointer"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right Wholesale Sale Summary Card */}
                <div className="lg:col-span-4 bg-white border border-zinc-200 rounded-2xl p-6 space-y-4">
                  <h2 className="font-display text-lg font-bold text-zinc-900">
                    {tr('হোলসেল বিক্রয় সারসংক্ষেপ', 'Wholesale Sale Summary')}
                  </h2>

                  <div className="space-y-3 text-sm pt-2">
                    <div className="flex justify-between text-zinc-600">
                      <span>{tr('মোট আইটেম:', 'Total Items:')}</span>
                      <span className="font-mono tabular-nums font-semibold text-zinc-900">
                        {wsPosSummary.totalItems}
                      </span>
                    </div>
                    <div className="flex justify-between text-zinc-600">
                      <span>{tr('মোট জোড়া:', 'Total Pairs:')}</span>
                      <span className="font-mono tabular-nums font-semibold text-zinc-900">
                        {wsPosSummary.totalPairs}
                      </span>
                    </div>
                    <div className="flex justify-between text-zinc-600">
                      <span>{tr('সাবটোটাল (পাইকারি):', 'Subtotal (Wholesale):')}</span>
                      <span className="font-mono tabular-nums font-semibold text-zinc-900">
                        {formatBDT(wsPosSummary.subtotal)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-zinc-600">
                      <div className="flex items-center gap-2">
                        <span className="whitespace-nowrap">{tr('ডিসকাউন্ট (%):', 'Discount (%):')}</span>
                        <input
                          type="number"
                          min={0}
                          max={50}
                          value={wsPosDiscountPct === 0 ? '' : wsPosDiscountPct}
                          placeholder="0"
                          onChange={(e) =>
                            setWsPosDiscountPct(
                              Math.max(0, Math.min(50, Number(e.target.value || 0)))
                            )
                          }
                          className="w-20 px-2.5 py-1 text-right font-mono text-xs border border-zinc-200 rounded-lg focus:outline-none focus:border-[#4F46E5]"
                        />
                      </div>
                      <span className="font-mono text-xs text-rose-600 tabular-nums shrink-0">
                        - {formatBDT(wsPosSummary.discountAmount)}
                      </span>
                    </div>

                    {/* Less Checkbox + Conditional Amount */}
                    <div className="space-y-2 pt-0.5">
                      <label className="inline-flex items-center gap-2 text-zinc-700 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={wsPosLessEnabled}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setWsPosLessEnabled(checked);
                            if (!checked) setWsPosLessAmount(0);
                          }}
                          className="w-4 h-4 rounded border-zinc-300 text-[#4F46E5] focus:ring-[#4F46E5] cursor-pointer"
                        />
                        <span className="text-xs font-medium">
                          {tr(
                            'Less (রাউন্ড / অতিরিক্ত ছাড়)',
                            'Less (Round-off / Extra Discount)'
                          )}
                        </span>
                      </label>
                      {wsPosLessEnabled && (
                        <div className="flex items-center justify-between gap-2 pl-6">
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-zinc-500 whitespace-nowrap">Less (৳):</span>
                            <input
                              type="number"
                              min={0}
                              max={Math.max(
                                0,
                                wsPosSummary.subtotal - wsPosSummary.discountAmount
                              )}
                              value={wsPosLessAmount === 0 ? '' : wsPosLessAmount}
                              placeholder="0"
                              onChange={(e) =>
                                setWsPosLessAmount(
                                  Math.max(0, Number(e.target.value || 0))
                                )
                              }
                              className="w-20 px-2 py-1 text-right font-mono text-xs border border-zinc-200 rounded-lg focus:outline-none focus:border-[#4F46E5]"
                            />
                          </div>
                          <span className="font-mono text-xs text-rose-600 tabular-nums shrink-0">
                            - {formatBDT(wsPosSummary.lessAmount)}
                          </span>
                        </div>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs text-zinc-500 mb-1">
                        {tr('পেমেন্ট মাধ্যম', 'Payment Method')}
                      </label>
                      <select
                        value={wsPosPayment}
                        onChange={(e) => setWsPosPayment(e.target.value)}
                        className="w-full px-3 py-2 text-xs border border-zinc-200 rounded-xl bg-white"
                      >
                        <option value="COD">{tr('নগদ ক্যাশ', 'Cash')}</option>
                        <option value="BKASH">bKash</option>
                        <option value="NAGAD">Nagad</option>
                        <option value="BANK_TRANSFER">
                          {tr('কার্ড / ব্যাংক', 'Card / Bank')}
                        </option>
                        <option value="CREDIT_DUE">{tr('বকেয়া (Due)', 'Credit Due')}</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs text-zinc-500 mb-1">
                        {tr('নোট / পরিবহন তথ্য (ঐচ্ছিক)', 'Note / Courier Info (Optional)')}
                      </label>
                      <input
                        type="text"
                        value={wsPosNote}
                        onChange={(e) => setWsPosNote(e.target.value)}
                        placeholder={tr('যেমন: কার্টন / ট্রান্সপোর্ট নোট...', 'e.g., Carton or transport note...')}
                        className="w-full px-3 py-2 text-xs border border-zinc-200 rounded-xl focus:outline-none focus:border-[#4F46E5]"
                      />
                    </div>

                    <div className="pt-3 border-t border-zinc-200 space-y-2.5">
                      <div className="flex justify-between items-baseline">
                        <span className="font-bold text-[#4F46E5] text-base">
                          {tr('সর্বমোট বিল:', 'Grand Total:')}
                        </span>
                        <span className="font-mono text-xl font-bold text-[#4F46E5] tabular-nums">
                          {formatBDT(wsPosSummary.total)}
                        </span>
                      </div>

                      {wsPosSummary.previousDue > 0 && (
                        <>
                          <div className="flex justify-between items-baseline text-xs text-amber-700 font-semibold">
                            <span>{tr('পূর্বের বকেয়া (Previous Due):', 'Previous Due:')}</span>
                            <span className="font-mono tabular-nums">
                              + {formatBDT(wsPosSummary.previousDue)}
                            </span>
                          </div>
                          <div className="flex justify-between items-baseline pt-1.5 border-t border-dashed border-zinc-200 text-sm font-bold text-zinc-900">
                            <span>{tr('মোট প্রদেয় (বকেয়াসহ):', 'Total Payable:')}</span>
                            <span className="font-mono tabular-nums">
                              {formatBDT(wsPosSummary.totalPayableWithPrevious)}
                            </span>
                          </div>
                        </>
                      )}

                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-zinc-800 whitespace-nowrap">
                          {tr('পরিশোধিত টাকা:', 'Paid Amount:')}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            min={0}
                            max={wsPosSummary.totalPayableWithPrevious}
                            value={wsPosPaidAmount}
                            placeholder={tr('পরিশোধের পরিমাণ...', 'Paid amount...')}
                            onChange={(e) => setWsPosPaidAmount(e.target.value)}
                            className="w-32 px-2.5 py-1.5 text-right font-mono text-xs border border-zinc-200 rounded-lg focus:outline-none focus:border-[#4F46E5]"
                          />
                          {wsPosSummary.totalPayableWithPrevious > 0 && (
                            <button
                              type="button"
                              onClick={() =>
                                setWsPosPaidAmount(
                                  String(wsPosSummary.totalPayableWithPrevious)
                                )
                              }
                              className="px-2 py-1.5 text-[11px] font-semibold text-[#4F46E5] bg-[#EEF0FF] hover:bg-[#dfe2ff] rounded-lg cursor-pointer whitespace-nowrap"
                            >
                              {tr('পূর্ণ', 'Full')}
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="pt-2 border-t border-dashed border-zinc-200 flex justify-between items-baseline text-xs">
                        <span className="font-semibold text-orange-600">
                          {wsPosSummary.previousDue > 0
                            ? tr('সর্বমোট বাকি (Total Due):', 'Total Balance Due:')
                            : tr('বাকি টাকা (Due):', 'Due Amount:')}
                        </span>
                        <span className="font-mono text-sm font-bold text-orange-600 tabular-nums">
                          {formatBDT(wsPosSummary.totalDueWithPrevious)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={wsPosCart.length === 0 || wsPosSubmitting}
                    onClick={handleCompleteWholesaleSale}
                    className="w-full py-3 px-4 text-sm font-semibold text-white bg-[#4F46E5] hover:bg-[#4338CA] rounded-xl disabled:opacity-40 cursor-pointer transition-colors"
                  >
                    {wsPosSubmitting
                      ? tr('সম্পন্ন হচ্ছে...', 'Completing...')
                      : tr('হোলসেল বিক্রি সম্পন্ন করুন', 'Complete Wholesale Sale')}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ================= 5B. WHOLESALE SALE LIST ================= */}
          {section === 'wholesale-sale-list' && (
            <div className="space-y-6">
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2.5">
                  <h1 className="font-display text-lg sm:text-2xl font-bold text-zinc-900 truncate">
                    {tr('হোলসেল সেল লিস্ট', 'Wholesale Sale List')}
                  </h1>
                  <button
                    type="button"
                    onClick={() => selectSection('wholesale-sale')}
                    className="min-h-[36px] sm:min-h-[38px] inline-flex items-center justify-center gap-1 px-3 sm:px-4 py-1.5 sm:py-2 text-xs font-semibold text-white bg-[#4F46E5] hover:bg-[#4338CA] rounded-xl cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    <span className="sm:hidden">{tr('নতুন সেল', 'New')}</span>
                    <span className="hidden sm:inline">{tr('নতুন হোলসেল সেল', 'New Wholesale Sale')}</span>
                  </button>
                </div>
                <p className="text-xs text-zinc-500">
                  {tr(
                    'হোলসেলারদের সকল পণ্য ক্রয় ও বকেয়া টাকা পরিশোধের সমন্বিত তালিকা',
                    'Combined ledger of wholesaler product purchases and due payment collections'
                  )}
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2 sm:gap-4">
                <div className="bg-white border border-zinc-200 rounded-xl sm:rounded-2xl p-2.5 sm:p-5 text-center space-y-0.5 sm:space-y-1 min-w-0">
                  <p className="text-[10px] sm:text-xs text-zinc-500 truncate">
                    {tr('মোট এন্ট্রি', 'Total Entries')}
                  </p>
                  <p className="font-mono text-base sm:text-2xl font-bold text-[#4F46E5] tabular-nums">
                    {wholesaleSaleStats.totalEntries}
                  </p>
                  <p className="hidden sm:block text-[11px] font-mono text-zinc-500">
                    {tr('ক্রয়:', 'Purchases:')} {wholesaleSaleStats.count} ·{' '}
                    {tr('বকেয়া আদায়:', 'Due Paid:')} {wholesaleSaleStats.duePaymentCount}
                  </p>
                </div>
                <div className="bg-white border border-zinc-200 rounded-xl sm:rounded-2xl p-2.5 sm:p-5 text-center space-y-0.5 sm:space-y-1 min-w-0">
                  <p className="text-[10px] sm:text-xs text-zinc-500 truncate">
                    {tr('মোট বিক্রি', 'Wholesale Sales')}
                  </p>
                  <p className="font-mono text-sm sm:text-2xl font-bold text-emerald-700 tabular-nums whitespace-nowrap">
                    {formatBDT(wholesaleSaleStats.totalSales)}
                  </p>
                </div>
                <div className="bg-white border border-zinc-200 rounded-xl sm:rounded-2xl p-2.5 sm:p-5 text-center space-y-0.5 sm:space-y-1 min-w-0">
                  <p className="text-[10px] sm:text-xs text-zinc-500 truncate">
                    {tr('মোট বকেয়া', 'Total Due')}
                  </p>
                  <p className="font-mono text-sm sm:text-2xl font-bold text-rose-600 tabular-nums whitespace-nowrap">
                    {formatBDT(wholesaleSaleStats.totalDue)}
                  </p>
                </div>
              </div>

              <div className="bg-white border border-zinc-200 rounded-2xl p-4 sm:p-6 space-y-4">
                <div className="relative flex items-center justify-between gap-2 min-h-[38px] pr-11">
                  <span className="text-xs text-zinc-500 whitespace-nowrap">
                    {tr('ফিল্টারকৃত এন্ট্রি:', 'Filtered entries:')}{' '}
                    <strong className="font-mono text-[#4F46E5]">
                      {wholesaleSaleEntries.length} {tr('টি', '')}
                    </strong>
                  </span>
                  <ExpandableSearch
                    value={wholesaleSaleSearch}
                    onChange={setWholesaleSaleSearch}
                    placeholder={tr(
                      'হোলসেলার, মোবাইল, মেমো বা বকেয়া রসিদ খুঁজুন...',
                      'Search wholesaler, phone, memo, or due receipt...'
                    )}
                  />
                </div>

                {/* Mobile Wholesale Sale & Payment Cards */}
                <div className="md:hidden divide-y divide-zinc-100">
                  {wholesaleSaleEntries.length === 0 ? (
                    <div className="py-10 text-center text-xs text-zinc-500">
                      {tr('কোনো হোলসেল লেনদেন পাওয়া যায়নি।', 'No wholesale entries found.')}
                    </div>
                  ) : (
                    wholesaleSaleEntries.map((entry) => (
                      <div key={entry.key} className="py-3.5 space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <p className="font-semibold text-sm text-zinc-900">
                                {entry.customerName}
                              </p>
                              <span
                                className={`px-1.5 py-0.5 text-[10px] font-semibold rounded ${
                                  entry.kind === 'DUE_PAYMENT'
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : 'bg-indigo-50 text-[#4F46E5]'
                                }`}
                              >
                                {entry.kind === 'DUE_PAYMENT'
                                  ? tr('বকেয়া পরিশোধ', 'Due Paid')
                                  : tr('পণ্য ক্রয়', 'Purchase')}
                              </span>
                            </div>
                            <p className="text-xs font-mono text-zinc-500">
                              {entry.refNumber} · {entry.customerPhone}
                            </p>
                            <p className="text-[11px] font-mono text-zinc-500 mt-0.5">
                              {formatDatePart(entry.createdAt)} · {formatTimePart(entry.createdAt)}
                            </p>
                          </div>
                          {entry.kind === 'SALE' ? (
                            <div className="text-right shrink-0 font-mono tabular-nums space-y-0.5">
                              <p className="text-xs font-bold text-[#4F46E5] whitespace-nowrap">
                                {tr('বিল:', 'Bill:')} {formatBDT(entry.totalAmount)}
                              </p>
                              <p className="text-[11px] font-semibold text-emerald-700 whitespace-nowrap">
                                {tr('জমা:', 'Paid:')} {formatBDT(entry.paidAmount)}
                              </p>
                              <p
                                className={`text-[11px] font-semibold whitespace-nowrap ${
                                  entry.dueAmount > 0 ? 'text-orange-600' : 'text-zinc-500'
                                }`}
                              >
                                {tr('বাকি:', 'Due:')} {formatBDT(entry.dueAmount)}
                              </p>
                            </div>
                          ) : (
                            <div className="text-right shrink-0 font-mono tabular-nums space-y-0.5">
                              <p className="text-[11px] font-semibold text-emerald-700 whitespace-nowrap">
                                {tr('বকেয়া আদায়', 'Due Collection')}
                              </p>
                              <p className="text-xs font-bold text-emerald-700 whitespace-nowrap">
                                {tr('জমা:', 'Paid:')} {formatBDT(entry.paidAmount)}
                              </p>
                              <p className="text-[11px] text-zinc-500 whitespace-nowrap">
                                {entry.method}
                              </p>
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => setActiveMemo(entry.memo)}
                          className="w-full min-h-[34px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#4F46E5] bg-[#EEF0FF] hover:bg-[#dfe2ff] rounded-lg cursor-pointer"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          {tr('মেমো', 'Memo')}
                        </button>
                      </div>
                    ))
                  )}
                </div>

                {/* Desktop Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="bg-zinc-50 border-b border-zinc-200 text-xs text-zinc-500">
                        <th className="py-3 px-4 font-medium">
                          {tr('তারিখ ও সময়', 'Date & Time')}
                        </th>
                        <th className="py-3 px-4 font-medium">
                          {tr('অর্ডার / মেমো', 'Order / Memo')}
                        </th>
                        <th className="py-3 px-4 font-medium">
                          {tr('হোলসেলার ও মোবাইল', 'Wholesaler & Phone')}
                        </th>
                        <th className="py-3 px-4 font-medium text-right">
                          {tr('টাকার বিবরণ (বিল / জমা / বাকি)', 'Amount (Bill / Paid / Due)')}
                        </th>
                        <th className="py-3 px-4 font-medium text-right">
                          {tr('অ্যাকশন', 'Action')}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100">
                      {wholesaleSaleEntries.length === 0 ? (
                        <tr>
                          <td
                            colSpan={5}
                            className="py-10 text-center text-xs text-zinc-500"
                          >
                            {tr('কোনো হোলসেল লেনদেন পাওয়া যায়নি।', 'No wholesale entries found.')}
                          </td>
                        </tr>
                      ) : (
                        wholesaleSaleEntries.map((entry) => (
                          <tr key={entry.key} className="hover:bg-zinc-50">
                            <td className="py-3 px-4 text-xs text-zinc-700 whitespace-nowrap font-mono">
                              <span>{formatDatePart(entry.createdAt)}</span>
                              <span className="block text-[11px] text-zinc-400">
                                {formatTimePart(entry.createdAt)}
                              </span>
                            </td>
                            <td className="py-3 px-4 font-mono text-xs whitespace-nowrap">
                              <p className="font-semibold text-zinc-900">
                                {entry.refNumber}
                              </p>
                              <span
                                className={`inline-block mt-0.5 px-1.5 py-0.5 text-[10px] font-sans font-semibold rounded ${
                                  entry.kind === 'DUE_PAYMENT'
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : 'bg-indigo-50 text-[#4F46E5]'
                                }`}
                              >
                                {entry.kind === 'DUE_PAYMENT'
                                  ? tr('বকেয়া পরিশোধ', 'Due Paid')
                                  : tr('পণ্য ক্রয়', 'Purchase')}
                              </span>
                            </td>
                            <td className="py-3 px-4">
                              <p className="font-medium text-zinc-900">
                                {entry.customerName}
                              </p>
                              <p className="text-xs font-mono text-zinc-500">
                                {entry.customerPhone}
                              </p>
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums space-y-0.5">
                              {entry.kind === 'SALE' ? (
                                <>
                                  <span className="block text-xs font-bold text-[#4F46E5] whitespace-nowrap">
                                    {tr('বিল:', 'Bill:')} {formatBDT(entry.totalAmount)}
                                  </span>
                                  <span className="block text-[11px] font-semibold text-emerald-700 whitespace-nowrap">
                                    {tr('জমা:', 'Paid:')} {formatBDT(entry.paidAmount)}
                                  </span>
                                  <span
                                    className={`block text-[11px] font-semibold whitespace-nowrap ${
                                      entry.dueAmount > 0 ? 'text-orange-600' : 'text-zinc-500'
                                    }`}
                                  >
                                    {tr('বাকি:', 'Due:')} {formatBDT(entry.dueAmount)}
                                  </span>
                                </>
                              ) : (
                                <>
                                  <span className="block text-[11px] font-semibold text-emerald-700 whitespace-nowrap">
                                    {tr('বকেয়া পরিশোধ', 'Due Settlement')}
                                  </span>
                                  <span className="block text-xs font-bold text-emerald-700 whitespace-nowrap">
                                    {tr('জমা:', 'Paid:')} {formatBDT(entry.paidAmount)}
                                  </span>
                                  <span className="block text-[11px] text-zinc-500 whitespace-nowrap">
                                    {tr('মাধ্যম:', 'Via:')} {entry.method}
                                  </span>
                                </>
                              )}
                            </td>
                            <td className="py-3 px-4 text-right">
                              <button
                                type="button"
                                onClick={() => setActiveMemo(entry.memo)}
                                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#4F46E5] bg-[#EEF0FF] hover:bg-[#dfe2ff] rounded-lg cursor-pointer whitespace-nowrap"
                              >
                                <FileText className="w-3.5 h-3.5 shrink-0" />
                                {tr('মেমো', 'Memo')}
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ================= 5B-2. WHOLESALE ORDER (WEBSITE WHOLESALE ORDERS & PARTNER APPLICATIONS) ================= */}
          {section === 'wholesale-order' && canAccessSection('wholesale-order') && isWholesaleOrderPageVisible && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h1 className="font-display text-xl sm:text-2xl font-bold text-zinc-900">
                    {tr('হোলসেল অর্ডার (Wholesale Order)', 'Wholesale Orders')}
                  </h1>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    {tr(
                      'ওয়েবসাইট থেকে হোলসেলারদের দেওয়া সকল অর্ডার পরিচালনা এবং নতুন পার্টনার আবেদন দেখুন',
                      'Manage website wholesale orders and review wholesale partner applications'
                    )}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setWsApplicationsListOpen(true)}
                    className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#4F46E5] hover:bg-[#4338CA] rounded-xl cursor-pointer whitespace-nowrap"
                  >
                    <ClipboardList className="w-3.5 h-3.5" />
                    <span>{tr('হোলসেলার আবেদন', 'Wholesaler Applications')}</span>
                    {wholesaleOverviewStats.pendingCount > 0 && (
                      <span className="px-1.5 py-0.5 text-[10px] font-mono font-bold rounded-full bg-amber-400 text-zinc-900">
                        {wholesaleOverviewStats.pendingCount}
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedWholesalerKey(null);
                      selectSection('wholesale-table');
                    }}
                    className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-zinc-700 bg-white border border-zinc-200 hover:bg-zinc-50 rounded-xl cursor-pointer whitespace-nowrap"
                  >
                    <Users className="w-3.5 h-3.5" />
                    {tr('হোলসেল টেবিল', 'Wholesale Table')}
                  </button>
                </div>
              </div>

              {renderWebsiteWholesaleOrdersContent()}
            </div>
          )}

          {/* ================= 4C. MAKE QUOTATION ================= */}
          {section === 'make-quotation' && (
            <MakeQuotationSection
              products={products}
              approvedWholesalers={approvedWholesalers}
              editingQuotation={editingQuotation}
              apiFetch={apiFetch}
              onSaved={async (saved, isEdit) => {
                setEditingQuotation(null);
                await loadAllAdmin(true);
                onRefreshCatalog();
                showToastMsg(
                  isEdit
                    ? tr(
                        `কোটেশন ${saved.quotationNumber} আপডেট হয়েছে।`,
                        `Quotation ${saved.quotationNumber} updated.`
                      )
                    : tr(
                        `কোটেশন ${saved.quotationNumber} তৈরি হয়েছে এবং কোটেশন স্টকে বুক করা হয়েছে।`,
                        `Quotation ${saved.quotationNumber} created and booked in Quotation Stock.`
                      )
                );
                setQuotationModalState({ quotation: saved, focusSale: false });
                selectSection('quotation-list');
              }}
              onCancelEdit={() => {
                setEditingQuotation(null);
                selectSection('quotation-list');
              }}
              onError={setError}
            />
          )}

          {/* ================= 4D. QUOTATION LIST ================= */}
          {section === 'quotation-list' && (
            <QuotationListSection
              quotations={quotations}
              canDelete={canDelete}
              onNewQuotation={() => {
                setEditingQuotation(null);
                selectSection('make-quotation');
              }}
              onEditQuotation={(q) => {
                setEditingQuotation(q);
                selectSection('make-quotation');
              }}
              onOpenQuotation={(q, focusSaleConfirm = false) => {
                setQuotationModalState({ quotation: q, focusSale: focusSaleConfirm });
              }}
              onDeleteQuotation={async (q) => {
                await apiFetch(`/api/admin/quotations/${q.id}`, { method: 'DELETE' });
                await loadAllAdmin(true);
                onRefreshCatalog();
                showToastMsg(
                  tr(
                    `কোটেশন ${q.quotationNumber} মুছে ফেলা হয়েছে এবং বুকড স্টক ফেরত এসেছে।`,
                    `Quotation ${q.quotationNumber} deleted and reserved quotation stock released.`
                  )
                );
              }}
            />
          )}


          {/* ================= 5B. WHOLESALE TABLE (WHOLESALER SUMMARY & HISTORY) ================= */}
          {section === 'wholesale-table' && canAccessSection('wholesale-table') && (
            <div className="space-y-6">
              {selectedWholesalerDetail ? (
                <>
                  {/* Drill-down Wholesaler Full Info, Orders & Payments */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <button
                        type="button"
                        onClick={() => setSelectedWholesalerKey(null)}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4F46E5] hover:underline cursor-pointer"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        {tr('হোলসেল টেবিলে ফিরুন', 'Back to Wholesale Table')}
                      </button>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h1 className="font-display text-xl sm:text-2xl font-bold text-zinc-900">
                          {selectedWholesalerDetail.name}
                        </h1>
                        <span
                          className={`px-2.5 py-0.5 text-[11px] font-mono font-semibold rounded-md border ${
                            selectedWholesalerDetail.wholesalerStatus === 'APPROVED'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : selectedWholesalerDetail.wholesalerStatus === 'PENDING'
                              ? 'bg-amber-50 text-amber-700 border-amber-200'
                              : 'bg-zinc-100 text-zinc-600 border-zinc-200'
                          }`}
                        >
                          {selectedWholesalerDetail.wholesalerStatus === 'WALK_IN'
                            ? tr('ডাইরেক্ট / ওয়াক-ইন ক্রেতা', 'Direct / Walk-in Buyer')
                            : selectedWholesalerDetail.wholesalerStatus}
                        </span>
                      </div>
                      <p className="text-xs text-zinc-500">
                        {[
                          selectedWholesalerDetail.contactName &&
                          selectedWholesalerDetail.contactName !== selectedWholesalerDetail.name
                            ? `${tr('প্রতিনিধি:', 'Contact:')} ${selectedWholesalerDetail.contactName}`
                            : '',
                          selectedWholesalerDetail.phone,
                          selectedWholesalerDetail.email,
                          selectedWholesalerDetail.address,
                          selectedWholesalerDetail.tradeLicense
                            ? `${tr('ট্রেড লাইসেন্স:', 'Trade License:')} ${selectedWholesalerDetail.tradeLicense}`
                            : '',
                          selectedWholesalerDetail.discountPercent > 0
                            ? `${tr('ডিসকাউন্ট:', 'Discount:')} ${selectedWholesalerDetail.discountPercent}%`
                            : '',
                        ]
                          .filter(Boolean)
                          .join(' · ') ||
                          tr(
                            'এই হোলসেলারের ক্রয় ও বকেয়ার সম্পূর্ণ বিবরণ',
                            'Complete wholesale order & payment breakdown for this buyer'
                          )}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {selectedWholesalerDetail.userId &&
                        (selectedWholesalerDetail.wholesalerStatus === 'PENDING' ||
                          selectedWholesalerDetail.wholesalerStatus === 'REJECTED') && (
                          <button
                            type="button"
                            onClick={() =>
                              handleWholesalerApproval(
                                selectedWholesalerDetail.userId!,
                                'APPROVED'
                              )
                            }
                            className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            {tr('পার্টনার অনুমোদন দিন', 'Approve Partner')}
                          </button>
                        )}
                      {selectedWholesalerDetail.userId &&
                        selectedWholesalerDetail.wholesalerStatus === 'PENDING' && (
                          <button
                            type="button"
                            onClick={() =>
                              handleWholesalerApproval(
                                selectedWholesalerDetail.userId!,
                                'REJECTED'
                              )
                            }
                            className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-xl cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                            {tr('বাতিল করুন', 'Reject')}
                          </button>
                        )}
                      <button
                        type="button"
                        disabled={selectedWholesalerDetail.dueAmount <= 0}
                        onClick={() => {
                          setWsBulkDueAmount(String(selectedWholesalerDetail.dueAmount));
                          setWsBulkDueMethod('Cash');
                          setWsBulkDueNote('');
                          setWsBulkDueOpen(true);
                        }}
                        className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 disabled:cursor-not-allowed rounded-xl cursor-pointer whitespace-nowrap"
                      >
                        <CreditCard className="w-3.5 h-3.5" />
                        {selectedWholesalerDetail.dueAmount > 0
                          ? tr(
                              `বকেয়া আদায় (${formatBDT(selectedWholesalerDetail.dueAmount)})`,
                              `Collect Due (${formatBDT(selectedWholesalerDetail.dueAmount)})`
                            )
                          : tr('বকেয়া নেই', 'No Due')}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const eligible = selectedWholesalerDetail.orders.filter(canOrderReturn);
                          if (eligible.length === 0) {
                            showToastMsg(
                              tr(
                                'এই হোলসেলারের রিটার্নযোগ্য কোনো অর্ডার নেই।',
                                'No returnable orders found for this wholesaler.'
                              )
                            );
                            return;
                          }
                          if (eligible.length === 1) {
                            openReturnModal(eligible[0]);
                          } else {
                            setWsReturnPickerOpen(true);
                          }
                        }}
                        className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-xl cursor-pointer whitespace-nowrap"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        {tr('রিটার্ন', 'Return')}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (selectedWholesalerDetail.userId) {
                            handleSelectWsPosPartner(String(selectedWholesalerDetail.userId));
                          } else {
                            setWsPosWholesalerId('');
                            setWsPosCustomerName(selectedWholesalerDetail.name);
                            setWsPosCustomerPhone(selectedWholesalerDetail.phone);
                            setWsPosAddress(selectedWholesalerDetail.address);
                          }
                          selectSection('wholesale-sale');
                        }}
                        className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#4F46E5] hover:bg-[#4338CA] rounded-xl cursor-pointer whitespace-nowrap"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        {tr('নতুন হোলসেল সেল', 'New Wholesale Sale')}
                      </button>
                    </div>
                  </div>

                  {/* Wholesaler 4 Summary Cards */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="bg-white border border-zinc-200 rounded-2xl p-5 text-center space-y-1">
                      <p className="text-xs text-zinc-500">
                        {tr('মোট অর্ডার ও জোড়া', 'Orders & Pairs')}
                      </p>
                      <p className="font-mono text-xl sm:text-2xl font-bold text-[#4F46E5] tabular-nums">
                        {selectedWholesalerDetail.totalPairs} {tr('জোড়া', 'pairs')}
                      </p>
                      <p className="text-[11px] text-zinc-500 font-mono">
                        ({selectedWholesalerDetail.orderCount} {tr('টি অর্ডার', 'orders')})
                      </p>
                    </div>
                    <div className="bg-white border border-zinc-200 rounded-2xl p-5 text-center space-y-1">
                      <p className="text-xs text-zinc-500">{tr('মোট বিল (Total Bill)', 'Total Bill')}</p>
                      <p className="font-mono text-xl sm:text-2xl font-bold text-zinc-900 tabular-nums">
                        {formatBDT(selectedWholesalerDetail.totalAmount)}
                      </p>
                    </div>
                    <div className="bg-white border border-zinc-200 rounded-2xl p-5 text-center space-y-1">
                      <p className="text-xs text-zinc-500">{tr('পরিশোধিত টাকা', 'Paid Amount')}</p>
                      <p className="font-mono text-xl sm:text-2xl font-bold text-emerald-700 tabular-nums">
                        {formatBDT(selectedWholesalerDetail.paidAmount)}
                      </p>
                    </div>
                    <div className="bg-white border border-zinc-200 rounded-2xl p-5 text-center space-y-1">
                      <p className="text-xs text-zinc-500">{tr('বকেয়া টাকা', 'Due Amount')}</p>
                      <p
                        className={`font-mono text-xl sm:text-2xl font-bold tabular-nums ${
                          selectedWholesalerDetail.dueAmount > 0
                            ? 'text-rose-600'
                            : 'text-emerald-700'
                        }`}
                      >
                        {formatBDT(selectedWholesalerDetail.dueAmount)}
                      </p>
                    </div>
                  </div>

                  {/* Date-wise Wholesale Order History */}
                  <div className="bg-white border border-zinc-200 rounded-2xl p-4 sm:p-6 space-y-4">
                    <div className="relative flex items-start sm:items-center justify-between gap-2">
                      <div className="min-w-0 pr-2">
                        <h2 className="font-display text-base font-bold text-zinc-900">
                          {tr('তারিখ অনুযায়ী হোলসেল অর্ডার ও পণ্যের বিবরণ', 'Wholesale Order History by Date')} ({filteredWholesalerDetailOrders.length} {tr('টি অর্ডার', 'orders')})
                        </h2>
                        <p className="text-xs text-zinc-500">
                          {tr('এই হোলসেলারের সকল অর্ডার, মেমো, পরিশোধ ও বকেয়ার বিস্তারিত তালিকা', 'All orders, memos, payments & due balances for this wholesaler')}
                        </p>
                      </div>
                      <div className="relative w-9 h-9 sm:h-[38px] shrink-0">
                        <ExpandableSearch
                          value={wholesalerDetailSearch}
                          onChange={setWholesalerDetailSearch}
                          placeholder={tr(
                            'মেমো নং, পণ্য, স্ট্যাটাস বা তারিখ খুঁজুন...',
                            'Search memo #, product, status, or date...'
                          )}
                          expandedWidthClass="w-[calc(100vw-4rem)] max-w-[340px] sm:w-80"
                        />
                      </div>
                    </div>

                    {/* Mobile Cards */}
                    <div className="md:hidden divide-y divide-zinc-100">
                      {filteredWholesalerDetailOrders.length === 0 ? (
                        <div className="py-10 text-center text-xs text-zinc-500">
                          {wholesalerDetailSearch.trim()
                            ? tr('খোঁজার সাথে কোনো অর্ডার পাওয়া যায়নি।', 'No orders match your search.')
                            : tr('এই হোলসেলারের এখনও কোনো অর্ডার নেই।', 'No wholesale orders recorded yet.')}
                        </div>
                      ) : (
                        filteredWholesalerDetailOrders.map((o) => (
                          <div key={o.id} className="py-3.5 space-y-2.5">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="font-mono text-xs font-bold text-zinc-900">
                                  {o.memo?.memoNumber || o.orderNumber} · {o.status}
                                </p>
                                <p className="text-[11px] text-zinc-500 mt-0.5">
                                  {new Date(o.createdAt).toLocaleString('en-GB', {
                                    day: '2-digit',
                                    month: 'short',
                                    year: 'numeric',
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}{' '}
                                  · {o.paymentMethod}
                                </p>
                              </div>
                              <div className="text-right shrink-0 font-mono">
                                <p className="text-sm font-bold text-[#4F46E5]">
                                  {formatBDT(o.totalAmount)}
                                </p>
                                {o.dueAmount > 0 ? (
                                  <p className="text-[11px] font-semibold text-rose-600">
                                    {tr('বকেয়া:', 'Due:')} {formatBDT(o.dueAmount)}
                                  </p>
                                ) : (
                                  <p className="text-[11px] text-emerald-700">
                                    {tr('পরিশোধিত', 'Paid')}
                                  </p>
                                )}
                              </div>
                            </div>
                            <p className="text-xs text-zinc-600 bg-zinc-50 px-3 py-2 rounded-lg">
                              {o.items
                                .map((it) => `${it.productTitle} (${it.size}) × ${it.quantity}`)
                                .join(', ')}
                            </p>
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setActiveMemo(o.memo || buildFallbackOrderMemo(o))}
                                className="flex-1 min-h-[38px] inline-flex items-center justify-center gap-1 px-3 py-1.5 text-xs font-semibold text-[#4F46E5] bg-[#EEF0FF] rounded-lg cursor-pointer"
                              >
                                <FileText className="w-3.5 h-3.5" />
                                {tr('মেমো', 'Memo')}
                              </button>
                            </div>
                          </div>
                        ))
                      )}
                    </div>

                    {/* Desktop Table */}
                    <div className="hidden md:block overflow-x-auto">
                      <table className="w-full text-left border-collapse text-sm">
                        <thead>
                          <tr className="bg-zinc-50 border-b border-zinc-200 text-xs text-zinc-500">
                            <th className="py-3 px-4 font-medium">{tr('তারিখ ও সময়', 'Date & Time')}</th>
                            <th className="py-3 px-4 font-medium">{tr('অর্ডার / মেমো', 'Order / Memo')}</th>
                            <th className="py-3 px-4 font-medium">{tr('পণ্যসমূহ', 'Products')}</th>
                            <th className="py-3 px-4 font-medium text-right">{tr('মোট বিল (৳)', 'Total Bill (৳)')}</th>
                            <th className="py-3 px-4 font-medium text-right">{tr('জমা (৳)', 'Paid (৳)')}</th>
                            <th className="py-3 px-4 font-medium text-right">{tr('বকেয়া (৳)', 'Due (৳)')}</th>
                            <th className="py-3 px-4 font-medium text-right">{tr('অ্যাকশন', 'Action')}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-100">
                          {filteredWholesalerDetailOrders.length === 0 ? (
                            <tr>
                              <td
                                colSpan={7}
                                className="py-10 text-center text-xs text-zinc-500"
                              >
                                {wholesalerDetailSearch.trim()
                                  ? tr('খোঁজার সাথে কোনো অর্ডার পাওয়া যায়নি।', 'No orders match your search.')
                                  : tr('এই হোলসেলারের এখনও কোনো অর্ডার নেই।', 'No wholesale orders recorded yet.')}
                              </td>
                            </tr>
                          ) : (
                            filteredWholesalerDetailOrders.map((o) => {
                              const totalPairs = o.items.reduce((s, i) => s + i.quantity, 0);
                              return (
                                <tr key={o.id} className="hover:bg-zinc-50">
                                  <td className="py-3 px-4 text-xs text-zinc-600 whitespace-nowrap font-mono">
                                    {new Date(o.createdAt).toLocaleString('en-GB', {
                                      day: '2-digit',
                                      month: 'short',
                                      year: 'numeric',
                                      hour: '2-digit',
                                      minute: '2-digit',
                                    })}
                                  </td>
                                  <td className="py-3 px-4 font-mono text-xs">
                                    <p className="font-semibold text-zinc-900">
                                      {o.memo?.memoNumber || o.orderNumber}
                                    </p>
                                    <span className="text-[11px] text-zinc-500">
                                      {o.paymentMethod} · {o.status}
                                    </span>
                                  </td>
                                  <td className="py-3 px-4 text-xs text-zinc-600 max-w-xs">
                                    <p>
                                      {o.items
                                        .map((it) => `${it.productTitle} (${it.size}) × ${it.quantity}`)
                                        .join(', ')}
                                    </p>
                                    <span className="text-[11px] font-mono text-zinc-400">
                                      {tr('মোট:', 'Total:')} {totalPairs} {tr('জোড়া', 'pairs')}
                                    </span>
                                  </td>
                                  <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-zinc-900">
                                    {formatBDT(o.totalAmount)}
                                  </td>
                                  <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-emerald-700">
                                    {formatBDT(o.paidAmount)}
                                  </td>
                                  <td className="py-3 px-4 text-right font-mono tabular-nums font-bold">
                                    <span className={o.dueAmount > 0 ? 'text-rose-600' : 'text-emerald-700'}>
                                      {formatBDT(o.dueAmount)}
                                    </span>
                                  </td>
                                  <td className="py-3 px-4 text-right">
                                    <div className="inline-flex items-center justify-end gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => setActiveMemo(o.memo || buildFallbackOrderMemo(o))}
                                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-[#4F46E5] bg-[#EEF0FF] hover:bg-[#dfe2ff] rounded-lg cursor-pointer"
                                      >
                                        <FileText className="w-3.5 h-3.5" />
                                        {tr('মেমো', 'Memo')}
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Wholesaler Payment / Ledger History */}
                  <div className="bg-white border border-zinc-200 rounded-2xl p-4 sm:p-6 space-y-4">
                    <div>
                      <h2 className="font-display text-base font-bold text-zinc-900">
                        {tr('পরিশোধের তালিকা (Payment History)', 'Payment History')} ({filteredWholesalerDetailPayments.length} {tr('টি লেনদেন', 'entries')})
                      </h2>
                      <p className="text-xs text-zinc-500">
                        {tr('এই হোলসেলারের কাছ থেকে প্রাপ্ত নগদ, বিকাশ, নগদ ও ব্যাংক জমার রেকর্ড', 'Cash, mobile banking & bank payments received from this wholesaler')}
                      </p>
                    </div>

                    {filteredWholesalerDetailPayments.length === 0 ? (
                      <div className="py-8 text-center text-xs text-zinc-500 border border-dashed border-zinc-200 rounded-xl">
                        {wholesalerDetailSearch.trim()
                          ? tr('খোঁজার সাথে কোনো পেমেন্ট পাওয়া যায়নি।', 'No payment entries match your search.')
                          : tr('এই হোলসেলারের কোনো লেজার পেমেন্ট এন্ট্রি পাওয়া যায়নি।', 'No ledger payment entries found for this wholesaler yet.')}
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-sm">
                          <thead>
                            <tr className="bg-zinc-50 border-b border-zinc-200 text-xs text-zinc-500">
                              <th className="py-3 px-4 font-medium">{tr('তারিখ ও সময়', 'Date & Time')}</th>
                              <th className="py-3 px-4 font-medium">{tr('ইনভয়েস / অর্ডার', 'Invoice / Order')}</th>
                              <th className="py-3 px-4 font-medium">{tr('বিবরণ', 'Description')}</th>
                              <th className="py-3 px-4 font-medium text-right">{tr('জমা (৳)', 'Received (৳)')}</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-zinc-100">
                            {filteredWholesalerDetailPayments.map((pay) => (
                              <tr key={pay.id} className="hover:bg-zinc-50">
                                <td className="py-3 px-4 text-xs text-zinc-600 font-mono whitespace-nowrap">
                                  {new Date(pay.createdAt).toLocaleString('en-GB', {
                                    day: '2-digit',
                                    month: 'short',
                                    year: 'numeric',
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}
                                </td>
                                <td className="py-3 px-4 font-mono text-xs font-semibold text-zinc-800">
                                  {pay.invoiceNo || '—'}
                                </td>
                                <td className="py-3 px-4 text-xs text-zinc-600">
                                  {pay.description}
                                </td>
                                <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-emerald-700">
                                  {formatBDT(pay.credit)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <>
                  {/* Main Wholesale Summary Table */}
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <h1 className="font-display text-xl sm:text-2xl font-bold text-zinc-900">
                        {tr('হোলসেল টেবিল (Wholesale Table)', 'Wholesale Table')}
                      </h1>
                      <p className="text-xs text-zinc-500 mt-0.5">
                        {tr(
                          'অনুমোদিত হোলসেলারদের মোট অর্ডার, মোট বিল, পরিশোধ ও বকেয়া হিসাব — সম্পূর্ণ তথ্য দেখতে হোলসেলারের নামে ক্লিক করুন',
                          'Total orders, bill, paid & due balance per approved wholesaler — click a wholesaler name for complete history'
                        )}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 flex-nowrap">
                      <button
                        type="button"
                        onClick={() => setWsApplicationsListOpen(true)}
                        className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-zinc-700 bg-white border border-zinc-200 hover:bg-zinc-50 rounded-xl cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <ClipboardList className="w-3.5 h-3.5 text-[#4F46E5]" />
                        <span>{tr('হোলসেলার আবেদন', 'Wholesaler Application')}</span>
                        {wholesaleOverviewStats.pendingCount > 0 && (
                          <span className="px-1.5 py-0.5 text-[10px] font-mono font-bold rounded-full bg-amber-500 text-white">
                            {wholesaleOverviewStats.pendingCount}
                          </span>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowAddPartner(true)}
                        className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#4F46E5] hover:bg-[#4338CA] rounded-xl cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>{tr('নতুন হোলসেল পার্টনার', 'New Wholesale Partner')}</span>
                      </button>
                    </div>
                  </div>

                  {/* Top Overview KPIs */}
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
                    <div className="bg-white border border-zinc-200 rounded-2xl p-4 sm:p-5 text-center space-y-1">
                      <p className="text-xs text-zinc-500">{tr('মোট হোলসেলার', 'Total Wholesalers')}</p>
                      <p className="font-mono text-xl sm:text-2xl font-bold text-[#4F46E5] tabular-nums">
                        {wholesaleOverviewStats.wholesalerCount}
                      </p>
                    </div>
                    <div className="bg-white border border-zinc-200 rounded-2xl p-4 sm:p-5 text-center space-y-1">
                      <p className="text-xs text-zinc-500">{tr('মোট বিক্রিত জোড়া', 'Total Pairs')}</p>
                      <p className="font-mono text-xl sm:text-2xl font-bold text-zinc-900 tabular-nums">
                        {wholesaleOverviewStats.totalPairs}
                      </p>
                    </div>
                    <div className="bg-white border border-zinc-200 rounded-2xl p-4 sm:p-5 text-center space-y-1">
                      <p className="text-xs text-zinc-500">{tr('মোট হোলসেল বিল', 'Total Billed')}</p>
                      <p className="font-mono text-xl sm:text-2xl font-bold text-zinc-900 tabular-nums">
                        {formatBDT(wholesaleOverviewStats.totalAmount)}
                      </p>
                    </div>
                    <div className="bg-white border border-zinc-200 rounded-2xl p-4 sm:p-5 text-center space-y-1">
                      <p className="text-xs text-zinc-500">{tr('মোট পরিশোধ টাকা', 'Total Paid')}</p>
                      <p className="font-mono text-xl sm:text-2xl font-bold text-emerald-700 tabular-nums">
                        {formatBDT(wholesaleOverviewStats.totalPaid)}
                      </p>
                    </div>
                    <div className="col-span-2 md:col-span-1 bg-white border border-zinc-200 rounded-2xl p-4 sm:p-5 text-center space-y-1">
                      <p className="text-xs text-zinc-500">{tr('মোট বকেয়া টাকা', 'Total Due')}</p>
                      <p
                        className={`font-mono text-xl sm:text-2xl font-bold tabular-nums ${
                          wholesaleOverviewStats.totalDue > 0
                            ? 'text-rose-600'
                            : 'text-emerald-700'
                        }`}
                      >
                        {formatBDT(wholesaleOverviewStats.totalDue)}
                      </p>
                    </div>
                  </div>

                  <div className="bg-white border border-zinc-200 rounded-2xl p-4 sm:p-6 space-y-4">
                    <div className="relative flex items-center justify-between gap-2 min-h-[40px] pr-11">
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <select
                          value={wholesaleTableFilter}
                          onChange={(e) =>
                            setWholesaleTableFilter(e.target.value as 'ALL' | 'DUE')
                          }
                          className="min-h-[36px] px-3 py-1 text-xs border border-zinc-200 rounded-xl bg-white"
                        >
                          <option value="ALL">{tr('সকল হোলসেলার', 'All Wholesalers')}</option>
                          <option value="DUE">{tr('শুধু বকেয়া আছে', 'With Due Only')}</option>
                        </select>
                        <span className="text-xs text-zinc-500 whitespace-nowrap">
                          {tr('মোট', 'Total')} {filteredWholesalerSummaries.length}{' '}
                          {tr('জন', '')}
                        </span>
                      </div>
                      <ExpandableSearch
                        value={wholesaleTableSearch}
                        onChange={setWholesaleTableSearch}
                        placeholder={tr(
                          'হোলসেলারের নাম, দোকান, মোবাইল, ইমেইল বা ঠিকানা খুঁজুন...',
                          'Search wholesaler name, shop, phone, email, or address...'
                        )}
                      />
                    </div>

                    {/* Mobile Cards */}
                    <div className="md:hidden divide-y divide-zinc-100">
                      {filteredWholesalerSummaries.length === 0 ? (
                        <div className="py-10 text-center text-xs text-zinc-500">
                          {tr('কোনো অনুমোদিত হোলসেলার পাওয়া যায়নি।', 'No approved wholesalers found.')}
                        </div>
                      ) : (
                        filteredWholesalerSummaries.map((w) => {
                          const firstDueOrder = w.orders.find(
                            (o) =>
                              o.dueAmount > 0 &&
                              o.status !== 'CANCELLED' &&
                              o.status !== 'RETURNED'
                          );
                          const displayDate = w.lastOrderAt || w.appliedAt;
                          return (
                            <div key={w.key} className="py-3.5 space-y-2.5">
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => setSelectedWholesalerKey(w.key)}
                                      className="font-semibold text-sm text-[#4F46E5] hover:underline text-left cursor-pointer"
                                    >
                                      {w.name} →
                                    </button>
                                    <span
                                      className={`px-2 py-0.5 text-[10px] font-mono font-semibold rounded border ${
                                        w.wholesalerStatus === 'APPROVED'
                                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                          : 'bg-zinc-100 text-zinc-600 border-zinc-200'
                                      }`}
                                    >
                                      {w.wholesalerStatus === 'APPROVED'
                                        ? tr('অনুমোদিত', 'APPROVED')
                                        : tr('ওয়াক-ইন', 'WALK-IN')}
                                    </span>
                                  </div>
                                  {w.phone && (
                                    <p className="text-xs font-mono text-zinc-500 mt-0.5">
                                      {w.phone}
                                    </p>
                                  )}
                                  {displayDate && (
                                    <p className="text-[11px] font-mono text-zinc-400 mt-0.5">
                                      {w.lastOrderAt
                                        ? tr('শেষ লেনদেন:', 'Last Order:')
                                        : tr('যুক্ত:', 'Joined:')}{' '}
                                      {formatDatePart(displayDate)} · {formatTimePart(displayDate)}
                                    </p>
                                  )}
                                </div>
                                {w.dueAmount > 0 && firstDueOrder && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const dueOrdersCount = w.orders.filter(
                                        (o) =>
                                          o.dueAmount > 0 &&
                                          o.status !== 'CANCELLED' &&
                                          o.status !== 'RETURNED'
                                      ).length;
                                      if (dueOrdersCount === 1) {
                                        setDueOrder(firstDueOrder);
                                        setDuePayAmount(firstDueOrder.dueAmount);
                                      } else {
                                        setSelectedWholesalerKey(w.key);
                                      }
                                    }}
                                    className="px-2.5 py-1.5 text-xs font-semibold text-white bg-emerald-600 rounded-lg cursor-pointer shrink-0"
                                  >
                                    {tr('আদায়', 'Collect')}
                                  </button>
                                )}
                              </div>
                              <div className="grid grid-cols-2 gap-2 text-xs font-mono bg-zinc-50 p-2.5 rounded-xl">
                                <div>
                                  <span className="text-zinc-500">{tr('অর্ডার/জোড়া:', 'Ord/Pairs:')} </span>
                                  <strong className="text-zinc-900">
                                    {w.orderCount} / {w.totalPairs}
                                  </strong>
                                </div>
                                <div className="text-right">
                                  <span className="text-zinc-500">{tr('মোট বিল:', 'Total:')} </span>
                                  <strong className="text-zinc-900">
                                    {formatBDT(w.totalAmount)}
                                  </strong>
                                </div>
                                <div>
                                  <span className="text-zinc-500">{tr('পরিশোধ:', 'Paid:')} </span>
                                  <strong className="text-emerald-700">
                                    {formatBDT(w.paidAmount)}
                                  </strong>
                                </div>
                                <div className="text-right">
                                  <span className="text-zinc-500">{tr('বকেয়া:', 'Due:')} </span>
                                  <strong
                                    className={
                                      w.dueAmount > 0 ? 'text-rose-600' : 'text-emerald-700'
                                    }
                                  >
                                    {formatBDT(w.dueAmount)}
                                  </strong>
                                </div>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>

                    {/* Desktop Table */}
                    <div className="hidden md:block overflow-x-auto">
                      <table className="w-full text-left border-collapse text-sm">
                        <thead>
                          <tr className="bg-zinc-50 border-b border-zinc-200 text-xs text-zinc-500">
                            <th className="py-3 px-4 font-medium">
                              {tr('তারিখ ও সময়', 'Date & Time')}
                            </th>
                            <th className="py-3 px-4 font-medium">
                              {tr('হোলসেলারের তথ্য', 'Wholesaler Info')}
                            </th>
                            <th className="py-3 px-4 font-medium">
                              {tr('স্ট্যাটাস', 'Status')}
                            </th>
                            <th className="py-3 px-4 font-medium text-right whitespace-nowrap">
                              {tr('মোট অর্ডার', 'Orders')}
                            </th>
                            <th className="py-3 px-4 font-medium text-right whitespace-nowrap">
                              {tr('মোট জোড়া', 'Pairs')}
                            </th>
                            <th className="py-3 px-4 font-medium text-right whitespace-nowrap">
                              {tr('মোট বিল (৳)', 'Total Bill (৳)')}
                            </th>
                            <th className="py-3 px-4 font-medium text-right whitespace-nowrap">
                              {tr('জমা (৳)', 'Paid (৳)')}
                            </th>
                            <th className="py-3 px-4 font-medium text-right whitespace-nowrap">
                              {tr('বকেয়া (৳)', 'Due (৳)')}
                            </th>
                            <th className="py-3 px-4 font-medium text-right">
                              {tr('অ্যাকশন', 'Action')}
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-100">
                          {filteredWholesalerSummaries.length === 0 ? (
                            <tr>
                              <td
                                colSpan={9}
                                className="py-10 text-center text-xs text-zinc-500"
                              >
                                {tr('কোনো অনুমোদিত হোলসেলার পাওয়া যায়নি।', 'No approved wholesalers found.')}
                              </td>
                            </tr>
                          ) : (
                            filteredWholesalerSummaries.map((w) => {
                              const firstDueOrder = w.orders.find(
                                (o) =>
                                  o.dueAmount > 0 &&
                                  o.status !== 'CANCELLED' &&
                                  o.status !== 'RETURNED'
                              );
                              const displayDate = w.lastOrderAt || w.appliedAt;
                              return (
                                <tr key={w.key} className="hover:bg-zinc-50/90">
                                  <td className="py-3.5 px-4 text-xs text-zinc-700 whitespace-nowrap font-mono">
                                    <span>{formatDatePart(displayDate)}</span>
                                    {formatTimePart(displayDate) && (
                                      <span className="block text-[11px] text-zinc-400">
                                        {formatTimePart(displayDate)}
                                      </span>
                                    )}
                                  </td>
                                  <td className="py-3.5 px-4">
                                    <button
                                      type="button"
                                      onClick={() => setSelectedWholesalerKey(w.key)}
                                      className="group/whl text-left cursor-pointer"
                                    >
                                      <span className="font-semibold text-[#4F46E5] group-hover/whl:underline inline-flex items-center gap-1">
                                        {w.name}
                                        <ChevronRight className="w-3.5 h-3.5 opacity-60 group-hover/whl:translate-x-0.5 transition-transform" />
                                      </span>
                                      <span className="block text-xs font-mono text-zinc-500 mt-0.5">
                                        {w.phone || '—'}
                                      </span>
                                    </button>
                                  </td>
                                  <td className="py-3.5 px-4">
                                    <span
                                      className={`inline-block px-2 py-0.5 text-[11px] font-mono font-semibold rounded border whitespace-nowrap ${
                                        w.wholesalerStatus === 'APPROVED'
                                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                          : 'bg-zinc-100 text-zinc-600 border-zinc-200'
                                      }`}
                                    >
                                      {w.wholesalerStatus === 'APPROVED'
                                        ? tr('অনুমোদিত', 'APPROVED')
                                        : tr('ওয়াক-ইন', 'WALK-IN')}
                                    </span>
                                  </td>
                                  <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-zinc-900 whitespace-nowrap">
                                    {w.orderCount} {tr('টি', '')}
                                  </td>
                                  <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-zinc-900 whitespace-nowrap">
                                    {w.totalPairs} {tr('জোড়া', 'pairs')}
                                  </td>
                                  <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-zinc-900 whitespace-nowrap">
                                    {formatBDT(w.totalAmount)}
                                  </td>
                                  <td className="py-3.5 px-4 text-right font-mono tabular-nums font-bold text-emerald-700 whitespace-nowrap">
                                    {formatBDT(w.paidAmount)}
                                  </td>
                                  <td className="py-3.5 px-4 text-right font-mono tabular-nums font-bold whitespace-nowrap">
                                    <span
                                      className={
                                        w.dueAmount > 0
                                          ? 'text-rose-600'
                                          : 'text-emerald-700'
                                      }
                                    >
                                      {formatBDT(w.dueAmount)}
                                    </span>
                                  </td>
                                  <td className="py-3.5 px-4 text-right whitespace-nowrap">
                                    {w.dueAmount > 0 && firstDueOrder ? (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const dueOrdersCount = w.orders.filter(
                                            (o) =>
                                              o.dueAmount > 0 &&
                                              o.status !== 'CANCELLED' &&
                                              o.status !== 'RETURNED'
                                          ).length;
                                          if (dueOrdersCount === 1) {
                                            setDueOrder(firstDueOrder);
                                            setDuePayAmount(firstDueOrder.dueAmount);
                                          } else {
                                            setSelectedWholesalerKey(w.key);
                                          }
                                        }}
                                        className="px-2.5 py-1 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg cursor-pointer"
                                      >
                                        {tr('আদায়', 'Collect')}
                                      </button>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => setSelectedWholesalerKey(w.key)}
                                        className="px-2.5 py-1 text-xs font-semibold text-[#4F46E5] bg-[#EEF0FF] hover:bg-[#dfe2ff] rounded-lg cursor-pointer"
                                      >
                                        {tr('দেখুন', 'View')}
                                      </button>
                                    )}
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* ================= 7. ORDERS MANAGEMENT ================= */}
          {section === 'orders-manage' && canAccessSection('orders-manage') && (
            <div className="space-y-6">
              <div className="relative flex items-center justify-between gap-2 min-h-[40px]">
                <h1 className="font-display text-lg sm:text-2xl font-bold text-zinc-900 truncate">
                  {tr('সকল অর্ডার ম্যানেজমেন্ট', 'All Orders Management')}
                </h1>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="hidden sm:inline text-xs text-zinc-500 whitespace-nowrap">
                    {tr('মোট:', 'Total:')}{' '}
                    <strong className="font-mono text-[#4F46E5]">
                      {filteredOrdersManage.length}
                    </strong>
                  </span>
                  <div className="relative w-9 h-9 sm:h-[38px] shrink-0">
                    <ExpandableSearch
                      value={ordersManageSearch}
                      onChange={setOrdersManageSearch}
                      placeholder={tr(
                        'অর্ডার/মেমো নং, ক্রেতা, মোবাইল বা পণ্য খুঁজুন...',
                        'Search order/memo #, customer, phone, or product...'
                      )}
                      expandedWidthClass="w-[calc(100vw-2.25rem)] max-w-[340px] sm:w-80"
                    />
                  </div>
                </div>
              </div>
              <div className="bg-white border border-zinc-200 rounded-2xl overflow-hidden">
                {/* Mobile Cards */}
                <div className="md:hidden divide-y divide-zinc-100">
                  {filteredOrdersManage.length === 0 ? (
                    <div className="py-10 text-center text-xs text-zinc-500">
                      {tr('খোঁজার সাথে কোনো অর্ডার পাওয়া যায়নি।', 'No matching orders found.')}
                    </div>
                  ) : (
                    filteredOrdersManage.map((o) => (
                      <div key={o.id} className="p-4 space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-mono text-[11px] text-zinc-400">
                              {formatDatePart(o.createdAt)} · {formatTimePart(o.createdAt)}
                            </p>
                            <p className="font-mono text-xs font-bold text-zinc-900">
                              {o.orderNumber} · {o.orderType}
                            </p>
                            <p className="font-semibold text-sm text-zinc-900 mt-0.5">
                              {o.customerName}
                            </p>
                            <p className="text-xs text-zinc-500">{o.customerPhone}</p>
                          </div>
                          <div className="text-right shrink-0">
                            <p className="font-mono text-sm font-bold text-[#4F46E5]">
                              {formatBDT(o.totalAmount)}
                            </p>
                            <p
                              className={`font-mono text-xs font-semibold mt-0.5 ${
                                o.status === 'RETURNED' || o.status === 'CANCELLED'
                                  ? 'text-rose-600'
                                  : o.status === 'PARTIAL_RETURN'
                                  ? 'text-amber-600'
                                  : o.status === 'COMPLETED'
                                  ? 'text-emerald-700'
                                  : 'text-zinc-700'
                              }`}
                            >
                              {o.status}
                            </p>
                            <p className="font-mono text-[10px] text-zinc-500">
                              {o.paymentStatus || (o.paidAmount > 0 ? 'PAID' : 'UNPAID')}
                              {o.refundedAmount > 0
                                ? ` · ${tr('রিফান্ড:', 'Refund:')} ${formatBDT(o.refundedAmount)}`
                                : ''}
                            </p>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          {o.status === 'PENDING' && (
                            <button
                              type="button"
                              onClick={() => handleOrderStatus(o.id, 'CONFIRMED')}
                              className="min-h-[38px] px-3 py-1.5 text-xs font-medium bg-zinc-100 rounded-lg cursor-pointer"
                            >
                              {tr('কনফার্ম', 'Confirm')}
                            </button>
                          )}
                          {(o.status === 'PENDING' || o.status === 'CONFIRMED') && (
                            <button
                              type="button"
                              onClick={() => handleOrderStatus(o.id, 'SHIPPED')}
                              className="min-h-[38px] px-3 py-1.5 text-xs font-medium bg-blue-50 text-blue-700 rounded-lg cursor-pointer"
                            >
                              {tr('শিপড', 'Shipped')}
                            </button>
                          )}
                          {o.status !== 'COMPLETED' &&
                            o.status !== 'CANCELLED' &&
                            o.status !== 'RETURNED' &&
                            o.status !== 'PARTIAL_RETURN' && (
                              <button
                                type="button"
                                onClick={() => handleOrderStatus(o.id, 'COMPLETED')}
                                className="min-h-[38px] px-3 py-1.5 text-xs font-semibold text-white bg-emerald-600 rounded-lg cursor-pointer"
                              >
                                {tr('কমপ্লিট ও মেমো', 'Complete & Memo')}
                              </button>
                            )}
                          {o.status !== 'COMPLETED' &&
                            o.status !== 'CANCELLED' &&
                            o.status !== 'RETURNED' &&
                            o.status !== 'PARTIAL_RETURN' && (
                              <button
                                type="button"
                                onClick={() => handleOrderStatus(o.id, 'CANCELLED')}
                                className="min-h-[38px] px-3 py-1.5 text-xs font-medium text-rose-700 bg-rose-50 rounded-lg cursor-pointer"
                              >
                                {tr('বাতিল', 'Cancel')}
                              </button>
                            )}
                          {canOrderReturn(o) && (
                            <button
                              type="button"
                              onClick={() => openReturnModal(o)}
                              className="min-h-[38px] inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-rose-700 bg-rose-50 rounded-lg cursor-pointer"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              {tr('রিটার্ন', 'Return')}
                            </button>
                          )}
                          {o.memo && (
                            <button
                              type="button"
                              onClick={() => setActiveMemo(o.memo)}
                              className="min-h-[38px] px-3 py-1.5 text-xs font-semibold text-[#4F46E5] bg-[#EEF0FF] rounded-lg cursor-pointer"
                            >
                              {tr('মেমো', 'Memo')}
                            </button>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-zinc-200 bg-zinc-50 text-xs text-zinc-500">
                        <th className="py-3 px-4 font-medium">
                          {tr('তারিখ ও সময়', 'Date & Time')}
                        </th>
                        <th className="py-3 px-4 font-medium">
                          {tr('অর্ডার নং', 'Order No')}
                        </th>
                        <th className="py-3 px-4 font-medium">
                          {tr('ক্রেতা', 'Customer')}
                        </th>
                        <th className="py-3 px-4 font-medium">
                          {tr('ধরন', 'Type')}
                        </th>
                        <th className="py-3 px-4 font-medium text-right">
                          {tr('মোট (৳)', 'Total (৳)')}
                        </th>
                        <th className="py-3 px-4 font-medium">
                          {tr('স্ট্যাটাস ও পেমেন্ট', 'Status & Payment')}
                        </th>
                        <th className="py-3 px-4 font-medium text-right">
                          {tr('অ্যাকশন', 'Action')}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100">
                      {filteredOrdersManage.length === 0 ? (
                        <tr>
                          <td
                            colSpan={7}
                            className="py-10 text-center text-xs text-zinc-500"
                          >
                            {tr('খোঁজার সাথে কোনো অর্ডার পাওয়া যায়নি।', 'No matching orders found.')}
                          </td>
                        </tr>
                      ) : (
                        filteredOrdersManage.map((o) => (
                          <tr key={o.id} className="hover:bg-zinc-50">
                            <td className="py-3 px-4 text-xs text-zinc-700 whitespace-nowrap font-mono">
                              <span>{formatDatePart(o.createdAt)}</span>
                              <span className="block text-[11px] text-zinc-400">
                                {formatTimePart(o.createdAt)}
                              </span>
                            </td>
                            <td className="py-3 px-4 font-mono text-xs font-bold">
                              {o.orderNumber}
                            </td>
                            <td className="py-3 px-4">
                              <p className="font-medium text-zinc-900">
                                {o.customerName}
                              </p>
                              <p className="text-xs text-zinc-500">
                                {o.customerPhone}
                              </p>
                            </td>
                            <td className="py-3 px-4 font-mono text-xs">
                              {o.orderType}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold">
                              <span>{formatBDT(o.totalAmount)}</span>
                              {o.refundedAmount > 0 && (
                                <span className="block text-[11px] text-rose-600">
                                  {tr('রিফান্ড:', 'Refund:')} -{formatBDT(o.refundedAmount)}
                                </span>
                              )}
                              {o.returnCourierFee > 0 && (
                                <span className="block text-[10px] text-amber-700">
                                  {tr('রিটার্ন কুরিয়ার:', 'Return fee:')}{' '}
                                  {formatBDT(o.returnCourierFee)}
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-4 font-mono text-xs">
                              <span
                                className={`inline-block px-2 py-0.5 rounded font-semibold ${
                                  o.status === 'RETURNED' || o.status === 'CANCELLED'
                                    ? 'bg-rose-50 text-rose-700'
                                    : o.status === 'PARTIAL_RETURN'
                                    ? 'bg-amber-50 text-amber-700'
                                    : o.status === 'COMPLETED'
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : 'bg-zinc-100 text-zinc-800'
                                }`}
                              >
                                {o.status}
                              </span>
                              <span className="block text-[11px] text-zinc-500 mt-0.5">
                                {o.paymentStatus || (o.paidAmount > 0 ? 'PAID' : 'UNPAID')}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-right">
                              <div className="inline-flex items-center gap-1.5 flex-wrap justify-end">
                                {o.status === 'PENDING' && (
                                  <button
                                    type="button"
                                    onClick={() => handleOrderStatus(o.id, 'CONFIRMED')}
                                    className="px-2.5 py-1 text-xs font-medium bg-zinc-100 hover:bg-zinc-200 rounded-lg cursor-pointer"
                                  >
                                    {tr('কনফার্ম', 'Confirm')}
                                  </button>
                                )}
                                {(o.status === 'PENDING' || o.status === 'CONFIRMED') && (
                                  <button
                                    type="button"
                                    onClick={() => handleOrderStatus(o.id, 'SHIPPED')}
                                    className="px-2.5 py-1 text-xs font-medium bg-blue-50 text-blue-700 rounded-lg cursor-pointer"
                                  >
                                    {tr('শিপড', 'Shipped')}
                                  </button>
                                )}
                                {o.status !== 'COMPLETED' &&
                                  o.status !== 'CANCELLED' &&
                                  o.status !== 'RETURNED' &&
                                  o.status !== 'PARTIAL_RETURN' && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleOrderStatus(o.id, 'COMPLETED')
                                      }
                                      className="px-2.5 py-1 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg cursor-pointer"
                                    >
                                      {tr('কমপ্লিট ও মেমো', 'Complete & Memo')}
                                    </button>
                                  )}
                                {o.status !== 'COMPLETED' &&
                                  o.status !== 'CANCELLED' &&
                                  o.status !== 'RETURNED' &&
                                  o.status !== 'PARTIAL_RETURN' && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleOrderStatus(o.id, 'CANCELLED')
                                      }
                                      className="px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50 rounded-lg cursor-pointer"
                                    >
                                      {tr('বাতিল', 'Cancel')}
                                    </button>
                                  )}
                                {canOrderReturn(o) && (
                                  <button
                                    type="button"
                                    onClick={() => openReturnModal(o)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-lg cursor-pointer"
                                  >
                                    <RotateCcw className="w-3 h-3" />
                                    {tr('রিটার্ন', 'Return')}
                                  </button>
                                )}
                                {o.memo && (
                                  <button
                                    type="button"
                                    onClick={() => setActiveMemo(o.memo)}
                                    className="px-2.5 py-1 text-xs font-semibold text-[#4F46E5] bg-[#EEF0FF] rounded-lg cursor-pointer"
                                  >
                                    {tr('মেমো', 'Memo')}
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ================= 8. ALL SALE ENTRIES (SINGLE + WHOLESALE) ================= */}
          {section === 'sale-entries' && canAccessSection('sale-entries') && (
            <div className="space-y-6">
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <h1 className="font-display text-lg sm:text-2xl font-bold text-zinc-900 truncate">
                    {tr('সকল বিক্রয় এন্ট্রি', 'All Sale Entries')}
                  </h1>
                  <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => selectSection('single-sale')}
                      className="min-h-[34px] sm:min-h-[38px] px-2.5 sm:px-3.5 py-1.5 sm:py-2 text-[11px] sm:text-xs font-semibold text-[#4F46E5] bg-[#EEF0FF] hover:bg-[#dfe2ff] rounded-xl cursor-pointer transition-colors whitespace-nowrap"
                    >
                      <span className="sm:hidden">{tr('+ সিঙ্গেল', '+ Single')}</span>
                      <span className="hidden sm:inline">{tr('+ সিঙ্গেল সেল', '+ Single Sale')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => selectSection('wholesale-sale')}
                      className="min-h-[34px] sm:min-h-[38px] px-2.5 sm:px-3.5 py-1.5 sm:py-2 text-[11px] sm:text-xs font-semibold text-white bg-[#4F46E5] hover:bg-[#4338CA] rounded-xl cursor-pointer transition-colors whitespace-nowrap"
                    >
                      <span className="sm:hidden">{tr('+ হোলসেল', '+ Whole')}</span>
                      <span className="hidden sm:inline">{tr('+ হোলসেল সেল', '+ Wholesale Sale')}</span>
                    </button>
                  </div>
                </div>
                <p className="text-xs sm:text-sm text-zinc-500">
                  {tr(
                    'সিঙ্গেল সেল ও হোলসেল সেল থেকে হওয়া সকল বিক্রয় এন্ট্রি একসাথে দেখুন এবং মেমো প্রিন্ট বা ডাউনলোড করুন।',
                    'Unified log of every Single Sale and Wholesale Sale entry with quick memo access.'
                  )}
                </p>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                <div className="bg-white border border-zinc-200 rounded-2xl p-4 sm:p-5 text-center space-y-1">
                  <p className="text-xs text-zinc-500">{tr('মোট বিক্রয় এন্ট্রি', 'Total Sale Entries')}</p>
                  <p className="font-mono text-xl sm:text-2xl font-bold text-[#4F46E5] tabular-nums">
                    {combinedSaleEntriesStats.totalCount}
                  </p>
                </div>
                <div className="bg-white border border-zinc-200 rounded-2xl p-4 sm:p-5 text-center space-y-1">
                  <p className="text-xs text-zinc-500">{tr('সিঙ্গেল সেল', 'Single Sales')}</p>
                  <p className="font-mono text-xl sm:text-2xl font-bold text-sky-700 tabular-nums">
                    {combinedSaleEntriesStats.singleCount}
                  </p>
                </div>
                <div className="bg-white border border-zinc-200 rounded-2xl p-4 sm:p-5 text-center space-y-1">
                  <p className="text-xs text-zinc-500">{tr('হোলসেল সেল', 'Wholesale Sales')}</p>
                  <p className="font-mono text-xl sm:text-2xl font-bold text-emerald-700 tabular-nums">
                    {combinedSaleEntriesStats.wholesaleCount}
                  </p>
                </div>
                <div className="bg-white border border-zinc-200 rounded-2xl p-4 sm:p-5 text-center space-y-1">
                  <p className="text-xs text-zinc-500">{tr('সর্বমোট বিক্রয় মূল্য', 'Total Sales Value')}</p>
                  <p className="font-mono text-xl sm:text-2xl font-bold text-zinc-900 tabular-nums">
                    {formatBDT(combinedSaleEntriesStats.totalAmount)}
                  </p>
                </div>
              </div>

              <div className="bg-white border border-zinc-200 rounded-2xl overflow-hidden">
                <div className="relative p-3 sm:p-5 border-b border-zinc-200 flex items-center justify-between gap-2 min-h-[58px]">
                  <div className="flex items-center gap-1 sm:gap-1.5 flex-nowrap overflow-x-auto no-scrollbar pr-10 min-w-0 flex-1">
                    {(
                      [
                        { key: 'ALL', label: tr('সব', 'All'), full: tr('সকল বিক্রয়', 'All Sales') },
                        { key: 'RETAIL', label: tr('সিঙ্গেল', 'Single'), full: tr('সিঙ্গেল সেল', 'Single Sale') },
                        { key: 'WHOLESALE', label: tr('হোলসেল', 'Whole'), full: tr('হোলসেল সেল', 'Wholesale Sale') },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.key}
                        type="button"
                        onClick={() => setSaleEntriesTypeFilter(tab.key)}
                        className={`min-h-[34px] px-2.5 sm:px-3 py-1 text-[11px] sm:text-xs font-semibold rounded-xl border cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                          saleEntriesTypeFilter === tab.key
                            ? 'bg-[#4F46E5] text-white border-[#4F46E5]'
                            : 'bg-zinc-50 text-zinc-600 border-zinc-200 hover:bg-zinc-100'
                        }`}
                      >
                        <span className="sm:hidden">{tab.label}</span>
                        <span className="hidden sm:inline">{tab.full}</span>
                      </button>
                    ))}
                  </div>
                  <div className="relative w-9 h-9 sm:h-[38px] shrink-0">
                    <ExpandableSearch
                      value={saleEntriesSearch}
                      onChange={setSaleEntriesSearch}
                      placeholder={tr(
                        'গ্রাহক, মোবাইল, মেমো নং বা পণ্য খুঁজুন...',
                        'Search customer, phone, memo no, or product...'
                      )}
                      expandedWidthClass="w-[calc(100vw-3.75rem)] max-w-[340px] sm:w-80"
                    />
                  </div>
                </div>

                {/* Mobile Cards */}
                <div className="md:hidden divide-y divide-zinc-100">
                  {combinedSaleEntries.length === 0 ? (
                    <div className="py-10 text-center text-xs text-zinc-500">
                      {tr('কোনো বিক্রয় এন্ট্রি পাওয়া যায়নি।', 'No sale entries found.')}
                    </div>
                  ) : (
                    combinedSaleEntries.map((o) => {
                      const totalPairs = o.items.reduce((s, it) => s + it.quantity, 0);
                      const refNo = o.memo?.memoNumber || o.orderNumber;
                      return (
                        <div key={o.id} className="p-4 space-y-2.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span
                                  className={`px-2 py-0.5 text-[10px] font-semibold rounded-md ${
                                    o.orderType === 'WHOLESALE'
                                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                      : 'bg-sky-50 text-sky-700 border border-sky-200'
                                  }`}
                                >
                                  {o.orderType === 'WHOLESALE'
                                    ? tr('হোলসেল', 'Wholesale')
                                    : tr('সিঙ্গেল', 'Single')}
                                </span>
                                <span className="font-mono text-xs font-semibold text-zinc-700">
                                  {refNo}
                                </span>
                              </div>
                              <p className="font-semibold text-sm text-zinc-900 mt-1 truncate">
                                {o.customerName}
                              </p>
                              <p className="font-mono text-xs text-zinc-500">
                                {o.customerPhone} · {totalPairs} {tr('জোড়া', 'pairs')}
                              </p>
                              <p className="text-[11px] font-mono text-zinc-400">
                                {formatDatePart(o.createdAt)} · {formatTimePart(o.createdAt)}
                              </p>
                            </div>
                            <div className="text-right shrink-0">
                              <p className="font-mono text-sm font-bold text-[#4F46E5]">
                                {formatBDT(o.totalAmount)}
                              </p>
                              {o.dueAmount > 0 && (
                                <p className="text-[11px] font-mono text-rose-600">
                                  {tr('বকেয়া:', 'Due:')} {formatBDT(o.dueAmount)}
                                </p>
                              )}
                            </div>
                          </div>
                          <div className="flex justify-end pt-1">
                            <button
                              type="button"
                              onClick={() => setActiveMemo(o.memo || buildFallbackOrderMemo(o))}
                              className="min-h-[38px] inline-flex items-center justify-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-[#4F46E5] bg-[#EEF0FF] hover:bg-[#dfe2ff] rounded-lg cursor-pointer transition-colors"
                            >
                              <FileText className="w-3.5 h-3.5" />
                              {tr('মেমো', 'Memo')}
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Desktop Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-zinc-200 bg-zinc-50 text-xs text-zinc-500">
                        <th className="py-3 px-4 font-medium">{tr('তারিখ ও সময়', 'Date & Time')}</th>
                        <th className="py-3 px-4 font-medium">{tr('মেমো / অর্ডার নং', 'Memo / Order No')}</th>
                        <th className="py-3 px-4 font-medium">{tr('ধরন', 'Type')}</th>
                        <th className="py-3 px-4 font-medium">{tr('গ্রাহক / পার্টনার', 'Customer')}</th>
                        <th className="py-3 px-4 font-medium text-right">{tr('জোড়া', 'Pairs')}</th>
                        <th className="py-3 px-4 font-medium text-right">{tr('মোট বিল (৳)', 'Total Bill (৳)')}</th>
                        <th className="py-3 px-4 font-medium text-right">{tr('পরিশোধ (৳)', 'Paid (৳)')}</th>
                        <th className="py-3 px-4 font-medium text-right">{tr('বকেয়া (৳)', 'Due (৳)')}</th>
                        <th className="py-3 px-4 font-medium text-right">{tr('অ্যাকশন', 'Action')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100">
                      {combinedSaleEntries.length === 0 ? (
                        <tr>
                          <td colSpan={9} className="py-10 text-center text-xs text-zinc-500">
                            {tr('কোনো বিক্রয় এন্ট্রি পাওয়া যায়নি।', 'No sale entries found.')}
                          </td>
                        </tr>
                      ) : (
                        combinedSaleEntries.map((o) => {
                          const totalPairs = o.items.reduce((s, it) => s + it.quantity, 0);
                          const refNo = o.memo?.memoNumber || o.orderNumber;
                          return (
                            <tr key={o.id} className="hover:bg-zinc-50">
                              <td className="py-3 px-4 text-xs text-zinc-700 whitespace-nowrap font-mono">
                                <span>{formatDatePart(o.createdAt)}</span>
                                {formatTimePart(o.createdAt) && (
                                  <span className="block text-[11px] text-zinc-400">
                                    {formatTimePart(o.createdAt)}
                                  </span>
                                )}
                              </td>
                              <td className="py-3 px-4 font-mono text-xs font-semibold text-zinc-800">
                                {refNo}
                              </td>
                              <td className="py-3 px-4">
                                <span
                                  className={`inline-block px-2 py-0.5 text-[11px] font-semibold rounded-md ${
                                    o.orderType === 'WHOLESALE'
                                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                      : 'bg-sky-50 text-sky-700 border border-sky-200'
                                  }`}
                                >
                                  {o.orderType === 'WHOLESALE'
                                    ? tr('হোলসেল সেল', 'Wholesale')
                                    : tr('সিঙ্গেল সেল', 'Single')}
                                </span>
                              </td>
                              <td className="py-3 px-4">
                                <p className="font-medium text-zinc-900">{o.customerName}</p>
                                <p className="font-mono text-xs text-zinc-500">{o.customerPhone}</p>
                              </td>
                              <td className="py-3 px-4 text-right font-mono tabular-nums text-zinc-700">
                                {totalPairs}
                              </td>
                              <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-[#4F46E5]">
                                {formatBDT(o.totalAmount)}
                              </td>
                              <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700">
                                {formatBDT(o.paidAmount)}
                              </td>
                              <td className="py-3 px-4 text-right font-mono tabular-nums text-rose-600">
                                {o.dueAmount > 0 ? formatBDT(o.dueAmount) : '—'}
                              </td>
                              <td className="py-3 px-4 text-right">
                                <button
                                  type="button"
                                  onClick={() => setActiveMemo(o.memo || buildFallbackOrderMemo(o))}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#4F46E5] bg-[#EEF0FF] hover:bg-[#dfe2ff] rounded-lg cursor-pointer transition-colors"
                                >
                                  <FileText className="w-3.5 h-3.5" />
                                  {tr('মেমো', 'Memo')}
                                </button>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ================= 8B. TOTAL EXPENSES REPORT TABLE (মোট খরচ) ================= */}
          {section === 'total-expenses' && canAccessSection('total-expenses') && (
            <div className="space-y-6">
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <h1 className="font-display text-lg sm:text-2xl font-bold text-zinc-900 truncate">
                    <span className="sm:hidden">{tr('মোট খরচের হিসাব', 'Total Expenses')}</span>
                    <span className="hidden sm:inline">{tr('দোকানের মোট খরচের হিসাব', 'Total Shop Expenses')}</span>
                  </h1>
                  <button
                    type="button"
                    onClick={() => selectSection('expenses')}
                    className="min-h-[36px] sm:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 sm:px-4 py-1.5 sm:py-2 text-xs font-semibold text-white bg-[#4F46E5] hover:bg-[#4338CA] rounded-xl cursor-pointer transition-colors whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    <span className="sm:hidden">{tr('নতুন খরচ', 'Add Expense')}</span>
                    <span className="hidden sm:inline">{tr('নতুন খরচ যোগ করুন', 'Add New Expense')}</span>
                  </button>
                </div>
                <p className="text-xs sm:text-sm text-zinc-500">
                  {tr(
                    'দোকানে হওয়া সকল খরচের পূর্ণাঙ্গ তালিকা, খাত অনুযায়ী ফিল্টার এবং সর্বমোট হিসাব।',
                    'Complete itemized table of every shop expense with category and period filters.'
                  )}
                </p>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
                <div className="bg-white border border-zinc-200 rounded-xl sm:rounded-2xl p-3.5 sm:p-5 space-y-1 min-w-0">
                  <p className="text-[11px] sm:text-xs text-zinc-500 truncate">{tr('আজকের খরচ', "Today's Expenses")}</p>
                  <p className="font-mono text-lg sm:text-2xl font-bold text-[#4F46E5] tabular-nums truncate">
                    {formatBDT(expenseStats.today)}
                  </p>
                </div>
                <div className="bg-white border border-zinc-200 rounded-xl sm:rounded-2xl p-3.5 sm:p-5 space-y-1 min-w-0">
                  <p className="text-[11px] sm:text-xs text-zinc-500 truncate">{tr('এ সপ্তাহের খরচ', 'This Week')}</p>
                  <p className="font-mono text-lg sm:text-2xl font-bold text-zinc-900 tabular-nums truncate">
                    {formatBDT(expenseStats.week)}
                  </p>
                </div>
                <div className="bg-white border border-zinc-200 rounded-xl sm:rounded-2xl p-3.5 sm:p-5 space-y-1 min-w-0">
                  <p className="text-[11px] sm:text-xs text-zinc-500 truncate">{tr('এ মাসের খরচ', 'This Month')}</p>
                  <p className="font-mono text-lg sm:text-2xl font-bold text-zinc-900 tabular-nums truncate">
                    {formatBDT(expenseStats.month)}
                  </p>
                </div>
                <div className="bg-white border border-zinc-200 border-b-2 border-b-rose-500 rounded-xl sm:rounded-2xl p-3.5 sm:p-5 space-y-1 min-w-0">
                  <p className="text-[11px] sm:text-xs text-zinc-500 truncate">
                    {tr('সর্বমোট দোকান খরচ', 'All-Time Total')}
                  </p>
                  <p className="font-mono text-lg sm:text-2xl font-bold text-rose-600 tabular-nums truncate">
                    {formatBDT(expenseStats.allTime)}
                  </p>
                </div>
              </div>

              <div className="bg-white border border-zinc-200 rounded-2xl overflow-hidden">
                <div className="p-3.5 sm:p-5 border-b border-zinc-100 space-y-2.5">
                  <div className="relative flex items-center justify-between gap-2 min-h-[38px] pr-11">
                    <div className="inline-flex items-center gap-0.5 sm:gap-1 p-1 bg-zinc-100 rounded-xl flex-nowrap overflow-x-auto no-scrollbar max-w-full">
                      {(
                        [
                          { id: 'ALL', bn: 'সবসময়', en: 'All Time' },
                          { id: 'TODAY', bn: 'আজ', en: 'Today' },
                          { id: 'WEEK', bn: '৭ দিন', en: '7 Days' },
                          { id: 'MONTH', bn: 'এই মাস', en: 'This Month' },
                        ] as const
                      ).map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setTotalExpensePeriod(tab.id)}
                          className={`px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold rounded-lg cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                            totalExpensePeriod === tab.id
                              ? 'bg-white text-[#4F46E5] shadow-xs'
                              : 'text-zinc-600 hover:text-zinc-900'
                          }`}
                        >
                          {tr(tab.bn, tab.en)}
                        </button>
                      ))}
                    </div>

                    <ExpandableSearch
                      value={totalExpenseSearch}
                      onChange={setTotalExpenseSearch}
                      placeholder={tr('খাত, মন্তব্য বা তারিখ খুঁজুন...', 'Search note or date...')}
                      expandedWidthClass="w-full sm:w-80"
                    />
                  </div>

                  <div className="relative w-full">
                    <select
                      value={totalExpenseCategory}
                      onChange={(e) => setTotalExpenseCategory(e.target.value)}
                      className="w-full min-h-[40px] pl-3 pr-10 py-1.5 text-xs border border-zinc-200 rounded-xl bg-white appearance-none focus:outline-none focus:border-[#4F46E5] cursor-pointer"
                    >
                      <option value="ALL">{tr('সকল ক্যাটাগরি', 'All Categories')}</option>
                      {EXPENSE_CATEGORIES.map((c) => (
                        <option key={c.value} value={c.value}>
                          {tr(c.value, c.en)}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-zinc-500 pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2" />
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-zinc-200 bg-zinc-50 text-xs text-zinc-500">
                        <th className="py-3 px-4 font-semibold w-14">#</th>
                        <th className="py-3 px-4 font-semibold">
                          {tr('তারিখ ও সময়', 'Date & Time')}
                        </th>
                        <th className="py-3 px-4 font-semibold">
                          {tr('খরচের খাত / ক্যাটাগরি', 'Expense Category')}
                        </th>
                        <th className="py-3 px-4 font-semibold">
                          {tr('খরচের বিবরণ / নোট', 'Details & Note')}
                        </th>
                        <th className="py-3 px-4 font-semibold text-right">
                          {tr('পরিমাণ (৳)', 'Amount (৳)')}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100">
                      {filteredTotalExpenses.length === 0 ? (
                        <tr>
                          <td
                            colSpan={5}
                            className="py-12 px-4 text-center text-xs sm:text-sm text-zinc-500"
                          >
                            {tr(
                              'এই ফিল্টারে কোনো খরচের রেকর্ড পাওয়া যায়নি।',
                              'No shop expenses match the selected filters.'
                            )}
                          </td>
                        </tr>
                      ) : (
                        filteredTotalExpenses.map((ex, idx) => {
                          const catMeta = EXPENSE_CATEGORIES.find(
                            (c) => c.value === ex.category
                          );
                          return (
                            <tr key={ex.id} className="hover:bg-zinc-50/70">
                              <td className="py-3 px-4 font-mono text-xs text-zinc-400 tabular-nums">
                                {idx + 1}
                              </td>
                              <td className="py-3 px-4 text-xs text-zinc-700 whitespace-nowrap">
                                <span className="font-medium">
                                  {new Date(ex.createdAt).toLocaleDateString('en-GB', {
                                    day: '2-digit',
                                    month: 'short',
                                    year: 'numeric',
                                  })}
                                </span>
                                <span className="block text-[11px] text-zinc-400 font-mono">
                                  {new Date(ex.createdAt).toLocaleTimeString()}
                                </span>
                              </td>
                              <td className="py-3 px-4 text-xs font-semibold text-[#4F46E5]">
                                {catMeta ? tr(catMeta.value, catMeta.en) : ex.category}
                              </td>
                              <td className="py-3 px-4 text-xs text-zinc-700">
                                {ex.note || '—'}
                              </td>
                              <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-rose-600">
                                {formatBDT(ex.amount)}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                    {filteredTotalExpenses.length > 0 && (
                      <tfoot>
                        <tr className="border-t-2 border-zinc-200 bg-zinc-50/90 font-bold text-sm">
                          <td colSpan={4} className="py-3.5 px-4 text-right text-zinc-700">
                            {tr(
                              `মোট (${filteredTotalExpenses.length} টি খরচ):`,
                              `Total (${filteredTotalExpenses.length} expenses):`
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono tabular-nums text-base text-rose-600">
                            {formatBDT(filteredTotalExpensesSum)}
                          </td>
                        </tr>
                      </tfoot>
                    )}
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ================= 9. DAILY SHOP EXPENSES (দোকান খরচ) ================= */}
          {section === 'expenses' && canAccessSection('expenses') && (
            <div className="space-y-6">
              <h1 className="font-display text-2xl font-bold text-zinc-900">
                {tr('দোকানের খরচ ও অন্যান্য বিবিধ হিসাব (Daily Shop Expenses)', 'Daily Shop Expenses & Miscellaneous')}
              </h1>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-white border border-zinc-200 rounded-2xl p-5 text-center space-y-1">
                  <p className="text-xs text-zinc-500">{tr('আজকের বিবিধ খরচ', "Today's Expenses")}</p>
                  <p className="font-mono text-2xl font-bold text-[#4F46E5] tabular-nums">
                    {formatBDT(expenseStats.today)}
                  </p>
                </div>
                <div className="bg-white border border-zinc-200 rounded-2xl p-5 text-center space-y-1">
                  <p className="text-xs text-zinc-500">{tr('এ সপ্তাহের খরচ', 'This Week Expenses')}</p>
                  <p className="font-mono text-2xl font-bold text-[#4F46E5] tabular-nums">
                    {formatBDT(expenseStats.week)}
                  </p>
                </div>
                <div className="bg-white border border-zinc-200 rounded-2xl p-5 text-center space-y-1">
                  <p className="text-xs text-zinc-500">{tr('এ মাসের খরচ', 'This Month Expenses')}</p>
                  <p className="font-mono text-2xl font-bold text-[#4F46E5] tabular-nums">
                    {formatBDT(expenseStats.month)}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <form
                  onSubmit={handleSaveExpense}
                  className="lg:col-span-4 bg-white border border-zinc-200 rounded-2xl p-6 space-y-4"
                >
                  <h2 className="font-display text-lg font-bold text-zinc-900">
                    {tr('নতুন খরচ যোগ করুন', 'Add New Expense')}
                  </h2>
                  <div>
                    <label className="block text-xs text-zinc-600 mb-1">
                      {tr('খরচের খাত / ক্যাটাগরি', 'Expense Category')}
                    </label>
                    <select
                      value={expCategory}
                      onChange={(e) => setExpCategory(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm border border-zinc-200 rounded-xl bg-white"
                    >
                      {EXPENSE_CATEGORIES.map((c) => (
                        <option key={c.value} value={c.value}>
                          {tr(c.value, c.en)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-zinc-600 mb-1">
                      {tr('খরচের পরিমাণ (৳)', 'Expense Amount (৳)')}
                    </label>
                    <input
                      type="number"
                      min={1}
                      required
                      value={expAmount}
                      onChange={(e) => setExpAmount(e.target.value)}
                      placeholder={tr('যেমন: 500', 'e.g. 500')}
                      className="w-full px-3.5 py-2.5 text-sm font-mono border border-zinc-200 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-zinc-600 mb-1">
                      {tr('খরচের বিবরণ / মন্তব্য', 'Description / Note')}
                    </label>
                    <textarea
                      rows={3}
                      value={expNote}
                      onChange={(e) => setExpNote(e.target.value)}
                      placeholder={tr('মন্তব্য লিখুন (যেমন: দুপুরের চা-নাস্তা)', 'Write a note (e.g. afternoon tea & snacks)')}
                      className="w-full px-3.5 py-2.5 text-sm border border-zinc-200 rounded-xl"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full py-3 px-4 text-sm font-semibold text-white bg-[#4F46E5] hover:bg-[#4338CA] rounded-xl cursor-pointer transition-colors"
                  >
                    {tr('+ খরচ সেভ করুন', '+ Save Expense')}
                  </button>
                </form>

                <div className="lg:col-span-8 bg-white border border-zinc-200 rounded-2xl p-4 sm:p-6 space-y-4">
                  <div className="relative flex items-center justify-between gap-2 min-h-[38px] pr-11">
                    <h2 className="font-display text-base sm:text-lg font-bold text-zinc-900 truncate">
                      {tr('খরচের খতিয়ান ও ইতিহাস', 'Expense Ledger & History')} ({filteredExpensesHistory.length})
                    </h2>
                    <ExpandableSearch
                      value={expensesSearch}
                      onChange={setExpensesSearch}
                      placeholder={tr(
                        'খাত, মন্তব্য, টাকা বা তারিখ খুঁজুন...',
                        'Search category, note, amount, or date...'
                      )}
                    />
                  </div>

                  {/* Mobile Cards */}
                  <div className="md:hidden divide-y divide-zinc-100">
                    {filteredExpensesHistory.length === 0 ? (
                      <div className="py-8 text-center text-xs text-zinc-500">
                        {expensesSearch.trim()
                          ? tr('খোঁজার সাথে কোনো খরচ পাওয়া যায়নি।', 'No matching expenses found.')
                          : tr('এখনও কোনো খরচ যুক্ত করা হয়নি।', 'No expenses recorded yet.')}
                      </div>
                    ) : (
                      filteredExpensesHistory.map((ex) => {
                        const catMeta = EXPENSE_CATEGORIES.find((c) => c.value === ex.category);
                        return (
                          <div key={ex.id} className="py-3 space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-[#4F46E5]">
                                {catMeta ? tr(catMeta.value, catMeta.en) : ex.category}
                              </span>
                              <span className="font-mono text-sm font-bold text-rose-600 tabular-nums">
                                {formatBDT(ex.amount)}
                              </span>
                            </div>
                            {ex.note && (
                              <p className="text-xs text-zinc-700">{ex.note}</p>
                            )}
                            <p className="text-[11px] text-zinc-400">
                              {new Date(ex.createdAt).toLocaleString()}
                            </p>
                          </div>
                        );
                      })
                    )}
                  </div>

                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="bg-[#6366F1] text-white text-xs">
                          <th className="py-3 px-4 rounded-l-lg font-medium">
                            {tr('তারিখ ও সময়', 'Date & Time')}
                          </th>
                          <th className="py-3 px-4 font-medium">{tr('ক্যাটাগরি', 'Category')}</th>
                          <th className="py-3 px-4 font-medium">{tr('বিবরণ ও মন্তব্য', 'Details & Note')}</th>
                          <th className="py-3 px-4 rounded-r-lg font-medium text-right">
                            {tr('পরিমাণ (৳)', 'Amount (৳)')}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-100">
                        {filteredExpensesHistory.length === 0 ? (
                          <tr>
                            <td
                              colSpan={4}
                              className="py-10 text-center text-xs text-zinc-500"
                            >
                              {expensesSearch.trim()
                                ? tr('খোঁজার সাথে কোনো খরচ পাওয়া যায়নি।', 'No matching expenses found.')
                                : tr('এখনও কোনো খরচ যুক্ত করা হয়নি।', 'No expenses recorded yet.')}
                            </td>
                          </tr>
                        ) : (
                          filteredExpensesHistory.map((ex) => {
                            const catMeta = EXPENSE_CATEGORIES.find((c) => c.value === ex.category);
                            return (
                              <tr key={ex.id}>
                                <td className="py-3 px-4 text-xs text-zinc-600">
                                  {new Date(ex.createdAt).toLocaleDateString(
                                    'en-GB'
                                  )}
                                  <span className="block text-[11px] text-zinc-400">
                                    {new Date(ex.createdAt).toLocaleTimeString()}
                                  </span>
                                </td>
                                <td className="py-3 px-4 text-xs font-medium text-[#4F46E5]">
                                  {catMeta ? tr(catMeta.value, catMeta.en) : ex.category}
                                </td>
                                <td className="py-3 px-4 text-xs text-zinc-700">
                                  {ex.note || '—'}
                                </td>
                                <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-rose-600">
                                  {formatBDT(ex.amount)}
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ================= 10. INVOICE HISTORY (ইনভয়েস সমূহ) ================= */}
          {section === 'invoices' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h1 className="font-display text-xl sm:text-2xl font-bold text-zinc-900">
                  {tr('ইনভয়েস হিস্ট্রি (Invoice History)', 'Invoice History')}
                </h1>
                {canAccessSection('invoice-studio') && (
                  <button
                    type="button"
                    onClick={() => selectSection('invoice-studio')}
                    className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#4F46E5] hover:bg-[#4338CA] rounded-xl cursor-pointer transition-colors"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{tr('ইনভয়েস স্টুডিও (ডিজাইন)', 'Invoice Studio')}</span>
                  </button>
                )}
              </div>

              <div className={`grid grid-cols-1 ${canManageAllOps ? 'sm:grid-cols-3' : 'sm:grid-cols-2'} gap-4`}>
                <div className="bg-white border border-zinc-200 border-b-2 border-b-[#4F46E5] rounded-2xl p-5 text-center space-y-1">
                  <p className="text-xs text-zinc-500">{tr('মোট ইনভয়েস', 'Total Invoices')}</p>
                  <p className="font-mono text-2xl font-bold text-[#4F46E5] tabular-nums">
                    {overview?.totalInvoices ?? completedInvoices.length}
                  </p>
                </div>
                <div className="bg-white border border-zinc-200 border-b-2 border-b-emerald-600 rounded-2xl p-5 text-center space-y-1">
                  <p className="text-xs text-zinc-500">{tr('বিক্রিত জুতার পরিমাণ', 'Total Pairs Sold')}</p>
                  <p className="font-mono text-2xl font-bold text-[#4F46E5] tabular-nums">
                    {overview?.totalPairsSold ??
                      completedInvoices.reduce(
                        (s, o) => s + o.items.reduce((p, it) => p + it.quantity, 0),
                        0
                      )}{' '}
                    {tr('জোড়া', 'pairs')}
                  </p>
                </div>
                {canManageAllOps && (
                  <div className="bg-white border border-zinc-200 border-b-2 border-b-[#4F46E5] rounded-2xl p-5 text-center space-y-1">
                    <p className="text-xs text-zinc-500">{tr('সর্বমোট ক্যাশ কালেকশন', 'Total Cash Collection')}</p>
                    <p className="font-mono text-2xl font-bold text-[#4F46E5] tabular-nums">
                      {formatBDT(overview?.totalCashCollection ?? 0)}
                    </p>
                  </div>
                )}
              </div>

              <div className="bg-white border border-zinc-200 rounded-2xl p-4 sm:p-6 space-y-5">
                <div className="relative flex items-center justify-between gap-2 min-h-[38px] pr-11">
                  <span className="text-xs text-zinc-500 whitespace-nowrap">
                    {tr('ফিল্টারকৃত ইনভয়েস:', 'Filtered Invoices:')}{' '}
                    <strong className="font-mono text-[#4F46E5]">
                      {completedInvoices.length} {tr('টি', '')}
                    </strong>
                  </span>
                  <ExpandableSearch
                    value={invoiceSearch}
                    onChange={setInvoiceSearch}
                    placeholder={tr('গ্রাহকের নাম, মোবাইল বা মেমো নং লিখে খুঁজুন...', 'Search by customer, phone, or memo no...')}
                  />
                </div>

                {/* Mobile Invoice Cards */}
                <div className="md:hidden divide-y divide-zinc-100">
                  {completedInvoices.length === 0 ? (
                    <div className="py-10 text-center text-xs text-zinc-500">
                      {tr('এখনও কোনো ইনভয়েস জেনারেট হয়নি। অর্ডার কমপ্লিট করলেই অটো মেমো তৈরি হবে।', 'No invoices generated yet. Memos are auto-generated when orders complete.')}
                    </div>
                  ) : (
                    completedInvoices.map((o) => (
                      <div key={o.id} className="py-3.5 space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-semibold text-sm text-zinc-900">
                              {o.customerName}
                            </p>
                            <p className="text-xs font-mono text-zinc-500">
                              {o.memo?.memoNumber} ·{' '}
                              {o.orderType === 'WHOLESALE' ? tr('পাইকারি', 'Wholesale') : tr('খুচরা', 'Retail')}
                            </p>
                            <p className="text-xs font-mono text-zinc-500">
                              {o.customerPhone} ·{' '}
                              {formatDatePart(o.createdAt)} · {formatTimePart(o.createdAt)}
                            </p>
                          </div>
                          <div className="text-right shrink-0">
                            <p className="font-mono text-sm font-bold text-[#4F46E5]">
                              {formatBDT(o.totalAmount)}
                            </p>
                            {o.dueAmount > 0 && (
                              <p className="text-[11px] font-mono text-rose-600">
                                {tr('বকেয়া:', 'Due:')} {formatBDT(o.dueAmount)}
                              </p>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setActiveMemo(o.memo)}
                            className="flex-1 min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#4F46E5] bg-[#EEF0FF] rounded-lg cursor-pointer"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            {tr('মেমো দেখুন', 'View Memo')}
                          </button>
                          <button
                            type="button"
                            onClick={() => downloadMemoPdf(o.memo!.snapshotJson, shopSettings)}
                            className="flex-1 min-h-[40px] inline-flex items-center justify-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-[#4F46E5] rounded-lg cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" />
                            {tr('PDF ডাউনলোড', 'Download PDF')}
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="bg-zinc-50 border-b border-zinc-200 text-xs text-zinc-500">
                        <th className="py-3 px-4 font-medium">{tr('তারিখ ও সময়', 'Date & Time')}</th>
                        <th className="py-3 px-4 font-medium">{tr('গ্রাহক / বিবরণ', 'Customer / Details')}</th>
                        <th className="py-3 px-4 font-medium">{tr('মোবাইল নম্বর', 'Mobile No.')}</th>
                        <th className="py-3 px-4 font-medium">{tr('সর্বমোট বিল (৳)', 'Total Bill (৳)')}</th>
                        <th className="py-3 px-4 font-medium text-right">{tr('অ্যাকশন', 'Actions')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100">
                      {completedInvoices.length === 0 ? (
                        <tr>
                          <td
                            colSpan={5}
                            className="py-10 text-center text-xs text-zinc-500"
                          >
                            {tr('এখনও কোনো ইনভয়েস জেনারেট হয়নি। অর্ডার কমপ্লিট করলেই অটো মেমো তৈরি হবে।', 'No invoices generated yet. Memos are auto-generated when orders complete.')}
                          </td>
                        </tr>
                      ) : (
                        completedInvoices.map((o) => (
                          <tr key={o.id} className="hover:bg-zinc-50">
                            <td className="py-3 px-4 text-xs text-zinc-700">
                              {new Date(o.createdAt).toLocaleDateString('en-GB')}
                              <span className="block text-[11px] text-zinc-400">
                                {new Date(o.createdAt).toLocaleTimeString()}
                              </span>
                            </td>
                            <td className="py-3 px-4">
                              <p className="font-semibold text-zinc-900">
                                {o.customerName}
                              </p>
                              <p className="text-xs text-zinc-500">
                                {o.memo?.memoNumber} ·{' '}
                                {o.orderType === 'WHOLESALE' ? tr('পাইকারি', 'Wholesale') : tr('খুচরা', 'Retail')}
                              </p>
                            </td>
                            <td className="py-3 px-4 font-mono text-xs text-zinc-700">
                              {o.customerPhone}
                            </td>
                            <td className="py-3 px-4 font-mono tabular-nums font-semibold text-[#4F46E5]">
                              {formatBDT(o.totalAmount)}
                              {o.dueAmount > 0 && (
                                <span className="block text-[11px] text-rose-600">
                                  {tr('বকেয়া:', 'Due:')} {formatBDT(o.dueAmount)}
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-4 text-right">
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => setActiveMemo(o.memo)}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#4F46E5] bg-[#EEF0FF] hover:bg-[#dfe2ff] rounded-lg cursor-pointer"
                                >
                                  <FileText className="w-3.5 h-3.5" />
                                  {tr('মেমো', 'Memo')}
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    downloadMemoPdf(o.memo!.snapshotJson, shopSettings)
                                  }
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-white bg-[#4F46E5] hover:bg-[#4338CA] rounded-lg cursor-pointer"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                  PDF
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ================= 11. GENERAL LEDGER (লেজার বুক) ================= */}
          {section === 'ledger' && canAccessSection('ledger') && (
            <div className="space-y-5 sm:space-y-6">
              {/* Top Title Bar + Add Entry Button */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h1 className="font-display text-xl sm:text-2xl font-bold text-zinc-900">
                  {tr('হিসাবের খাতা (Ledger)', 'General Ledger')}
                </h1>

                <button
                  type="button"
                  onClick={() => setShowLedgerModal(true)}
                  className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#4F46E5] hover:bg-[#4338CA] rounded-xl cursor-pointer transition-colors shadow-xs shrink-0"
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>{tr('এন্ট্রি যোগ করুন', 'Add Entry')}</span>
                </button>
              </div>

              {/* 3 Gradient KPI Summary Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* 1. Total Debit */}
                <div className="relative overflow-hidden bg-gradient-to-br from-rose-50/90 via-white to-rose-50/60 border border-rose-200/80 rounded-2xl p-5 shadow-xs">
                  <div className="flex items-end justify-between gap-2">
                    <div className="space-y-3">
                      <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-rose-500 to-rose-600 text-white shadow-sm shadow-rose-500/25 flex items-center justify-center">
                        <TrendingUp className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-zinc-600">
                          {tr('মোট ডেবিট (ব্যয়)', 'Total Debit (Out)')}
                        </p>
                        <p className="font-mono text-xl sm:text-2xl font-extrabold text-zinc-900 tabular-nums whitespace-nowrap mt-0.5">
                          {formatBDT(ledgerData.totalDebit)}
                        </p>
                      </div>
                    </div>

                    <svg
                      viewBox="0 0 120 42"
                      className="w-20 sm:w-24 h-10 shrink-0 overflow-visible"
                      aria-hidden="true"
                    >
                      <path
                        d={ledgerSparklines.debitPath}
                        fill="none"
                        stroke="#F43F5E"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </div>
                </div>

                {/* 2. Total Credit */}
                <div className="relative overflow-hidden bg-gradient-to-br from-emerald-50/90 via-white to-emerald-50/60 border border-emerald-200/80 rounded-2xl p-5 shadow-xs">
                  <div className="flex items-end justify-between gap-2">
                    <div className="space-y-3">
                      <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-emerald-600 text-white shadow-sm shadow-emerald-500/25 flex items-center justify-center">
                        <TrendingDown className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-zinc-600">
                          {tr('মোট ক্রেডিট (আয়)', 'Total Credit (In)')}
                        </p>
                        <p className="font-mono text-xl sm:text-2xl font-extrabold text-zinc-900 tabular-nums whitespace-nowrap mt-0.5">
                          {formatBDT(ledgerData.totalCredit)}
                        </p>
                      </div>
                    </div>

                    <svg
                      viewBox="0 0 120 42"
                      className="w-20 sm:w-24 h-10 shrink-0 overflow-visible"
                      aria-hidden="true"
                    >
                      <path
                        d={ledgerSparklines.creditPath}
                        fill="none"
                        stroke="#10B981"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </div>
                </div>

                {/* 3. Current Balance (Dark Luxury Card) */}
                <div className="relative overflow-hidden bg-gradient-to-br from-[#12162C] via-[#1B2042] to-[#3B2618] border border-amber-500/35 rounded-2xl p-5 shadow-md text-white">
                  <div className="space-y-3">
                    <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-400/35 text-amber-300 flex items-center justify-center">
                      <Wallet className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-xs font-medium text-zinc-300">
                        {tr('চলতি ব্যালেন্স (Balance)', 'Current Balance')}
                      </p>
                      <p className="font-mono text-xl sm:text-2xl font-extrabold text-amber-300 tabular-nums whitespace-nowrap mt-0.5">
                        {formatBDT(ledgerData.currentBalance)}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Ledger Entries Table Card */}
              <div className="bg-white border border-zinc-200/90 rounded-2xl p-4 sm:p-6 shadow-xs space-y-4">
                {/* Single-Line Filter Pills (Left) & Left-Expanding Search Bar (Right, 0.5s) */}
                <div className="space-y-2.5">
                  <div className="relative flex items-center justify-between gap-2 min-h-[40px]">
                    <div
                      className={`flex items-center gap-1.5 pr-11 flex-wrap sm:flex-nowrap transition-opacity duration-500 ${
                        ledgerSearchOpen || ledgerSearch.length > 0
                          ? 'opacity-0 pointer-events-none lg:opacity-100 lg:pointer-events-auto'
                          : 'opacity-100'
                      }`}
                    >
                      {[
                        { id: 'ALL' as const, label: tr('সব', 'All') },
                        { id: 'CREDIT' as const, label: tr('আয়', 'Credit') },
                        { id: 'DEBIT' as const, label: tr('ব্যয়', 'Debit') },
                      ].map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setLedgerTypeFilter(tab.id)}
                          className={`min-h-[34px] px-3 sm:px-3.5 py-1 text-xs font-semibold rounded-full border cursor-pointer transition-colors ${
                            ledgerTypeFilter === tab.id
                              ? 'bg-[#EEF0FF] border-[#4F46E5] text-[#4F46E5]'
                              : 'bg-zinc-50 border-zinc-200 text-zinc-600 hover:bg-zinc-100'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}

                      <button
                        type="button"
                        onClick={() => setShowLedgerDateInput((prev) => !prev)}
                        className={`min-h-[34px] inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1 text-xs font-semibold rounded-full border cursor-pointer transition-colors ${
                          showLedgerDateInput || ledgerDateFilter
                            ? 'bg-[#EEF0FF] border-[#4F46E5] text-[#4F46E5]'
                            : 'bg-zinc-50 border-zinc-200 text-zinc-600 hover:bg-zinc-100'
                        }`}
                      >
                        <Calendar className="w-3.5 h-3.5" />
                        <span>{tr('ফিল্টার', 'Filter')}</span>
                      </button>
                    </div>

                    {/* Right-Anchored Leftward Expanding Search Bar (0.5s transition) */}
                    <div
                      className={`absolute right-0 top-1/2 -translate-y-1/2 z-10 flex items-center h-9 sm:h-[38px] overflow-hidden border transition-all duration-500 ease-out ${
                        ledgerSearchOpen || ledgerSearch.length > 0
                          ? 'w-full lg:w-72 xl:w-80 rounded-xl bg-white border-[#4F46E5]/50 ring-2 ring-[#4F46E5]/15 shadow-xs'
                          : 'w-9 rounded-full bg-zinc-50 hover:bg-[#EEF0FF] border-zinc-200 hover:border-[#4F46E5]/30'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          if (!(ledgerSearchOpen || ledgerSearch.length > 0)) {
                            setLedgerSearchOpen(true);
                            setTimeout(() => ledgerSearchInputRef.current?.focus(), 60);
                          } else {
                            ledgerSearchInputRef.current?.focus();
                          }
                        }}
                        title={tr('খুঁজুন', 'Search')}
                        aria-label={tr('খুঁজুন', 'Search')}
                        className={`w-9 h-full flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                          ledgerSearchOpen || ledgerSearch.length > 0
                            ? 'text-[#4F46E5]'
                            : 'text-zinc-600 hover:text-[#4F46E5]'
                        }`}
                      >
                        <Search className="w-4 h-4" />
                      </button>

                      <input
                        ref={ledgerSearchInputRef}
                        type="text"
                        value={ledgerSearch}
                        onChange={(e) => setLedgerSearch(e.target.value)}
                        placeholder={tr(
                          'বিবরণ বা তারিখ লিখে খুঁজুন...',
                          'Search by description or date...'
                        )}
                        tabIndex={ledgerSearchOpen || ledgerSearch.length > 0 ? 0 : -1}
                        className={`flex-1 min-w-0 h-full bg-transparent text-xs text-zinc-900 placeholder:text-zinc-400 outline-none transition-opacity duration-300 ${
                          ledgerSearchOpen || ledgerSearch.length > 0
                            ? 'opacity-100 pr-1'
                            : 'opacity-0 pointer-events-none w-0 p-0'
                        }`}
                      />

                      <button
                        type="button"
                        onClick={() => {
                          setLedgerSearch('');
                          setLedgerSearchOpen(false);
                        }}
                        tabIndex={ledgerSearchOpen || ledgerSearch.length > 0 ? 0 : -1}
                        title={tr('বন্ধ করুন', 'Close')}
                        aria-label={tr('বন্ধ করুন', 'Close')}
                        className={`h-7 rounded-lg text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 flex items-center justify-center shrink-0 cursor-pointer transition-all duration-300 ${
                          ledgerSearchOpen || ledgerSearch.length > 0
                            ? 'w-7 mr-1.5 opacity-100'
                            : 'w-0 mr-0 opacity-0 pointer-events-none overflow-hidden'
                        }`}
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Inline Date Filter Input */}
                  {showLedgerDateInput && (
                    <div className="flex items-center gap-2 pt-0.5">
                      <input
                        type="date"
                        value={ledgerDateFilter}
                        onChange={(e) => setLedgerDateFilter(e.target.value)}
                        className="min-h-[36px] px-3 py-1 text-xs border border-zinc-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
                      />
                      {ledgerDateFilter && (
                        <button
                          type="button"
                          onClick={() => setLedgerDateFilter('')}
                          title={tr('তারিখ ফিল্টার মুছুন', 'Clear date filter')}
                          className="w-8 h-8 rounded-xl bg-rose-50 text-rose-600 hover:bg-rose-100 flex items-center justify-center cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Mobile Ledger Cards */}
                <div className="md:hidden divide-y divide-zinc-200/80 rounded-xl border border-zinc-200 overflow-hidden">
                  {filteredLedger.length === 0 ? (
                    <div className="py-10 text-center text-xs text-zinc-500">
                      {tr('লেজার বুকে কোনো এন্ট্রি নেই।', 'No entries in the general ledger.')}
                    </div>
                  ) : (
                    filteredLedger.map((entry, idx) => (
                      <div
                        key={entry.id}
                        className={`px-3.5 py-3.5 space-y-2 ${
                          idx % 2 === 1 ? 'bg-indigo-50/70' : 'bg-white'
                        }`}
                      >
                        {entry.invoiceNo && (
                          <div>
                            <span className="inline-block px-2 py-0.5 rounded-md bg-white border border-zinc-200 font-mono text-[10px] font-medium text-zinc-700">
                              {entry.invoiceNo}
                            </span>
                          </div>
                        )}

                        <div className="flex items-center justify-between gap-2.5">
                          <p className="text-xs leading-relaxed font-medium text-zinc-900 min-w-0 flex-1">
                            {entry.description}
                          </p>

                          <div className="text-right font-mono tabular-nums shrink-0">
                            {entry.credit > 0 && (
                              <span className="inline-block px-2.5 py-1 rounded-md bg-emerald-100/85 text-xs font-bold text-emerald-800">
                                + {Number(entry.credit || 0).toLocaleString('en-US')}
                              </span>
                            )}
                            {entry.debit > 0 && (
                              <span className="inline-block px-2.5 py-1 rounded-md bg-rose-100/85 text-xs font-bold text-rose-700">
                                - {Number(entry.debit || 0).toLocaleString('en-US')}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-0.5">
                          <p className="text-[11px] text-zinc-500">
                            {new Date(entry.createdAt).toLocaleDateString('en-GB')}
                          </p>
                          <p className="text-xs font-mono tabular-nums font-bold text-zinc-950 shrink-0">
                            <span className="font-sans text-[11px] font-semibold text-zinc-600 mr-1">
                              {tr('ব্যালেন্স:', 'Bal:')}
                            </span>
                            {Number(entry.runningBalance || 0).toLocaleString('en-US')}
                          </p>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Desktop Ledger Table */}
                <div className="hidden md:block overflow-x-auto rounded-xl border border-zinc-200">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-zinc-200 text-xs divide-x divide-zinc-200/80">
                        <th className="py-3.5 px-4 font-bold text-zinc-800 bg-zinc-100">
                          {tr('তারিখ ও সময়', 'Date & Time')}
                        </th>
                        <th className="py-3.5 px-4 font-bold text-zinc-800 bg-slate-200/75">
                          {tr('ইনভয়েস নং', 'Invoice No.')}
                        </th>
                        <th className="py-3.5 px-4 font-bold text-zinc-800 bg-zinc-100">
                          {tr('বিবরণ', 'Description')}
                        </th>
                        <th className="py-3.5 px-4 font-bold text-right text-rose-700 bg-slate-200/75">
                          {tr('ডেবিট (ব্যয়)', 'Debit (Out)')}
                        </th>
                        <th className="py-3.5 px-4 font-bold text-right text-emerald-800 bg-zinc-100">
                          {tr('ক্রেডিট (আয়)', 'Credit (In)')}
                        </th>
                        <th className="py-3.5 px-4 font-bold text-right text-zinc-900 bg-slate-200/75">
                          {tr('চলমান ব্যালেন্স', 'Running Balance')}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-200/80">
                      {filteredLedger.length === 0 ? (
                        <tr>
                          <td
                            colSpan={6}
                            className="py-12 text-center text-xs text-zinc-500"
                          >
                            {tr('লেজার বুকে কোনো এন্ট্রি নেই।', 'No entries in the general ledger.')}
                          </td>
                        </tr>
                      ) : (
                        filteredLedger.map((entry, idx) => {
                          const isAltRow = idx % 2 === 1;
                          const evenColTint = isAltRow ? 'bg-indigo-100/65' : 'bg-slate-100/85';

                          return (
                            <tr
                              key={entry.id}
                              className={`${
                                isAltRow ? 'bg-indigo-50/70' : 'bg-white'
                              } hover:bg-[#EEF0FF]/80 transition-colors divide-x divide-zinc-200/75`}
                            >
                              <td className="py-3.5 px-4 text-xs text-zinc-800 whitespace-nowrap">
                                <span className="font-medium block">
                                  {new Date(entry.createdAt).toLocaleDateString('en-GB')}
                                </span>
                                <span className="block text-[11px] text-zinc-500 mt-0.5">
                                  {new Date(entry.createdAt).toLocaleTimeString()}
                                </span>
                              </td>
                              <td className={`py-3.5 px-4 whitespace-nowrap ${evenColTint}`}>
                                {entry.invoiceNo ? (
                                  <span className="inline-block px-2.5 py-1 rounded-lg bg-white border border-zinc-200 font-mono text-[11px] font-medium text-zinc-700">
                                    {entry.invoiceNo}
                                  </span>
                                ) : (
                                  <span className="text-zinc-400 text-xs">—</span>
                                )}
                              </td>
                              <td className="py-3.5 px-4 text-xs sm:text-sm text-zinc-800 font-medium">
                                {entry.description}
                              </td>
                              <td className={`py-3.5 px-4 text-right whitespace-nowrap ${evenColTint}`}>
                                {entry.debit > 0 ? (
                                  <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-rose-100/85 text-rose-700 font-mono text-xs font-bold tabular-nums">
                                    {Number(entry.debit || 0).toLocaleString('en-US')}
                                  </span>
                                ) : (
                                  <span className="text-zinc-400 text-xs">—</span>
                                )}
                              </td>
                              <td className="py-3.5 px-4 text-right whitespace-nowrap">
                                {entry.credit > 0 ? (
                                  <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-emerald-100/85 text-emerald-800 font-mono text-xs font-bold tabular-nums">
                                    {Number(entry.credit || 0).toLocaleString('en-US')}
                                  </span>
                                ) : (
                                  <span className="text-zinc-400 text-xs">—</span>
                                )}
                              </td>
                              <td
                                className={`py-3.5 px-4 text-right font-mono text-sm tabular-nums font-bold text-zinc-900 whitespace-nowrap ${evenColTint}`}
                              >
                                {Number(entry.runningBalance || 0).toLocaleString('en-US')}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ================= 11B. STAFF MANAGEMENT (স্টাফ ম্যানেজমেন্ট) ================= */}
          {section === 'staff' && canAccessSection('staff') && (
            <div className="space-y-6">
              <div>
                <h1 className="font-display text-xl sm:text-2xl font-bold text-zinc-900">
                  {tr('স্টাফ ম্যানেজমেন্ট (Staff Management)', 'Staff Management')}
                </h1>
                <p className="text-xs sm:text-sm text-zinc-500 mt-1">
                  {tr(
                    'অ্যাডমিন, স্টোর ম্যানেজার ও সেলসম্যান যোগ করুন এবং বেতন ও ড্যাশবোর্ড অ্যাক্সেস পরিচালনা করুন।',
                    'Add Admins, Store Managers, and Salesmen and manage salaries & dashboard access.'
                  )}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-white border border-zinc-200 rounded-2xl p-5 text-center space-y-1">
                  <p className="text-xs text-zinc-500">{tr('মোট স্টাফ', 'Total Staff')}</p>
                  <p className="font-mono text-2xl font-bold text-[#4F46E5] tabular-nums">
                    {staffStats.total} {tr('জন', '')}
                  </p>
                </div>
                <div className="bg-white border border-zinc-200 rounded-2xl p-5 text-center space-y-1">
                  <p className="text-xs text-zinc-500">{tr('সক্রিয় স্টাফ', 'Active Staff')}</p>
                  <p className="font-mono text-2xl font-bold text-emerald-700 tabular-nums">
                    {staffStats.active} {tr('জন', '')}
                  </p>
                </div>
                <div className="bg-white border border-zinc-200 rounded-2xl p-5 text-center space-y-1">
                  <p className="text-xs text-zinc-500">{tr('মোট মাসিক বেতন (সক্রিয়)', 'Total Monthly Payroll (Active)')}</p>
                  <p className="font-mono text-2xl font-bold text-zinc-900 tabular-nums">
                    {formatBDT(staffStats.monthlySalary)}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Left Column: Add Staff Form */}
                <form
                  onSubmit={handleCreateStaff}
                  className="lg:col-span-4 bg-white border border-zinc-200 rounded-2xl p-5 sm:p-6 space-y-4"
                >
                  <div className="border-b border-zinc-100 pb-3">
                    <h2 className="font-display text-base sm:text-lg font-bold text-zinc-900 flex items-center gap-2">
                      <UserPlus className="w-4 h-4 text-[#4F46E5]" />
                      {tr('নতুন স্টাফ যোগ করুন', 'Add New Staff Member')}
                    </h2>
                    <p className="text-xs text-zinc-500 mt-0.5">
                      {tr('সঠিক নাম, মোবাইল নম্বর ও রোল (Admin / Store Manager / Salesman) নির্বাচন করুন।', 'Enter full name, mobile number, and select a role.')}
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1">
                      {tr('স্টাফের নাম', 'Staff Name')} <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={staffName}
                      onChange={(e) => setStaffName(e.target.value)}
                      placeholder={tr('যেমন: মো. রাকিব হাসান', 'e.g. Md. Rakib Hasan')}
                      className="w-full min-h-[44px] px-3.5 py-2 text-sm border border-zinc-200 rounded-xl focus:outline-none focus:border-[#4F46E5]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1">
                      {tr('মোবাইল নম্বর', 'Mobile Number')} <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="tel"
                      required
                      value={staffPhone}
                      onChange={(e) => setStaffPhone(e.target.value)}
                      placeholder="017XXXXXXXX"
                      className="w-full min-h-[44px] px-3.5 py-2 text-sm font-mono border border-zinc-200 rounded-xl focus:outline-none focus:border-[#4F46E5]"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 mb-1">
                        {tr('পদবি / রোল', 'Role / Designation')}
                      </label>
                      <select
                        value={staffDesignation}
                        onChange={(e) => setStaffDesignation(e.target.value)}
                        className="w-full min-h-[44px] px-3.5 py-2 text-sm border border-zinc-200 rounded-xl bg-white focus:outline-none focus:border-[#4F46E5]"
                      >
                        {STAFF_DESIGNATIONS.map((role) => (
                          <option key={role.value} value={role.value}>
                            {tr(`${role.value} (${role.en})`, role.en)}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-zinc-700 mb-1">
                        {tr('মাসিক বেতন (৳)', 'Monthly Salary (৳)')}
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={staffSalary}
                        onChange={(e) => setStaffSalary(e.target.value)}
                        placeholder={tr('যেমন: 12000', 'e.g. 12000')}
                        className="w-full min-h-[44px] px-3.5 py-2 text-sm font-mono border border-zinc-200 rounded-xl focus:outline-none focus:border-[#4F46E5]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 mb-1">
                        {tr('জাতীয় পরিচয়পত্র / NID (ঐচ্ছিক)', 'National ID / NID (Optional)')}
                      </label>
                      <input
                        type="text"
                        value={staffNid}
                        onChange={(e) => setStaffNid(e.target.value)}
                        placeholder={tr('NID নম্বর লিখুন', 'Enter NID number')}
                        className="w-full min-h-[44px] px-3.5 py-2 text-sm font-mono border border-zinc-200 rounded-xl focus:outline-none focus:border-[#4F46E5]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-zinc-700 mb-1">
                        {tr('ইমেইল (ড্যাশবোর্ড অ্যাক্সেস দিতে প্রয়োজন)', 'Email (Required for Dashboard Access)')}
                      </label>
                      <input
                        type="email"
                        value={staffEmail}
                        onChange={(e) => setStaffEmail(e.target.value)}
                        placeholder="staff@gmail.com"
                        className="w-full min-h-[44px] px-3.5 py-2 text-sm border border-zinc-200 rounded-xl focus:outline-none focus:border-[#4F46E5]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1">
                      {tr('ঠিকানা (ঐচ্ছিক)', 'Address (Optional)')}
                    </label>
                    <textarea
                      rows={2}
                      value={staffAddress}
                      onChange={(e) => setStaffAddress(e.target.value)}
                      placeholder={tr('বর্তমান ঠিকানা লিখুন...', 'Enter current address...')}
                      className="w-full px-3.5 py-2 text-sm border border-zinc-200 rounded-xl focus:outline-none focus:border-[#4F46E5]"
                    />
                  </div>

                  <label className="flex items-start gap-2.5 p-3 rounded-xl border border-indigo-100 bg-indigo-50/60 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={staffGrantAdminOnCreate}
                      onChange={(e) => setStaffGrantAdminOnCreate(e.target.checked)}
                      className="mt-0.5 w-4 h-4 rounded border-zinc-300 text-[#4F46E5] focus:ring-[#4F46E5]"
                    />
                    <span className="text-xs text-zinc-700 leading-snug">
                      <span className="font-semibold text-zinc-900 block">
                        {tr('সাথে সাথে ড্যাশবোর্ড অ্যাক্সেস দিন', 'Grant Dashboard Access Immediately')}
                      </span>
                      {tr(
                        'নির্বাচিত পদবি (Admin / Store Manager / Salesman) অনুযায়ী এই ইমেইলে অ্যাক্সেস চালু হবে।',
                        'Grants dashboard access matching the selected role (Admin, Store Manager, or Salesman).'
                      )}
                    </span>
                  </label>

                  <button
                    type="submit"
                    disabled={staffSubmitting}
                    className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold text-white bg-[#4F46E5] hover:bg-[#4338CA] disabled:opacity-60 rounded-xl cursor-pointer transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                    {staffSubmitting ? tr('সংরক্ষণ হচ্ছে...', 'Saving...') : tr('স্টাফ যুক্ত করুন', 'Add Staff Member')}
                  </button>
                </form>

                {/* Right Column: Staff Directory */}
                <div className="lg:col-span-8 bg-white border border-zinc-200 rounded-2xl overflow-hidden">
                  <div className="relative p-4 sm:p-5 border-b border-zinc-200 flex items-start sm:items-center justify-between gap-2">
                    <div className="min-w-0 pr-2">
                      <h2 className="font-display text-base sm:text-lg font-bold text-zinc-900">
                        {tr('স্টাফ তালিকা', 'Staff Directory')} ({filteredStaff.length} {tr('জন', 'members')})
                      </h2>
                      <p className="text-xs text-zinc-500">
                        {tr('দোকানের সকল কর্মচারীর তথ্য ও বর্তমান অবস্থা', 'Information and current status of all store employees')}
                      </p>
                    </div>
                    <div className="relative w-9 h-9 sm:h-[38px] shrink-0">
                      <ExpandableSearch
                        value={staffSearch}
                        onChange={setStaffSearch}
                        placeholder={tr('নাম, মোবাইল বা পদবি খুঁজুন...', 'Search name, mobile, or role...')}
                        expandedWidthClass="w-[calc(100vw-4rem)] max-w-[340px] sm:w-72"
                      />
                    </div>
                  </div>

                  {/* Mobile Card List */}
                  <div className="md:hidden divide-y divide-zinc-100">
                    {filteredStaff.length === 0 ? (
                      <div className="p-8 text-center text-sm text-zinc-500">
                        {tr('এখনও কোনো স্টাফ যোগ করা হয়নি। বাম/উপরের ফর্ম থেকে নতুন স্টাফ যোগ করুন।', 'No staff added yet. Use the form above to add a staff member.')}
                      </div>
                    ) : (
                      filteredStaff.map((staff) => {
                        const roleMeta = STAFF_DESIGNATIONS.find((r) => r.value === staff.designation);
                        const staffEmailClean = (staff.email || '').trim().toLowerCase();
                        const linkedUser = staffEmailClean
                          ? usersList.find((u) => u.email.trim().toLowerCase() === staffEmailClean)
                          : undefined;
                        const hasDashboardAccess = Boolean(
                          linkedUser &&
                            (linkedUser.role === 'ADMIN' ||
                              linkedUser.role === 'STORE_MANAGER' ||
                              linkedUser.role === 'SALESMAN')
                        );
                        const isSelfUser = Boolean(linkedUser && profile?.id === linkedUser.id);
                        return (
                          <div key={staff.id} className="p-4 space-y-3">
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <p className="font-semibold text-sm text-zinc-900 truncate">
                                  {staff.name}
                                </p>
                                <p className="text-xs text-[#4F46E5] font-medium mt-0.5">
                                  {roleMeta ? tr(roleMeta.value, roleMeta.en) : staff.designation}
                                </p>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                {hasDashboardAccess && linkedUser && (
                                  <span className="px-2 py-1 text-[11px] font-semibold rounded-lg bg-indigo-50 text-[#4F46E5] border border-indigo-200 inline-flex items-center gap-1">
                                    <Shield className="w-3 h-3" />
                                    {formatDashboardRoleLabel(linkedUser.role)}
                                  </span>
                                )}
                                <span
                                  className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg border ${
                                    staff.status === 'ACTIVE'
                                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                      : 'bg-zinc-100 text-zinc-600 border-zinc-200'
                                  }`}
                                >
                                  {staff.status === 'ACTIVE' ? tr('সক্রিয়', 'Active') : tr('নিষ্ক্রিয়', 'Inactive')}
                                </span>
                              </div>
                            </div>

                            <div className="grid grid-cols-2 gap-2 text-xs">
                              <div className="bg-zinc-50 rounded-xl p-2.5">
                                <span className="text-zinc-400 block text-[11px]">{tr('মোবাইল', 'Mobile')}</span>
                                <span className="font-mono font-semibold text-zinc-800">
                                  {staff.phone}
                                </span>
                              </div>
                              <div className="bg-zinc-50 rounded-xl p-2.5">
                                <span className="text-zinc-400 block text-[11px]">{tr('মাসিক বেতন', 'Monthly Salary')}</span>
                                <span className="font-mono font-bold text-zinc-900 tabular-nums">
                                  {formatBDT(staff.salary)}
                                </span>
                              </div>
                            </div>

                            {(staff.nidNumber || staff.email || staff.address) && (
                              <div className="text-xs text-zinc-500 space-y-0.5">
                                {staff.nidNumber && (
                                  <p className="font-mono">NID: {staff.nidNumber}</p>
                                )}
                                {staff.email && <p>{staff.email}</p>}
                                {staff.address && <p>{staff.address}</p>}
                              </div>
                            )}

                            <div className="flex flex-wrap items-center gap-2 pt-1">
                              {staffEmailClean && !hasDashboardAccess && (
                                <button
                                  type="button"
                                  disabled={adminGranting}
                                  onClick={() =>
                                    handleGrantAdminAccess(
                                      staffEmailClean,
                                      staff.name,
                                      roleMeta?.systemRole || 'SALESMAN'
                                    )
                                  }
                                  className="min-h-[44px] px-3 py-2 inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-white bg-[#4F46E5] hover:bg-[#4338CA] disabled:opacity-60 rounded-xl cursor-pointer transition-colors"
                                >
                                  <Shield className="w-3.5 h-3.5" />
                                  <span>{tr('অ্যাক্সেস দিন', 'Grant Access')}</span>
                                </button>
                              )}
                              {staffEmailClean && hasDashboardAccess && linkedUser && !isSelfUser && (
                                <button
                                  type="button"
                                  disabled={updatingAdminUserId === linkedUser.id}
                                  onClick={() => handleRevokeAdminAccess(linkedUser)}
                                  className="min-h-[44px] px-3 py-2 inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 disabled:opacity-60 rounded-xl cursor-pointer transition-colors"
                                >
                                  <Shield className="w-3.5 h-3.5" />
                                  <span>{tr('অ্যাক্সেস সরান', 'Remove Access')}</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedBusinessCardStaffId(staff.id);
                                  selectSection('business-card-studio');
                                }}
                                className="min-h-[44px] px-3 py-2 inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-[#4F46E5] bg-[#EEF0FF] hover:bg-[#E0E7FF] rounded-xl cursor-pointer transition-colors"
                              >
                                <CreditCard className="w-3.5 h-3.5" />
                                <span>{tr('কার্ড', 'Card')}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleToggleStaffStatus(staff)}
                                className={`flex-1 min-h-[44px] px-3 py-2 text-xs font-semibold rounded-xl border cursor-pointer transition-colors ${
                                  staff.status === 'ACTIVE'
                                    ? 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                                    : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                                }`}
                              >
                                {staff.status === 'ACTIVE'
                                  ? tr('নিষ্ক্রিয় করুন', 'Deactivate')
                                  : tr('সক্রিয় করুন', 'Activate')}
                              </button>

                              {canDelete &&
                                (confirmDeleteStaffId === staff.id ? (
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteStaff(staff.id)}
                                      className="min-h-[44px] px-3 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-xl cursor-pointer"
                                    >
                                      {tr('নিশ্চিত?', 'Confirm?')}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteStaffId(null)}
                                      className="min-h-[44px] px-3 py-2 text-xs font-medium text-zinc-600 bg-zinc-100 hover:bg-zinc-200 rounded-xl cursor-pointer"
                                    >
                                      {tr('বাতিল', 'Cancel')}
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteStaffId(staff.id)}
                                    aria-label="Delete staff"
                                    className="min-h-[44px] min-w-[44px] px-3 py-2 inline-flex items-center justify-center text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-xl cursor-pointer"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                ))}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  {/* Desktop Table */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="border-b border-zinc-200 bg-zinc-50 text-xs text-zinc-500">
                          <th className="py-3 px-4 font-medium">{tr('স্টাফের তথ্য', 'Staff Info')}</th>
                          <th className="py-3 px-4 font-medium">{tr('পদবি / রোল', 'Role')}</th>
                          <th className="py-3 px-4 font-medium">{tr('মোবাইল', 'Mobile')}</th>
                          <th className="py-3 px-4 font-medium text-right">{tr('বেতন (৳)', 'Salary (৳)')}</th>
                          <th className="py-3 px-4 font-medium text-center">{tr('অবস্থা', 'Status')}</th>
                          <th className="py-3 px-4 font-medium text-right">{tr('অ্যাকশন', 'Actions')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-100">
                        {filteredStaff.length === 0 ? (
                          <tr>
                            <td
                              colSpan={6}
                              className="py-10 px-4 text-center text-sm text-zinc-500"
                            >
                              {tr('এখনও কোনো স্টাফ যোগ করা হয়নি। বামের ফর্ম থেকে নতুন স্টাফ যোগ করুন।', 'No staff added yet. Use the form on the left to add staff.')}
                            </td>
                          </tr>
                        ) : (
                          filteredStaff.map((staff) => {
                            const roleMeta = STAFF_DESIGNATIONS.find((r) => r.value === staff.designation);
                            const staffEmailClean = (staff.email || '').trim().toLowerCase();
                            const linkedUser = staffEmailClean
                              ? usersList.find((u) => u.email.trim().toLowerCase() === staffEmailClean)
                              : undefined;
                            const hasDashboardAccess = Boolean(
                              linkedUser &&
                                (linkedUser.role === 'ADMIN' ||
                                  linkedUser.role === 'STORE_MANAGER' ||
                                  linkedUser.role === 'SALESMAN')
                            );
                            const isSelfUser = Boolean(linkedUser && profile?.id === linkedUser.id);
                            return (
                              <tr key={staff.id} className="hover:bg-zinc-50/70">
                                <td className="py-3.5 px-4">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <p className="font-semibold text-zinc-900">{staff.name}</p>
                                    {hasDashboardAccess && linkedUser && (
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold bg-indigo-50 text-[#4F46E5] border border-indigo-200 rounded-md">
                                        <Shield className="w-3 h-3" />
                                        {formatDashboardRoleLabel(linkedUser.role)}
                                      </span>
                                    )}
                                  </div>
                                  {(staff.nidNumber || staff.address) && (
                                    <p className="text-xs text-zinc-500 mt-0.5">
                                      {staff.nidNumber ? `NID: ${staff.nidNumber}` : ''}
                                      {staff.nidNumber && staff.address ? ' · ' : ''}
                                      {staff.address}
                                    </p>
                                  )}
                                </td>
                                <td className="py-3.5 px-4">
                                  <span className="inline-block px-2.5 py-1 text-xs font-medium bg-[#EEF0FF] text-[#4F46E5] rounded-lg">
                                    {roleMeta ? tr(roleMeta.value, roleMeta.en) : staff.designation}
                                  </span>
                                </td>
                                <td className="py-3.5 px-4 font-mono text-xs text-zinc-700">
                                  {staff.phone}
                                  {staff.email && (
                                    <span className="block text-[11px] font-sans text-zinc-400 mt-0.5">
                                      {staff.email}
                                    </span>
                                  )}
                                </td>
                                <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-zinc-900">
                                  {formatBDT(staff.salary)}
                                </td>
                                <td className="py-3.5 px-4 text-center">
                                  <span
                                    className={`inline-block px-2.5 py-1 text-xs font-semibold rounded-lg border ${
                                      staff.status === 'ACTIVE'
                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                        : 'bg-zinc-100 text-zinc-600 border-zinc-200'
                                    }`}
                                  >
                                    {staff.status === 'ACTIVE' ? tr('সক্রিয়', 'Active') : tr('নিষ্ক্রিয়', 'Inactive')}
                                  </span>
                                </td>
                                <td className="py-3.5 px-4 text-right">
                                  <div className="inline-flex items-center justify-end gap-1.5">
                                    {staffEmailClean && !hasDashboardAccess && (
                                      <button
                                        type="button"
                                        disabled={adminGranting}
                                        onClick={() =>
                                          handleGrantAdminAccess(
                                            staffEmailClean,
                                            staff.name,
                                            roleMeta?.systemRole || 'SALESMAN'
                                          )
                                        }
                                        title={tr('ড্যাশবোর্ড অ্যাক্সেস দিন', 'Grant Dashboard access')}
                                        className="min-h-[36px] inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-[#4F46E5] hover:bg-[#4338CA] text-white disabled:opacity-60 rounded-lg cursor-pointer transition-colors"
                                      >
                                        <Shield className="w-3.5 h-3.5" />
                                        <span>{tr('অ্যাক্সেস দিন', 'Grant Access')}</span>
                                      </button>
                                    )}
                                    {staffEmailClean && hasDashboardAccess && linkedUser && !isSelfUser && (
                                      <button
                                        type="button"
                                        disabled={updatingAdminUserId === linkedUser.id}
                                        onClick={() => handleRevokeAdminAccess(linkedUser)}
                                        title={tr('ড্যাশবোর্ড অ্যাক্সেস সরান', 'Remove Dashboard access')}
                                        className="min-h-[36px] inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 disabled:opacity-60 rounded-lg cursor-pointer transition-colors"
                                      >
                                        <Shield className="w-3.5 h-3.5" />
                                        <span>{tr('অ্যাক্সেস সরান', 'Remove Access')}</span>
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setSelectedBusinessCardStaffId(staff.id);
                                        selectSection('business-card-studio');
                                      }}
                                      title={tr('বিজনেস কার্ড দেখুন', 'Open Business Card')}
                                      className="min-h-[36px] inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-[#EEF0FF] hover:bg-[#E0E7FF] text-[#4F46E5] rounded-lg cursor-pointer transition-colors"
                                    >
                                      <CreditCard className="w-3.5 h-3.5" />
                                      <span>{tr('কার্ড', 'Card')}</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleToggleStaffStatus(staff)}
                                      className="min-h-[36px] px-2.5 py-1 text-xs font-medium bg-zinc-100 hover:bg-zinc-200 text-zinc-700 rounded-lg cursor-pointer transition-colors"
                                    >
                                      {staff.status === 'ACTIVE'
                                        ? tr('নিষ্ক্রিয়', 'Deactivate')
                                        : tr('সক্রিয়', 'Activate')}
                                    </button>
                                    {canDelete &&
                                      (confirmDeleteStaffId === staff.id ? (
                                        <>
                                          <button
                                            type="button"
                                            onClick={() => handleDeleteStaff(staff.id)}
                                            className="min-h-[36px] px-2.5 py-1 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg cursor-pointer"
                                          >
                                            {tr('নিশ্চিত?', 'Confirm?')}
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => setConfirmDeleteStaffId(null)}
                                            className="min-h-[36px] px-2 py-1 text-xs text-zinc-500 hover:text-zinc-800 cursor-pointer"
                                          >
                                            {tr('বাতিল', 'Cancel')}
                                          </button>
                                        </>
                                      ) : (
                                        <button
                                          type="button"
                                          onClick={() => setConfirmDeleteStaffId(staff.id)}
                                          title={tr('স্টাফ মুছুন', 'Delete staff')}
                                          className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                                        >
                                          <Trash2 className="w-4 h-4" />
                                        </button>
                                      ))}
                                  </div>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              {/* 3-Role Access Management Panel */}
              <div className="bg-white border border-zinc-200 rounded-2xl p-5 sm:p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-zinc-100 pb-4">
                  <div>
                    <h2 className="font-display text-base sm:text-lg font-bold text-zinc-900 flex items-center gap-2">
                      <Shield className="w-4 h-4 text-[#4F46E5]" />
                      {tr('অ্যাক্সেস ও রোল ম্যানেজমেন্ট (Admin / Store Manager / Salesman)', 'Role & Dashboard Access Management')}
                    </h2>
                    <p className="text-xs text-zinc-500 mt-0.5">
                      {tr(
                        'যেকোনো Gmail বা ইমেইল দিয়ে Admin, Store Manager অথবা Salesman হিসেবে অ্যাক্সেস দিন, রোল পরিবর্তন করুন বা সরিয়ে নিন।',
                        'Grant, switch, or revoke Admin, Store Manager, or Salesman dashboard access by email.'
                      )}
                    </p>
                  </div>
                  <span className="self-start sm:self-auto px-3 py-1 text-xs font-semibold bg-indigo-50 text-[#4F46E5] border border-indigo-200 rounded-xl tabular-nums">
                    {tr('মোট অ্যাক্সেসপ্রাপ্ত:', 'Total Access Users:')} {dashboardAccessUsers.length}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                  <div className="p-3.5 rounded-xl bg-indigo-50/70 border border-indigo-100 space-y-1">
                    <p className="font-bold text-[#4F46E5]">1. {tr('অ্যাডমিন (Admin)', 'Admin')}</p>
                    <p className="text-zinc-600 leading-relaxed">
                      {tr(
                        'সম্পূর্ণ এক্সেস — সব পেজ, ক্রয়মূল্য, স্টাফ, সেটিংস, কাস্টমাইজ স্টুডিও এবং ডিলিট সুবিধা।',
                        'Full control across every module, cost prices, staff, settings, studio, and delete actions.'
                      )}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-100 space-y-1">
                    <p className="font-bold text-emerald-700">2. {tr('স্টোর ম্যানেজার (Store Manager)', 'Store Manager')}</p>
                    <p className="text-zinc-600 leading-relaxed">
                      {tr(
                        'পণ্য যোগ, ক্রয়, সেল, হিসাব ও রিপোর্ট সব করতে পারবে — তবে ডিলিট, স্টাফ, সেটিংস ও কাস্টমাইজ স্টুডিও পাবে না।',
                        'Full store operations & product entry without delete actions, Staff, Settings, or Customize Studio.'
                      )}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-100 space-y-1">
                    <p className="font-bold text-amber-800">3. {tr('সেলসম্যান (Salesman)', 'Salesman')}</p>
                    <p className="text-zinc-600 leading-relaxed">
                      {tr(
                        'সিঙ্গেল ও হোলসেল সেল, সেল কোটেশন, ইনভয়েস ও ইনভেন্টরি দেখতে পারবে (ক্রয়মূল্য দেখতে পাবে না)।',
                        'Single & wholesale POS, quotations, sale entries, invoices, and stock view (cost prices hidden).'
                      )}
                    </p>
                  </div>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleGrantAdminAccess(adminInviteEmail, adminInviteName, adminInviteRole);
                  }}
                  className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
                >
                  <div className="md:col-span-4">
                    <label className="block text-xs font-medium text-zinc-700 mb-1">
                      {tr('Gmail / ইমেইল ঠিকানা', 'Email Address')} <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="email"
                      required
                      value={adminInviteEmail}
                      onChange={(e) => setAdminInviteEmail(e.target.value)}
                      placeholder="partner@gmail.com"
                      className="w-full min-h-[44px] px-3.5 py-2 text-sm border border-zinc-200 rounded-xl focus:outline-none focus:border-[#4F46E5]"
                    />
                  </div>
                  <div className="md:col-span-3">
                    <label className="block text-xs font-medium text-zinc-700 mb-1">
                      {tr('নাম (ঐচ্ছিক)', 'Name (Optional)')}
                    </label>
                    <input
                      type="text"
                      value={adminInviteName}
                      onChange={(e) => setAdminInviteName(e.target.value)}
                      placeholder={tr('যেমন: ম্যানেজার রাকিব', 'e.g. Manager Rakib')}
                      className="w-full min-h-[44px] px-3.5 py-2 text-sm border border-zinc-200 rounded-xl focus:outline-none focus:border-[#4F46E5]"
                    />
                  </div>
                  <div className="md:col-span-3">
                    <label className="block text-xs font-medium text-zinc-700 mb-1">
                      {tr('রোল নির্বাচন করুন', 'Select Role')}
                    </label>
                    <select
                      value={adminInviteRole}
                      onChange={(e) => setAdminInviteRole(e.target.value as AssignableDashboardRole)}
                      className="w-full min-h-[44px] px-3.5 py-2 text-sm border border-zinc-200 rounded-xl bg-white focus:outline-none focus:border-[#4F46E5]"
                    >
                      <option value="ADMIN">{tr('অ্যাডমিন (Admin)', 'Admin')}</option>
                      <option value="STORE_MANAGER">{tr('স্টোর ম্যানেজার (Store Manager)', 'Store Manager')}</option>
                      <option value="SALESMAN">{tr('সেলসম্যান (Salesman)', 'Salesman')}</option>
                    </select>
                  </div>
                  <div className="md:col-span-2">
                    <button
                      type="submit"
                      disabled={adminGranting}
                      className="w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-[#4F46E5] hover:bg-[#4338CA] disabled:opacity-60 rounded-xl cursor-pointer transition-colors"
                    >
                      <Shield className="w-4 h-4" />
                      {adminGranting ? tr('যোগ হচ্ছে...', 'Granting...') : tr('অ্যাক্সেস দিন', 'Grant Access')}
                    </button>
                  </div>
                </form>

                <div className="divide-y divide-zinc-100 border border-zinc-200 rounded-xl overflow-hidden">
                  {dashboardAccessUsers.map((adminUser) => {
                    const isSelf = profile?.id === adminUser.id;
                    const isPending = adminUser.uid.startsWith('pending-admin:');
                    return (
                      <div
                        key={adminUser.id}
                        className="p-3.5 sm:px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white hover:bg-zinc-50/70"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-semibold text-zinc-900 truncate">
                              {adminUser.name || adminUser.email}
                            </p>
                            {isSelf && (
                              <span className="px-2 py-0.5 text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-md">
                                {tr('আপনি (Current)', 'You')}
                              </span>
                            )}
                            {isPending ? (
                              <span className="px-2 py-0.5 text-[11px] font-medium bg-amber-50 text-amber-800 border border-amber-200 rounded-md">
                                {tr('প্রথম লগইনের অপেক্ষায়', 'Pending first sign-in')}
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 text-[11px] font-medium bg-indigo-50 text-[#4F46E5] border border-indigo-200 rounded-md">
                                {formatDashboardRoleLabel(adminUser.role)}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-zinc-500 font-mono mt-0.5 truncate">
                            {adminUser.email}
                          </p>
                        </div>

                        {!isSelf && (
                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <select
                              value={adminUser.role}
                              disabled={updatingAdminUserId === adminUser.id}
                              onChange={(e) =>
                                void handleChangeDashboardUserRole(
                                  adminUser,
                                  e.target.value as AssignableDashboardRole
                                )
                              }
                              aria-label={tr('রোল পরিবর্তন', 'Change Role')}
                              className="min-h-[36px] px-2.5 py-1 text-xs font-medium border border-zinc-200 rounded-lg bg-white focus:outline-none focus:border-[#4F46E5]"
                            >
                              <option value="ADMIN">{tr('অ্যাডমিন', 'Admin')}</option>
                              <option value="STORE_MANAGER">{tr('স্টোর ম্যানেজার', 'Store Manager')}</option>
                              <option value="SALESMAN">{tr('সেলসম্যান', 'Salesman')}</option>
                            </select>
                            {confirmRevokeAdminId === adminUser.id ? (
                              <>
                                <button
                                  type="button"
                                  disabled={updatingAdminUserId === adminUser.id}
                                  onClick={() => handleRevokeAdminAccess(adminUser)}
                                  className="min-h-[36px] px-3 py-1.5 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-60 rounded-lg cursor-pointer"
                                >
                                  {tr('নিশ্চিত সরাবেন?', 'Confirm Remove')}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmRevokeAdminId(null)}
                                  className="min-h-[36px] px-2.5 py-1.5 text-xs font-medium text-zinc-600 bg-zinc-100 hover:bg-zinc-200 rounded-lg cursor-pointer"
                                >
                                  {tr('বাতিল', 'Cancel')}
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmRevokeAdminId(adminUser.id)}
                                className="min-h-[36px] px-3 py-1.5 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg cursor-pointer transition-colors"
                              >
                                {tr('অ্যাক্সেস সরান', 'Revoke Access')}
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* ================= 12. ADMIN PROFILE ================= */}
          {section === 'profile' && (
            <div className="w-full space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                {/* Left Column: Hero Identity Card, Store Bio & Language, Brand Showcase */}
                <div className="lg:col-span-4 space-y-5">
                  {/* Profile Identity Card */}
                  <div className="bg-white border border-zinc-200 rounded-2xl overflow-hidden">
                    {/* Indigo Curved Wave Header */}
                    <div className="relative h-28 bg-gradient-to-br from-[#4F46E5] via-[#6366F1] to-[#7C3AED]">
                      <svg
                        viewBox="0 0 400 44"
                        preserveAspectRatio="none"
                        className="absolute bottom-0 left-0 w-full h-7 text-white fill-current pointer-events-none"
                      >
                        <path d="M0,26 C110,-6 290,54 400,14 L400,44 L0,44 Z" />
                      </svg>
                    </div>

                    {/* Centered Avatar & Name */}
                    <div className="px-5 pb-5 text-center">
                      <div className="relative w-24 h-24 -mt-12 mx-auto rounded-full border-4 border-white bg-[#EEF0FF] shadow-md overflow-hidden flex items-center justify-center">
                        {firebaseUser?.photoURL ? (
                          <img
                            src={firebaseUser.photoURL}
                            alt={profile?.name || 'Admin'}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span className="font-display text-2xl font-bold text-[#4F46E5]">
                            {(profile?.name || 'LM')
                              .split(' ')
                              .map((s) => s[0])
                              .join('')
                              .slice(0, 2)
                              .toUpperCase()}
                          </span>
                        )}
                      </div>

                      <div className="mt-3 space-y-1">
                        <h1 className="font-display text-lg sm:text-xl font-bold text-zinc-900 inline-flex items-center justify-center gap-1.5">
                          <span>{profile?.name || `${shopSettings.shopName || 'LM SHOES'} Admin`}</span>
                          <BadgeCheck className="w-4 h-4 text-[#4F46E5] shrink-0" />
                        </h1>
                        <p className="text-xs text-zinc-500 flex items-center justify-center gap-1.5 truncate">
                          <Mail className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                          <span className="truncate">{profile?.email || firebaseUser?.email}</span>
                        </p>
                        <div className="pt-1 flex items-center justify-center gap-1.5 text-xs font-semibold text-[#4F46E5]">
                          <Shield className="w-3.5 h-3.5" />
                          <span>{profile?.role || 'ADMIN'}</span>
                        </div>
                      </div>

                      {/* Real 4-tile Metrics Grid */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-2.5 mt-5">
                        <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200/80 text-center space-y-0.5">
                          <ShoppingBag className="w-4 h-4 text-[#4F46E5] mx-auto mb-1" />
                          <p className="font-mono text-sm sm:text-base font-bold text-zinc-900 tabular-nums">
                            {orders.length}
                          </p>
                          <p className="text-[11px] text-zinc-500">{tr('মোট অর্ডার', 'Total Orders')}</p>
                        </div>
                        <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200/80 text-center space-y-0.5">
                          <Boxes className="w-4 h-4 text-violet-600 mx-auto mb-1" />
                          <p className="font-mono text-sm sm:text-base font-bold text-zinc-900 tabular-nums">
                            {overview?.totalModels ?? products.length}
                          </p>
                          <p className="text-[11px] text-zinc-500">{tr('মোট মডেল', 'Total Models')}</p>
                        </div>
                        <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200/80 text-center space-y-0.5">
                          <PackagePlus className="w-4 h-4 text-amber-600 mx-auto mb-1" />
                          <p className="font-mono text-sm sm:text-base font-bold text-zinc-900 tabular-nums">
                            {overview?.totalStockPairs ??
                              inventory.reduce((sum, r) => sum + r.stockQty, 0)}
                          </p>
                          <p className="text-[11px] text-zinc-500">{tr('মোট স্টক', 'Total Stock')}</p>
                        </div>
                        <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200/80 text-center space-y-0.5">
                          <Wallet className="w-4 h-4 text-emerald-600 mx-auto mb-1" />
                          <p className="font-mono text-sm font-bold text-emerald-700 tabular-nums truncate">
                            {formatBDT(ledgerData.currentBalance)}
                          </p>
                          <p className="text-[11px] text-zinc-500">{tr('চলতি ব্যালেন্স', 'Balance')}</p>
                        </div>
                      </div>
                      {/* Social Media Icons directly inside Profile Identity Card */}
                      <div className="mt-5 pt-4 border-t border-zinc-100 flex items-center justify-center gap-3">
                        <a
                          href="https://www.facebook.com"
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Facebook"
                          aria-label="Facebook"
                          className="w-9 h-9 rounded-full bg-[#1877F2]/10 hover:bg-[#1877F2]/20 text-[#1877F2] flex items-center justify-center transition-colors"
                        >
                          <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
                            <path d="M13.5 22v-8.25h2.77l.41-3.21H13.5V8.49c0-.93.26-1.56 1.59-1.56h1.7V4.06c-.29-.04-1.3-.13-2.48-.13-2.45 0-4.13 1.5-4.13 4.25v2.36H7.4v3.21h2.78V22h3.32z" />
                          </svg>
                        </a>
                        <a
                          href="https://www.instagram.com"
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Instagram"
                          aria-label="Instagram"
                          className="w-9 h-9 rounded-full bg-[#E4405F]/10 hover:bg-[#E4405F]/20 text-[#E4405F] flex items-center justify-center transition-colors"
                        >
                          <svg viewBox="0 0 24 24" className="w-4 h-4 fill-none stroke-current" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
                            <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                            <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
                          </svg>
                        </a>
                        <a
                          href={(() => {
                            const digits = (shopSettings.phone || profPhone || '').replace(/\D/g, '');
                            if (!digits) return 'https://wa.me';
                            const intl = digits.startsWith('01') ? `88${digits}` : digits;
                            return `https://wa.me/${intl}`;
                          })()}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="WhatsApp"
                          aria-label="WhatsApp"
                          className="w-9 h-9 rounded-full bg-[#25D366]/12 hover:bg-[#25D366]/20 text-[#16A34A] flex items-center justify-center transition-colors"
                        >
                          <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
                            <path d="M12.03 2a9.94 9.94 0 0 0-8.48 15.13L2.5 22l5-1.31A9.95 9.95 0 1 0 12.03 2zm5.79 14.07c-.24.68-1.4 1.3-1.94 1.38-.51.08-1.15.11-1.85-.11-.43-.14-.98-.32-1.69-.63-2.97-1.28-4.91-4.27-5.06-4.47-.15-.2-1.21-1.61-1.21-3.07 0-1.46.77-2.18 1.04-2.48.27-.3.59-.38.79-.38h.57c.18 0 .43-.07.67.51.24.59.84 2.04.91 2.19.07.15.12.32.02.52-.1.2-.15.32-.3.5-.15.17-.31.39-.44.52-.15.15-.3.31-.13.61.17.3.77 1.27 1.66 2.06 1.14 1.02 2.1 1.34 2.4 1.49.3.15.47.12.64-.08.17-.2.74-.86.94-1.16.2-.3.4-.25.67-.15.27.1 1.72.81 2.01.96.3.15.49.22.56.34.08.12.08.7-.16 1.38z" />
                          </svg>
                        </a>
                        <a
                          href="https://www.youtube.com"
                          target="_blank"
                          rel="noopener noreferrer"
                          title="YouTube"
                          aria-label="YouTube"
                          className="w-9 h-9 rounded-full bg-[#FF0000]/10 hover:bg-[#FF0000]/20 text-[#FF0000] flex items-center justify-center transition-colors"
                        >
                          <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
                            <path d="M23.5 6.2a3.01 3.01 0 0 0-2.12-2.13C19.5 3.56 12 3.56 12 3.56s-7.5 0-9.38.51A3.01 3.01 0 0 0 .5 6.2 31.3 31.3 0 0 0 0 12a31.3 31.3 0 0 0 .5 5.8 3.01 3.01 0 0 0 2.12 2.13c1.88.51 9.38.51 9.38.51s7.5 0 9.38-.51a3.01 3.01 0 0 0 2.12-2.13A31.3 31.3 0 0 0 24 12a31.3 31.3 0 0 0-.5-5.8zM9.6 15.6V8.4L15.84 12 9.6 15.6z" />
                          </svg>
                        </a>
                      </div>
                    </div>
                  </div>

                  {/* About Store & Website Language Card */}
                  <div className="bg-white border border-zinc-200 rounded-2xl p-5 space-y-4">
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <Store className="w-4 h-4 text-[#4F46E5]" />
                        <h2 className="font-display text-sm font-bold text-zinc-900">
                          {tr('আমাদের সম্পর্কে', 'About Store')}
                        </h2>
                      </div>
                      <p className="text-xs text-zinc-600 leading-relaxed">
                        {shopSettings.tagline ||
                          tr(
                            'LM SHOES একটি নির্ভরযোগ্য ফুটওয়্যার ব্র্যান্ড — খুচরা ও পাইকারি পর্যায়ে আধুনিক, আরামদায়ক ও মানসম্মত জুতা সরবরাহ করছে।',
                            'LM SHOES provides stylish, durable and comfortable footwear for both retail shoppers and wholesale partners.'
                          )}
                      </p>
                    </div>

                    <div className="border-t border-zinc-100 pt-4 space-y-2.5">
                      <div className="flex items-center gap-2">
                        <Languages className="w-4 h-4 text-[#4F46E5]" />
                        <h3 className="font-display text-sm font-bold text-zinc-900">
                          {tr('ওয়েবসাইটের ভাষা', 'Website Language')}
                        </h3>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setLang('bn')}
                          className={`min-h-[40px] px-3 py-2 text-xs font-semibold rounded-xl border flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                            lang === 'bn'
                              ? 'bg-[#4F46E5] text-white border-[#4F46E5]'
                              : 'bg-zinc-50 text-zinc-700 border-zinc-200 hover:bg-zinc-100'
                          }`}
                        >
                          {lang === 'bn' && <CheckCircle2 className="w-3.5 h-3.5" />}
                          বাংলা
                        </button>
                        <button
                          type="button"
                          onClick={() => setLang('en')}
                          className={`min-h-[40px] px-3 py-2 text-xs font-semibold rounded-xl border flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                            lang === 'en'
                              ? 'bg-[#4F46E5] text-white border-[#4F46E5]'
                              : 'bg-zinc-50 text-zinc-700 border-zinc-200 hover:bg-zinc-100'
                          }`}
                        >
                          {lang === 'en' && <CheckCircle2 className="w-3.5 h-3.5" />}
                          English
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Brand Showcase Card (Walk with Style) */}
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={onExitAdmin}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onExitAdmin();
                      }
                    }}
                    className="bg-gradient-to-r from-[#4F46E5] via-[#5B4DF0] to-[#7C3AED] text-white rounded-2xl p-5 flex items-center justify-between gap-3 overflow-hidden cursor-pointer hover:brightness-105 transition-all"
                  >
                    <div className="min-w-0 space-y-1">
                      <p className="font-display text-lg font-bold tracking-tight truncate">
                        {shopSettings.shopName || 'LM SHOES'}
                      </p>
                      <p className="text-xs text-indigo-100">Walk with Style</p>
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-white/90 pt-1">
                        <span>{tr('স্টোরফ্রন্ট দেখুন', 'Visit Storefront')}</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                    <div className="w-24 h-18 rounded-xl overflow-hidden bg-white/15 border border-white/20 shrink-0 shadow-md -rotate-3">
                      <img
                        src="/src/assets/images/shoe_runner_white_1795959576238.jpg"
                        alt={shopSettings.shopName || 'LM SHOES'}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  </div>
                </div>

                {/* Right Column: Personal Info, Address Info, Activity + Quick Actions, Password Security */}
                <div className="lg:col-span-8 space-y-5">
                  {/* Personal Information Card */}
                  <div className="bg-white border border-zinc-200 rounded-2xl p-5 sm:p-6 space-y-5">
                    <div className="flex items-center justify-between gap-3 border-b border-zinc-100 pb-3.5">
                      <div className="flex items-center gap-2">
                        <User className="w-4 h-4 text-[#4F46E5]" />
                        <h2 className="font-display text-base font-bold text-zinc-900">
                          {tr('ব্যক্তিগত তথ্য', 'Personal Information')}
                        </h2>
                      </div>
                      <button
                        type="button"
                        onClick={() => setEditingPersonalInfo((prev) => !prev)}
                        className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#4F46E5] bg-[#EEF0FF] hover:bg-[#dfe2ff] rounded-xl cursor-pointer transition-colors"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>
                          {editingPersonalInfo ? tr('বাতিল', 'Cancel') : tr('এডিট', 'Edit')}
                        </span>
                      </button>
                    </div>

                    {editingPersonalInfo ? (
                      <form onSubmit={handleSaveProfile} className="space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div>
                            <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                              {tr('অ্যাডমিনের নাম', 'Full Name')}
                            </label>
                            <input
                              type="text"
                              required
                              value={profName}
                              onChange={(e) => setProfName(e.target.value)}
                              className="w-full min-h-[44px] px-3.5 py-2 text-sm border border-zinc-200 rounded-xl focus:outline-none focus:border-[#4F46E5]"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                              {tr('মোবাইল নম্বর', 'Phone Number')}
                            </label>
                            <input
                              type="tel"
                              value={profPhone}
                              onChange={(e) => setProfPhone(e.target.value)}
                              placeholder="017XXXXXXXX"
                              className="w-full min-h-[44px] px-3.5 py-2 text-sm font-mono border border-zinc-200 rounded-xl focus:outline-none focus:border-[#4F46E5]"
                            />
                          </div>
                        </div>
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingPersonalInfo(false)}
                            className="min-h-[40px] px-4 py-2 text-xs font-medium text-zinc-600 bg-zinc-100 hover:bg-zinc-200 rounded-xl cursor-pointer"
                          >
                            {tr('বাতিল', 'Cancel')}
                          </button>
                          <button
                            type="submit"
                            disabled={savingProfile}
                            className="min-h-[40px] inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold text-white bg-[#4F46E5] hover:bg-[#4338CA] rounded-xl cursor-pointer disabled:opacity-50"
                          >
                            <Check className="w-3.5 h-3.5" />
                            {savingProfile ? tr('সংরক্ষণ হচ্ছে...', 'Saving...') : tr('সেভ করুন', 'Save Changes')}
                          </button>
                        </div>
                      </form>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-4 gap-x-8">
                        <div className="flex items-center gap-3">
                          <span className="w-9 h-9 rounded-full bg-[#EEF0FF] text-[#4F46E5] flex items-center justify-center shrink-0">
                            <User className="w-4 h-4" />
                          </span>
                          <div className="min-w-0">
                            <p className="text-[11px] text-zinc-500">{tr('পুরো নাম', 'Full Name')}</p>
                            <p className="text-sm font-semibold text-zinc-900 truncate">
                              {profile?.name || profName || '—'}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="w-9 h-9 rounded-full bg-[#EEF0FF] text-[#4F46E5] flex items-center justify-center shrink-0">
                            <Phone className="w-4 h-4" />
                          </span>
                          <div className="min-w-0">
                            <p className="text-[11px] text-zinc-500">{tr('মোবাইল নম্বর', 'Phone Number')}</p>
                            <p className="text-sm font-mono font-semibold text-zinc-900 truncate">
                              {profile?.phone || profPhone || '—'}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="w-9 h-9 rounded-full bg-[#EEF0FF] text-[#4F46E5] flex items-center justify-center shrink-0">
                            <Mail className="w-4 h-4" />
                          </span>
                          <div className="min-w-0">
                            <p className="text-[11px] text-zinc-500">{tr('ইমেইল ঠিকানা', 'Email Address')}</p>
                            <p className="text-sm font-medium text-zinc-900 truncate">
                              {profile?.email || firebaseUser?.email || '—'}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="w-9 h-9 rounded-full bg-[#EEF0FF] text-[#4F46E5] flex items-center justify-center shrink-0">
                            <Shield className="w-4 h-4" />
                          </span>
                          <div className="min-w-0">
                            <p className="text-[11px] text-zinc-500">{tr('অ্যাকাউন্ট রোল', 'Role')}</p>
                            <p className="text-sm font-semibold text-[#4F46E5]">
                              {profile?.role || 'ADMIN'}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="w-9 h-9 rounded-full bg-[#EEF0FF] text-[#4F46E5] flex items-center justify-center shrink-0">
                            <Calendar className="w-4 h-4" />
                          </span>
                          <div className="min-w-0">
                            <p className="text-[11px] text-zinc-500">{tr('যোগদানের তারিখ', 'Join Date')}</p>
                            <p className="text-sm font-mono font-medium text-zinc-900">
                              {formatDatePart(profile?.createdAt)}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="w-9 h-9 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                            <CheckCircle2 className="w-4 h-4" />
                          </span>
                          <div className="min-w-0">
                            <p className="text-[11px] text-zinc-500">{tr('অবস্থা', 'Status')}</p>
                            <p className="text-sm font-semibold text-emerald-700">
                              {tr('সক্রিয়', 'Active')}
                            </p>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Bottom Split: Recent Activity + Quick Actions */}
                  <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
                    {/* Recent Activity */}
                    <div className="bg-white border border-zinc-200 rounded-2xl p-5 space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Clock className="w-4 h-4 text-[#4F46E5]" />
                          <h2 className="font-display text-base font-bold text-zinc-900">
                            {tr('সাম্প্রতিক কার্যক্রম', 'Recent Activity')}
                          </h2>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            selectSection(isSalesman ? 'sale-entries' : 'orders-manage')
                          }
                          className="text-xs font-semibold text-[#4F46E5] hover:underline inline-flex items-center gap-1 cursor-pointer"
                        >
                          <span>{tr('সব দেখুন', 'View All')}</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {recentProfileActivities.length === 0 ? (
                        <div className="py-6 text-center text-xs text-zinc-500">
                          {tr('কোনো সাম্প্রতিক কার্যক্রম পাওয়া যায়নি।', 'No recent activity yet.')}
                        </div>
                      ) : (
                        <div className="divide-y divide-zinc-100">
                          {recentProfileActivities.map((act) => (
                            <button
                              key={act.id}
                              type="button"
                              onClick={() => selectSection(act.targetSection)}
                              className="w-full py-2.5 first:pt-0 last:pb-0 text-left flex items-start gap-3 hover:bg-zinc-50 rounded-xl px-1.5 transition-colors cursor-pointer"
                            >
                              <span className="w-8 h-8 rounded-full bg-[#EEF0FF] text-[#4F46E5] flex items-center justify-center shrink-0 mt-0.5">
                                {act.kind === 'order' ? (
                                  <ShoppingBag className="w-3.5 h-3.5" />
                                ) : (
                                  <Wallet className="w-3.5 h-3.5" />
                                )}
                              </span>
                              <div className="min-w-0 flex-1">
                                <p className="text-xs font-semibold text-zinc-900 truncate">
                                  {act.title}
                                </p>
                                <p className="text-[11px] font-mono text-zinc-500 mt-0.5">
                                  {act.meta} · {formatDatePart(act.createdAt)} {formatTimePart(act.createdAt)}
                                </p>
                              </div>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Quick Actions 2x2 Grid */}
                    <div className="bg-white border border-zinc-200 rounded-2xl p-5 space-y-4">
                      <div className="flex items-center gap-2">
                        <Zap className="w-4 h-4 text-[#4F46E5]" />
                        <h2 className="font-display text-base font-bold text-zinc-900">
                          {tr('দ্রুত অ্যাকশন', 'Quick Actions')}
                        </h2>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <button
                          type="button"
                          onClick={() => setEditingPersonalInfo(true)}
                          className="min-h-[78px] p-3.5 rounded-xl bg-[#EEF0FF] hover:bg-[#dfe2ff] text-[#4F46E5] flex flex-col items-center justify-center gap-1.5 cursor-pointer transition-colors"
                        >
                          <Pencil className="w-4 h-4" />
                          <span className="text-xs font-semibold text-zinc-900">
                            {tr('প্রোফাইল এডিট', 'Edit Profile')}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            selectSection(isSalesman ? 'sale-entries' : 'orders-manage')
                          }
                          className="min-h-[78px] p-3.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-600 flex flex-col items-center justify-center gap-1.5 cursor-pointer transition-colors"
                        >
                          <ShoppingBag className="w-4 h-4" />
                          <span className="text-xs font-semibold text-zinc-900">
                            {isSalesman
                              ? tr('বিক্রয় এন্ট্রি দেখুন', 'Sale Entries')
                              : tr('অর্ডার দেখুন', 'View Orders')}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => selectSection('inventory')}
                          className="min-h-[78px] p-3.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-600 flex flex-col items-center justify-center gap-1.5 cursor-pointer transition-colors"
                        >
                          <Boxes className="w-4 h-4" />
                          <span className="text-xs font-semibold text-zinc-900">
                            {tr('ইনভেন্টরি দেখুন', 'View Inventory')}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            selectSection(canManageAllOps ? 'ledger' : 'invoices')
                          }
                          className="min-h-[78px] p-3.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-600 flex flex-col items-center justify-center gap-1.5 cursor-pointer transition-colors"
                        >
                          <BarChart3 className="w-4 h-4" />
                          <span className="text-xs font-semibold text-zinc-900">
                            {canManageAllOps
                              ? tr('হিসাব ও রিপোর্ট', 'View Reports')
                              : tr('ইনভয়েস সমূহ', 'Invoices')}
                          </span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Password & Security Card */}
                  <PasswordSecurityCard accentVariant="indigo" />
                </div>
              </div>
            </div>
          )}

          {/* ================= 12B. SUPPLIER BULK PURCHASE ================= */}
          {section === 'supplier-purchase' && canAccessSection('supplier-purchase') && (
            <SupplierBulkPurchaseView
              suppliersList={suppliersList}
              supplierSummaries={supplierSummaries}
              products={products}
              studioImagePresets={STUDIO_IMAGE_PRESETS}
              apiFetch={apiFetch}
              tr={tr}
              onSuccessRefresh={async () => {
                await loadAllAdmin(true);
                onRefreshCatalog();
              }}
              onMemoGenerated={(memo) => setActiveMemo(memo)}
              onNavigate={(target) => {
                if (target === 'supplier-table') setSelectedSupplierId(null);
                selectSection(target);
              }}
              onError={setError}
              onToast={showToastMsg}
            />
          )}

          {/* ================= 13. ADD SUPPLIER ================= */}
          {section === 'add-supplier' && canAccessSection('add-supplier') && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h1 className="font-display text-xl sm:text-2xl font-bold text-zinc-900">
                  {tr('সাপ্লায়ার যোগ করুন (Add Supplier)', 'Add Supplier')}
                </h1>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedSupplierId(null);
                      selectSection('supplier-table');
                    }}
                    className="min-h-[44px] sm:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#4F46E5] bg-[#EEF0FF] hover:bg-[#dfe2ff] rounded-xl cursor-pointer"
                  >
                    <Users className="w-4 h-4" />
                    {tr('সাপ্লায়ার টেবিল দেখুন', 'View Supplier Table')}
                  </button>
                  <button
                    type="button"
                    onClick={() => selectSection('product-table')}
                    className="min-h-[44px] sm:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-zinc-700 bg-white border border-zinc-200 hover:bg-zinc-50 rounded-xl cursor-pointer"
                  >
                    <ClipboardList className="w-4 h-4" />
                    {tr('প্রোডাক্ট টেবিল', 'Product Table')}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Left: Add Supplier Form */}
                <form
                  onSubmit={handleCreateSupplier}
                  className="lg:col-span-5 bg-white border border-zinc-200 rounded-2xl p-6 space-y-4"
                >
                  <h2 className="font-display text-base font-bold text-zinc-900">
                    {tr('নতুন সাপ্লায়ারের তথ্য', 'New Supplier Information')}
                  </h2>
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1">
                      {tr('সাপ্লায়ারের নাম *', 'Supplier Name *')}
                    </label>
                    <input
                      type="text"
                      required
                      value={supName}
                      onChange={(e) => setSupName(e.target.value)}
                      placeholder={tr('যেমন: মো. করিম / হাজী লেদার হাউস', 'e.g. Md. Karim / Haji Leather House')}
                      className="w-full min-h-[44px] px-3.5 py-2.5 text-sm border border-zinc-200 rounded-xl focus:outline-none focus:border-[#4F46E5]"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 mb-1">
                        {tr('মোবাইল নম্বর', 'Mobile Number')}
                      </label>
                      <input
                        type="tel"
                        value={supPhone}
                        onChange={(e) => setSupPhone(e.target.value)}
                        placeholder="017XXXXXXXX"
                        className="w-full min-h-[44px] px-3.5 py-2.5 text-sm font-mono border border-zinc-200 rounded-xl focus:outline-none focus:border-[#4F46E5]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 mb-1">
                        {tr('প্রতিষ্ঠান / কারখানা', 'Company / Factory')}
                      </label>
                      <input
                        type="text"
                        value={supCompany}
                        onChange={(e) => setSupCompany(e.target.value)}
                        placeholder={tr('ফ্যাক্টরি / মার্কেটের নাম', 'Factory / Market Name')}
                        className="w-full min-h-[44px] px-3.5 py-2.5 text-sm border border-zinc-200 rounded-xl focus:outline-none focus:border-[#4F46E5]"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1">
                      {tr('ঠিকানা', 'Address')}
                    </label>
                    <input
                      type="text"
                      value={supAddress}
                      onChange={(e) => setSupAddress(e.target.value)}
                      placeholder={tr('হাজারীবাগ / ভৈরব / গুলিস্তান', 'Hazaribagh / Bhairab / Gulistan')}
                      className="w-full min-h-[44px] px-3.5 py-2.5 text-sm border border-zinc-200 rounded-xl focus:outline-none focus:border-[#4F46E5]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1">
                      {tr('মন্তব্য / নোট', 'Remarks / Note')}
                    </label>
                    <textarea
                      rows={2}
                      value={supNote}
                      onChange={(e) => setSupNote(e.target.value)}
                      placeholder={tr('চামড়ার জুতা, স্যান্ডেল বা বাকি লেনদেন সংক্রান্ত তথ্য', 'Leather shoes, sandals, or credit notes')}
                      className="w-full px-3.5 py-2.5 text-sm border border-zinc-200 rounded-xl focus:outline-none focus:border-[#4F46E5]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={supSubmitting}
                    className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 py-2.5 px-5 text-sm font-semibold text-white bg-[#4F46E5] hover:bg-[#4338CA] rounded-xl disabled:opacity-50 cursor-pointer"
                  >
                    <PlusCircle className="w-4 h-4" />
                    {supSubmitting ? tr('সংরক্ষণ হচ্ছে...', 'Saving...') : tr('সাপ্লায়ার সেভ করুন', 'Save Supplier')}
                  </button>
                </form>

                {/* Right: Suppliers Directory */}
                <div className="lg:col-span-7 bg-white border border-zinc-200 rounded-2xl overflow-hidden">
                  <div className="px-5 py-4 border-b border-zinc-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <h2 className="font-display text-base font-bold text-zinc-900">
                      {tr('নিবন্ধিত সাপ্লায়ার তালিকা', 'Registered Suppliers')} ({filteredAddSuppliers.length})
                    </h2>
                    <div className="relative w-full sm:w-64">
                      <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={addSupplierSearch}
                        onChange={(e) => setAddSupplierSearch(e.target.value)}
                        placeholder={tr(
                          'নাম, প্রতিষ্ঠান, মোবাইল বা ঠিকানা খুঁজুন...',
                          'Search name, company, mobile, or address...'
                        )}
                        className="w-full min-h-[42px] sm:min-h-[38px] pl-10 pr-8 py-2 text-xs border border-zinc-200 rounded-xl focus:outline-none focus:border-[#4F46E5]"
                      />
                      {addSupplierSearch && (
                        <button
                          type="button"
                          onClick={() => setAddSupplierSearch('')}
                          aria-label={tr('খোঁজ মুছুন', 'Clear search')}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-zinc-400 hover:text-zinc-700 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Mobile Cards */}
                  <div className="md:hidden divide-y divide-zinc-100">
                    {filteredAddSuppliers.length === 0 ? (
                      <div className="py-10 text-center text-xs text-zinc-500">
                        {addSupplierSearch.trim()
                          ? tr('খোঁজার সাথে কোনো সাপ্লায়ার পাওয়া যায়নি।', 'No matching suppliers found.')
                          : tr('এখনও কোনো সাপ্লায়ার যোগ করা হয়নি।', 'No suppliers added yet.')}
                      </div>
                    ) : (
                      filteredAddSuppliers.map((s) => (
                        <div key={s.id} className="p-4 space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedSupplierId(s.id);
                                  selectSection('supplier-table');
                                }}
                                className="font-semibold text-sm text-[#4F46E5] hover:underline cursor-pointer text-left"
                              >
                                {s.name}
                              </button>
                              {s.companyName && (
                                <p className="text-xs text-zinc-600">{s.companyName}</p>
                              )}
                              {s.phone && (
                                <p className="font-mono text-xs text-zinc-500 mt-0.5">
                                  {s.phone}
                                </p>
                              )}
                              {s.address && (
                                <p className="text-xs text-zinc-500">{s.address}</p>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center justify-between gap-2 pt-1">
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedSupplierId(s.id);
                                  selectSection('supplier-table');
                                }}
                                className="min-h-[36px] px-3 py-1.5 text-xs font-medium text-[#4F46E5] bg-[#EEF0FF] rounded-lg cursor-pointer"
                              >
                                {tr('হিসাব দেখুন', 'View Ledger')}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setSupplierFilter(s.name);
                                  selectSection('product-table');
                                }}
                                className="min-h-[36px] px-3 py-1.5 text-xs font-medium text-zinc-700 bg-zinc-100 rounded-lg cursor-pointer"
                              >
                                {tr('পণ্য লিস্ট', 'Products')}
                              </button>
                            </div>
                            {canDelete &&
                              (confirmDeleteSupplierId === s.id ? (
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteSupplier(s.id)}
                                    className="px-2.5 py-1.5 text-xs font-semibold text-white bg-rose-600 rounded-lg cursor-pointer"
                                  >
                                    {tr('নিশ্চিত মুছুন', 'Confirm Delete')}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteSupplierId(null)}
                                    className="px-2 py-1.5 text-xs text-zinc-600 bg-zinc-100 rounded-lg cursor-pointer"
                                  >
                                    {tr('বাতিল', 'Cancel')}
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteSupplierId(s.id)}
                                  className="min-h-[36px] px-2.5 py-1.5 text-xs text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              ))}
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  {/* Desktop Table */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="bg-zinc-50 border-b border-zinc-200 text-xs text-zinc-500">
                          <th className="py-3 px-4 font-medium">{tr('সাপ্লায়ার ও প্রতিষ্ঠান', 'Supplier & Company')}</th>
                          <th className="py-3 px-4 font-medium">{tr('মোবাইল', 'Mobile')}</th>
                          <th className="py-3 px-4 font-medium">{tr('ঠিকানা', 'Address')}</th>
                          <th className="py-3 px-4 font-medium text-right">{tr('অ্যাকশন', 'Actions')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-100">
                        {filteredAddSuppliers.length === 0 ? (
                          <tr>
                            <td
                              colSpan={4}
                              className="py-10 text-center text-xs text-zinc-500"
                            >
                              {addSupplierSearch.trim()
                                ? tr('খোঁজার সাথে কোনো সাপ্লায়ার পাওয়া যায়নি।', 'No matching suppliers found.')
                                : tr('এখনও কোনো সাপ্লায়ার যোগ করা হয়নি।', 'No suppliers added yet.')}
                            </td>
                          </tr>
                        ) : (
                          filteredAddSuppliers.map((s) => (
                            <tr key={s.id} className="hover:bg-zinc-50">
                              <td className="py-3 px-4">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedSupplierId(s.id);
                                    selectSection('supplier-table');
                                  }}
                                  className="font-semibold text-[#4F46E5] hover:underline cursor-pointer text-left"
                                >
                                  {s.name}
                                </button>
                                {s.companyName && (
                                  <p className="text-xs text-zinc-500">
                                    {s.companyName}
                                  </p>
                                )}
                              </td>
                              <td className="py-3 px-4 font-mono text-xs text-zinc-700">
                                {s.phone || '—'}
                              </td>
                              <td className="py-3 px-4 text-xs text-zinc-600">
                                {s.address || '—'}
                              </td>
                              <td className="py-3 px-4 text-right">
                                <div className="inline-flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSelectedSupplierId(s.id);
                                      selectSection('supplier-table');
                                    }}
                                    className="px-2.5 py-1.5 text-xs font-medium text-[#4F46E5] bg-[#EEF0FF] hover:bg-[#dfe2ff] rounded-lg cursor-pointer"
                                  >
                                    {tr('হিসাব দেখুন', 'Ledger')}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSupplierFilter(s.name);
                                      selectSection('product-table');
                                    }}
                                    className="px-2.5 py-1.5 text-xs font-medium text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-lg cursor-pointer"
                                  >
                                    {tr('পণ্য লিস্ট', 'Products')}
                                  </button>
                                  {canDelete &&
                                    (confirmDeleteSupplierId === s.id ? (
                                      <div className="inline-flex items-center gap-1">
                                        <button
                                          type="button"
                                          onClick={() => handleDeleteSupplier(s.id)}
                                          className="px-2 py-1 text-xs font-semibold text-white bg-rose-600 rounded-lg cursor-pointer"
                                        >
                                          {tr('মুছুন', 'Delete')}
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => setConfirmDeleteSupplierId(null)}
                                          className="px-2 py-1 text-xs text-zinc-600 bg-zinc-100 rounded-lg cursor-pointer"
                                        >
                                          {tr('না', 'No')}
                                        </button>
                                      </div>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeleteSupplierId(s.id)}
                                        className="p-1.5 text-zinc-400 hover:text-rose-600 cursor-pointer"
                                        aria-label="Delete supplier"
                                      >
                                        <Trash2 className="w-4 h-4" />
                                      </button>
                                    ))}
                                </div>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ================= 14. SUPPLIER TABLE (SUPPLIER SUMMARY & PURCHASE HISTORY) ================= */}
          {section === 'supplier-table' && canAccessSection('supplier-table') && (
            <div className="space-y-6">
              {selectedSupplierDetail ? (
                <>
                  {/* Drill-down Supplier Purchase History & Ledger */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <button
                        type="button"
                        onClick={() => setSelectedSupplierId(null)}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4F46E5] hover:underline cursor-pointer"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        {tr('সাপ্লায়ার টেবিলে ফিরুন', 'Back to Supplier Table')}
                      </button>
                      <h1 className="font-display text-xl sm:text-2xl font-bold text-zinc-900">
                        {selectedSupplierDetail.name}
                      </h1>
                      <p className="text-xs text-zinc-500">
                        {[
                          selectedSupplierDetail.companyName,
                          selectedSupplierDetail.phone,
                          selectedSupplierDetail.address,
                        ]
                          .filter(Boolean)
                          .join(' · ') || tr('সাপ্লায়ার অনুযায়ী ক্রয় ও পরিশোধের সম্পূর্ণ বিবরণ', 'Complete purchase & payment breakdown for this supplier')}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSupplierFilter(selectedSupplierDetail.name);
                          selectSection('product-table');
                        }}
                        className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-zinc-700 bg-white border border-zinc-200 hover:bg-zinc-50 rounded-xl cursor-pointer"
                      >
                        <ClipboardList className="w-3.5 h-3.5" />
                        {tr('প্রোডাক্ট টেবিল দেখুন', 'View Product Table')}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPaySupplierTarget(selectedSupplierDetail);
                          setSupPayAmount(
                            selectedSupplierDetail.dueAmount > 0
                              ? String(selectedSupplierDetail.dueAmount)
                              : ''
                          );
                          setSupPayMethod('CASH');
                          setSupPayNote('');
                        }}
                        className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl cursor-pointer"
                      >
                        <CreditCard className="w-3.5 h-3.5" />
                        {tr('টাকা পরিশোধ করুন', 'Record Payment')}
                      </button>
                    </div>
                  </div>

                  {/* Supplier 4 Summary Cards */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="bg-white border border-zinc-200 rounded-2xl p-5 text-center space-y-1">
                      <p className="text-xs text-zinc-500">{tr('মোট স্টক (Total Stock)', 'Total Stock')}</p>
                      <p className="font-mono text-2xl font-bold text-[#4F46E5] tabular-nums">
                        {selectedSupplierDetail.totalStock} {tr('জোড়া', 'pairs')}
                      </p>
                      {selectedSupplierDetail.returnedStock > 0 && (
                        <p className="text-[11px] font-mono text-rose-600">
                          {tr('রিটার্ন:', 'Returned:')} {selectedSupplierDetail.returnedStock} {tr('জোড়া', 'pairs')}
                        </p>
                      )}
                    </div>
                    <div className="bg-white border border-zinc-200 rounded-2xl p-5 text-center space-y-1">
                      <p className="text-xs text-zinc-500">{tr('মোট মূল্য (Total Price)', 'Total Price')}</p>
                      <p className="font-mono text-2xl font-bold text-zinc-900 tabular-nums">
                        {formatBDT(selectedSupplierDetail.totalPrice)}
                      </p>
                      {selectedSupplierDetail.returnedAmount > 0 && (
                        <p className="text-[11px] font-mono text-rose-600">
                          {tr('রিটার্ন বাদ:', 'Returned:')} {formatBDT(selectedSupplierDetail.returnedAmount)}
                        </p>
                      )}
                    </div>
                    <div className="bg-white border border-zinc-200 rounded-2xl p-5 text-center space-y-1">
                      <p className="text-xs text-zinc-500">{tr('পরিশোধ টাকা', 'Paid Amount')}</p>
                      <p className="font-mono text-2xl font-bold text-emerald-700 tabular-nums">
                        {formatBDT(selectedSupplierDetail.paidAmount)}
                      </p>
                    </div>
                    <div className="bg-white border border-zinc-200 rounded-2xl p-5 text-center space-y-1">
                      <p className="text-xs text-zinc-500">{tr('বকেয়া টাকা', 'Due Amount')}</p>
                      <p
                        className={`font-mono text-2xl font-bold tabular-nums ${
                          selectedSupplierDetail.dueAmount > 0
                            ? 'text-rose-600'
                            : 'text-emerald-700'
                        }`}
                      >
                        {formatBDT(selectedSupplierDetail.dueAmount)}
                      </p>
                    </div>
                  </div>

                  {/* Date-wise & Memo-wise Purchase History with Memo, PDF & Return */}
                  <div className="bg-white border border-zinc-200 rounded-2xl p-4 sm:p-6 space-y-4">
                    <div className="relative flex items-start sm:items-center justify-between gap-2">
                      <div className="min-w-0 pr-2">
                        <h2 className="font-display text-base font-bold text-zinc-900">
                          {tr(
                            'তারিখ অনুযায়ী পণ্য ক্রয়ের তালিকা ও মেমো',
                            'Date-Wise Purchase List & Memos'
                          )}{' '}
                          ({filteredSupplierPurchaseBatches.length}{' '}
                          {tr('টি মেমো / দিন', 'batches')})
                        </h2>
                        <p className="text-xs text-zinc-500">
                          {tr(
                            'প্রতি দিনের ক্রয়ের পাশে মেমো দেখা, PDF ডাউনলোড এবং কেনা পণ্য সাপ্লায়ারকে রিটার্ন করার অপশন রয়েছে।',
                            'View memo, download PDF, or return purchased products to the supplier for each purchase date.'
                          )}
                        </p>
                      </div>
                      <div className="relative w-9 h-9 sm:h-[38px] shrink-0">
                        <ExpandableSearch
                          value={supplierDetailSearch}
                          onChange={setSupplierDetailSearch}
                          placeholder={tr(
                            'মেমো নং, পণ্য, পেমেন্ট বা তারিখ খুঁজুন...',
                            'Search memo #, product, payment, or date...'
                          )}
                          expandedWidthClass="w-[calc(100vw-4rem)] max-w-[340px] sm:w-80"
                        />
                      </div>
                    </div>

                    {/* Mobile Date/Memo Cards */}
                    <div className="md:hidden divide-y divide-zinc-100">
                      {filteredSupplierPurchaseBatches.length === 0 ? (
                        <div className="py-10 text-center text-xs text-zinc-500">
                          {supplierDetailSearch.trim()
                            ? tr('খোঁজার সাথে কোনো ক্রয় মেমো পাওয়া যায়নি।', 'No purchase memos match your search.')
                            : tr(
                                'এই সাপ্লায়ারের কাছ থেকে এখনও কোনো পণ্য ক্রয়ের রেকর্ড নেই।',
                                'No product purchases recorded from this supplier yet.'
                              )}
                        </div>
                      ) : (
                        filteredSupplierPurchaseBatches.map((batch) => {
                          const canReturnBatch = batch.items.some(
                            (it) => it.id > 0 && it.netQty > 0 && it.availableStock > 0
                          );
                          return (
                            <div key={batch.batchKey} className="py-3.5 space-y-2.5">
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <p className="font-mono text-xs font-bold text-zinc-900">
                                    {batch.memoNo}
                                  </p>
                                  <p className="text-[11px] text-zinc-500 mt-0.5">
                                    {new Date(batch.purchasedAt).toLocaleString('en-GB', {
                                      day: '2-digit',
                                      month: 'short',
                                      year: 'numeric',
                                      hour: '2-digit',
                                      minute: '2-digit',
                                    })}
                                  </p>
                                </div>
                                <div className="text-right shrink-0">
                                  <p className="font-mono text-sm font-bold text-[#4F46E5]">
                                    {formatBDT(batch.netCost)}
                                  </p>
                                  <p className="font-mono text-[11px] text-zinc-600">
                                    {batch.netQty} {tr('জোড়া', 'pairs')}
                                  </p>
                                </div>
                              </div>

                              <div className="text-xs text-zinc-700 bg-zinc-50 px-3 py-2 rounded-lg space-y-1">
                                {batch.items.map((it) => (
                                  <div
                                    key={it.id}
                                    className="flex items-center justify-between gap-2"
                                  >
                                    <span className="truncate">
                                      {it.productTitle}
                                      {!isUnsizedValue(it.size) ? ` (${it.size})` : ''} ×{' '}
                                      {it.netQty}
                                      {it.returnedQty > 0 ? (
                                        <span className="text-rose-600 ml-1">
                                          ({tr('রিটার্ন', 'Ret')}: {it.returnedQty})
                                        </span>
                                      ) : null}
                                    </span>
                                    <span className="font-mono text-[11px] text-zinc-500 shrink-0">
                                      {formatBDT(it.netCost)}
                                    </span>
                                  </div>
                                ))}
                              </div>

                              {batch.returnedQty > 0 && (
                                <p className="text-[11px] font-mono font-semibold text-rose-600">
                                  {tr('সাপ্লায়ারকে রিটার্ন:', 'Returned to supplier:')}{' '}
                                  {batch.returnedQty} {tr('জোড়া', 'pairs')} (
                                  {formatBDT(batch.returnedAmount)})
                                </p>
                              )}

                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => setActiveMemo(batch.memo)}
                                  className="flex-1 min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#4F46E5] bg-[#EEF0FF] rounded-lg cursor-pointer"
                                >
                                  <FileText className="w-3.5 h-3.5" />
                                  {tr('মেমো দেখুন', 'View Memo')}
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    downloadMemoPdf(batch.memo.snapshotJson, shopSettings)
                                  }
                                  className="flex-1 min-h-[38px] inline-flex items-center justify-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-[#4F46E5] rounded-lg cursor-pointer"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                  PDF
                                </button>
                                {canReturnBatch && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      openSupplierReturnModal(
                                        selectedSupplierDetail.id,
                                        selectedSupplierDetail.name,
                                        batch
                                      )
                                    }
                                    className="min-h-[38px] inline-flex items-center justify-center gap-1 px-3 py-1.5 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-lg cursor-pointer"
                                  >
                                    <RotateCcw className="w-3.5 h-3.5" />
                                    {tr('রিটার্ন', 'Return')}
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>

                    {/* Desktop Date/Memo Table */}
                    <div className="hidden md:block overflow-x-auto">
                      <table className="w-full text-left border-collapse text-sm">
                        <thead>
                          <tr className="bg-zinc-50 border-b border-zinc-200 text-xs text-zinc-500">
                            <th className="py-3 px-4 font-medium">
                              {tr('তারিখ ও সময়', 'Date & Time')}
                            </th>
                            <th className="py-3 px-4 font-medium">
                              {tr('ক্রয় মেমো', 'Purchase Memo')}
                            </th>
                            <th className="py-3 px-4 font-medium">
                              {tr('কেনা পণ্যসমূহ', 'Purchased Products')}
                            </th>
                            <th className="py-3 px-4 font-medium text-right">
                              {tr('মোট জোড়া', 'Net Pairs')}
                            </th>
                            <th className="py-3 px-4 font-medium text-right">
                              {tr('মোট মূল্য (৳)', 'Net Total (৳)')}
                            </th>
                            <th className="py-3 px-4 font-medium text-right">
                              {tr('অ্যাকশন', 'Action')}
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-100">
                          {filteredSupplierPurchaseBatches.length === 0 ? (
                            <tr>
                              <td
                                colSpan={6}
                                className="py-10 text-center text-xs text-zinc-500"
                              >
                                {supplierDetailSearch.trim()
                                  ? tr('খোঁজার সাথে কোনো ক্রয় মেমো পাওয়া যায়নি।', 'No purchase memos match your search.')
                                  : tr(
                                      'এই সাপ্লায়ারের কাছ থেকে এখনও কোনো পণ্য ক্রয়ের রেকর্ড নেই।',
                                      'No product purchases recorded from this supplier yet.'
                                    )}
                              </td>
                            </tr>
                          ) : (
                            filteredSupplierPurchaseBatches.map((batch) => {
                              const canReturnBatch = batch.items.some(
                                (it) =>
                                  it.id > 0 && it.netQty > 0 && it.availableStock > 0
                              );
                              return (
                                <tr key={batch.batchKey} className="hover:bg-zinc-50 align-top">
                                  <td className="py-3 px-4 text-xs text-zinc-600 whitespace-nowrap font-mono">
                                    {new Date(batch.purchasedAt).toLocaleDateString('en-GB')}
                                    <span className="block text-[11px] text-zinc-400">
                                      {new Date(batch.purchasedAt).toLocaleTimeString()}
                                    </span>
                                  </td>
                                  <td className="py-3 px-4 font-mono text-xs">
                                    <p className="font-semibold text-zinc-900">
                                      {batch.memoNo}
                                    </p>
                                    <span className="text-[11px] text-zinc-500">
                                      {batch.items.length} {tr('টি মডেল', 'models')}
                                    </span>
                                  </td>
                                  <td className="py-3 px-4 text-xs text-zinc-700 max-w-sm">
                                    <p className="leading-relaxed">
                                      {batch.items
                                        .map((it) => {
                                          const sz = !isUnsizedValue(it.size)
                                            ? ` (${it.size})`
                                            : '';
                                          return `${it.productTitle}${sz} × ${it.netQty}`;
                                        })
                                        .join(', ')}
                                    </p>
                                    {batch.returnedQty > 0 && (
                                      <span className="inline-block mt-1 px-2 py-0.5 text-[10px] font-mono font-semibold text-rose-700 bg-rose-50 rounded">
                                        {tr('রিটার্ন:', 'Returned:')} {batch.returnedQty}{' '}
                                        {tr('জোড়া', 'pairs')} (
                                        {formatBDT(batch.returnedAmount)})
                                      </span>
                                    )}
                                  </td>
                                  <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-zinc-900">
                                    {batch.netQty}
                                    {batch.returnedQty > 0 && (
                                      <span className="block text-[10px] text-zinc-400 font-normal">
                                        ({tr('মূল:', 'Orig:')} {batch.totalQty})
                                      </span>
                                    )}
                                  </td>
                                  <td className="py-3 px-4 text-right font-mono tabular-nums">
                                    <span className="font-bold text-[#4F46E5]">
                                      {formatBDT(batch.netCost)}
                                    </span>
                                    {batch.paidAmount > 0 && (
                                      <span className="block text-[11px] text-emerald-700">
                                        {tr('জমা:', 'Paid:')} {formatBDT(batch.paidAmount)}
                                      </span>
                                    )}
                                  </td>
                                  <td className="py-3 px-4 text-right">
                                    <div className="inline-flex items-center justify-end gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => setActiveMemo(batch.memo)}
                                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#4F46E5] bg-[#EEF0FF] hover:bg-[#dfe2ff] rounded-lg cursor-pointer whitespace-nowrap"
                                      >
                                        <FileText className="w-3.5 h-3.5" />
                                        {tr('মেমো দেখুন', 'View Memo')}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          downloadMemoPdf(
                                            batch.memo.snapshotJson,
                                            shopSettings
                                          )
                                        }
                                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-white bg-[#4F46E5] hover:bg-[#4338CA] rounded-lg cursor-pointer"
                                      >
                                        <Download className="w-3.5 h-3.5" />
                                        PDF
                                      </button>
                                      {canReturnBatch && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            openSupplierReturnModal(
                                              selectedSupplierDetail.id,
                                              selectedSupplierDetail.name,
                                              batch
                                            )
                                          }
                                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg cursor-pointer whitespace-nowrap"
                                        >
                                          <RotateCcw className="w-3.5 h-3.5" />
                                          {tr('রিটার্ন', 'Return')}
                                        </button>
                                      )}
                                    </div>
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Supplier Purchase Return History (if any) */}
                  {selectedSupplierDetail.purchaseReturns.length > 0 && (
                    <div className="bg-white border border-zinc-200 rounded-2xl p-4 sm:p-6 space-y-4">
                      <div>
                        <h2 className="font-display text-base font-bold text-zinc-900">
                          {tr(
                            'সাপ্লায়ারকে পণ্য রিটার্নের তালিকা',
                            'Returned to Supplier History'
                          )}{' '}
                          ({filteredSupplierPurchaseReturns.length})
                        </h2>
                        <p className="text-xs text-zinc-500">
                          {tr(
                            'তারিখ অনুযায়ী ফেরত দেওয়া পণ্যের হিসাব — এটি সাপ্লায়ারের মোট বকেয়া থেকে স্বয়ংক্রিয়ভাবে বাদ দেওয়া হয়েছে।',
                            'Returned stock and deducted payable balance from this supplier.'
                          )}
                        </p>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-sm">
                          <thead>
                            <tr className="bg-zinc-50 border-b border-zinc-200 text-xs text-zinc-500">
                              <th className="py-2.5 px-4 font-medium">
                                {tr('তারিখ ও সময়', 'Date & Time')}
                              </th>
                              <th className="py-2.5 px-4 font-medium">
                                {tr('মেমো ও পণ্য', 'Memo & Product')}
                              </th>
                              <th className="py-2.5 px-4 font-medium text-right">
                                {tr('রিটার্ন পরিমাণ', 'Qty')}
                              </th>
                              <th className="py-2.5 px-4 font-medium text-right">
                                {tr('রিটার্ন মূল্য (৳)', 'Amount (৳)')}
                              </th>
                              <th className="py-2.5 px-4 font-medium">
                                {tr('নোট', 'Note')}
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-zinc-100">
                            {filteredSupplierPurchaseReturns.length === 0 ? (
                              <tr>
                                <td
                                  colSpan={5}
                                  className="py-8 text-center text-xs text-zinc-500"
                                >
                                  {tr('খোঁজার সাথে কোনো রিটার্ন রেকর্ড পাওয়া যায়নি।', 'No purchase returns match your search.')}
                                </td>
                              </tr>
                            ) : (
                              filteredSupplierPurchaseReturns.map((ret) => (
                                <tr key={ret.id} className="hover:bg-zinc-50">
                                  <td className="py-2.5 px-4 text-xs font-mono text-zinc-600 whitespace-nowrap">
                                    {new Date(ret.createdAt).toLocaleString('en-GB', {
                                      day: '2-digit',
                                      month: 'short',
                                      year: 'numeric',
                                      hour: '2-digit',
                                      minute: '2-digit',
                                    })}
                                  </td>
                                  <td className="py-2.5 px-4 text-xs">
                                    <p className="font-semibold text-zinc-900">
                                      {ret.productTitle}
                                      {!isUnsizedValue(ret.size) ? ` (${ret.size})` : ''}
                                    </p>
                                    <p className="font-mono text-[11px] text-zinc-500">
                                      {ret.memoNo ? `${ret.memoNo} · ` : ''}
                                      {ret.sku}
                                    </p>
                                  </td>
                                  <td className="py-2.5 px-4 text-right font-mono font-bold text-rose-600">
                                    {ret.quantity} {tr('জোড়া', 'pairs')}
                                  </td>
                                  <td className="py-2.5 px-4 text-right font-mono font-bold text-zinc-900">
                                    {formatBDT(ret.returnAmount)}
                                  </td>
                                  <td className="py-2.5 px-4 text-xs text-zinc-500">
                                    {ret.note || '—'}
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {/* Supplier Payment History */}
                  <div className="bg-white border border-zinc-200 rounded-2xl p-4 sm:p-6 space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h2 className="font-display text-base font-bold text-zinc-900">
                          {tr('পরিশোধের তালিকা', 'Payment History')} ({filteredSupplierPayments.length} {tr('টি পেমেন্ট', 'payments')})
                        </h2>
                        <p className="text-xs text-zinc-500">
                          {tr('সাপ্লায়ারকে নগদ, বিকাশ বা ব্যাংকের মাধ্যমে পরিশোধ করা সকল লেনদেন', 'All Cash, bKash, Nagad & Bank payments to this supplier')}
                        </p>
                      </div>
                    </div>

                    {filteredSupplierPayments.length === 0 ? (
                      <div className="py-8 text-center text-xs text-zinc-500 border border-dashed border-zinc-200 rounded-xl">
                        {supplierDetailSearch.trim()
                          ? tr('খোঁজার সাথে কোনো পেমেন্ট রেকর্ড পাওয়া যায়নি।', 'No payment entries match your search.')
                          : tr('এই সাপ্লায়ারকে এখনও কোনো টাকা পরিশোধ করা হয়নি।', 'No payments recorded for this supplier yet.')}
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-sm">
                          <thead>
                            <tr className="bg-zinc-50 border-b border-zinc-200 text-xs text-zinc-500">
                              <th className="py-3 px-4 font-medium">{tr('তারিখ ও সময়', 'Date & Time')}</th>
                              <th className="py-3 px-4 font-medium">{tr('পেমেন্ট মাধ্যম', 'Method')}</th>
                              <th className="py-3 px-4 font-medium">{tr('নোট', 'Note')}</th>
                              <th className="py-3 px-4 font-medium text-right">{tr('পরিশোধ (৳)', 'Paid (৳)')}</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-zinc-100">
                            {filteredSupplierPayments.map((pay) => (
                              <tr key={pay.id} className="hover:bg-zinc-50">
                                <td className="py-3 px-4 text-xs text-zinc-600 font-mono whitespace-nowrap">
                                  {new Date(pay.paidAt).toLocaleString('en-GB', {
                                    day: '2-digit',
                                    month: 'short',
                                    year: 'numeric',
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}
                                </td>
                                <td className="py-3 px-4 text-xs font-medium text-zinc-800">
                                  {pay.paymentMethod}
                                </td>
                                <td className="py-3 px-4 text-xs text-zinc-500">
                                  {pay.note || '—'}
                                </td>
                                <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-emerald-700">
                                  {formatBDT(pay.amount)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <>
                  {/* Main Supplier Summary Table */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h1 className="font-display text-xl sm:text-2xl font-bold text-zinc-900">
                        {tr('সাপ্লায়ার টেবিল (Supplier Table)', 'Supplier Table')}
                      </h1>
                      <p className="text-xs text-zinc-500 mt-0.5">
                        {tr('প্রতিটি সাপ্লায়ার থেকে মোট কেনা স্টক, মোট মূল্য, পরিশোধ ও বকেয়া হিসাব — বিস্তারিত দেখতে সাপ্লায়ারের নামে ক্লিক করুন', 'Total stock, total price, paid & due balance per supplier — click a supplier name for date-wise breakdown')}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => selectSection('product-table')}
                        className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-zinc-700 bg-white border border-zinc-200 hover:bg-zinc-50 rounded-xl cursor-pointer"
                      >
                        <ClipboardList className="w-3.5 h-3.5" />
                        {tr('প্রোডাক্ট টেবিল', 'Product Table')}
                      </button>
                      <button
                        type="button"
                        onClick={() => selectSection('add-supplier')}
                        className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#4F46E5] hover:bg-[#4338CA] rounded-xl cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        {tr('সাপ্লায়ার যোগ করুন', 'Add Supplier')}
                      </button>
                    </div>
                  </div>

                  {/* Top Overview KPIs */}
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
                    <div className="bg-white border border-zinc-200 rounded-2xl p-4 sm:p-5 text-center space-y-1">
                      <p className="text-xs text-zinc-500">{tr('মোট সাপ্লায়ার', 'Total Suppliers')}</p>
                      <p className="font-mono text-xl sm:text-2xl font-bold text-[#4F46E5] tabular-nums">
                        {supplierOverviewStats.supplierCount}
                      </p>
                    </div>
                    <div className="bg-white border border-zinc-200 rounded-2xl p-4 sm:p-5 text-center space-y-1">
                      <p className="text-xs text-zinc-500">{tr('মোট কেনা স্টক', 'Total Stock')}</p>
                      <p className="font-mono text-xl sm:text-2xl font-bold text-zinc-900 tabular-nums">
                        {supplierOverviewStats.totalStock}
                      </p>
                    </div>
                    <div className="bg-white border border-zinc-200 rounded-2xl p-4 sm:p-5 text-center space-y-1">
                      <p className="text-xs text-zinc-500">{tr('মোট মূল্য (Total Price)', 'Total Price')}</p>
                      <p className="font-mono text-xl sm:text-2xl font-bold text-zinc-900 tabular-nums">
                        {formatBDT(supplierOverviewStats.totalPrice)}
                      </p>
                    </div>
                    <div className="bg-white border border-zinc-200 rounded-2xl p-4 sm:p-5 text-center space-y-1">
                      <p className="text-xs text-zinc-500">{tr('মোট পরিশোধ টাকা', 'Total Paid')}</p>
                      <p className="font-mono text-xl sm:text-2xl font-bold text-emerald-700 tabular-nums">
                        {formatBDT(supplierOverviewStats.totalPaid)}
                      </p>
                    </div>
                    <div className="col-span-2 md:col-span-1 bg-white border border-zinc-200 rounded-2xl p-4 sm:p-5 text-center space-y-1">
                      <p className="text-xs text-zinc-500">{tr('মোট বকেয়া টাকা', 'Total Due')}</p>
                      <p
                        className={`font-mono text-xl sm:text-2xl font-bold tabular-nums ${
                          supplierOverviewStats.totalDue > 0
                            ? 'text-rose-600'
                            : 'text-emerald-700'
                        }`}
                      >
                        {formatBDT(supplierOverviewStats.totalDue)}
                      </p>
                    </div>
                  </div>

                  <div className="bg-white border border-zinc-200 rounded-2xl p-4 sm:p-6 space-y-4">
                    <div className="relative flex items-center justify-between gap-2 min-h-[38px] pr-11">
                      <span className="text-xs text-zinc-500 whitespace-nowrap">
                        {tr('মোট', 'Total')} {filteredSupplierSummaries.length} {tr('জন সাপ্লায়ার', 'suppliers')}
                      </span>
                      <ExpandableSearch
                        value={supplierTableSearch}
                        onChange={setSupplierTableSearch}
                        placeholder={tr('সাপ্লায়ারের নাম, মোবাইল বা প্রতিষ্ঠান খুঁজুন...', 'Search supplier name, mobile, or company...')}
                      />
                    </div>

                    {/* Mobile Cards */}
                    <div className="md:hidden divide-y divide-zinc-100">
                      {filteredSupplierSummaries.length === 0 ? (
                        <div className="py-10 text-center text-xs text-zinc-500">
                          {tr('কোনো সাপ্লায়ার পাওয়া যায়নি।', 'No suppliers found.')}
                        </div>
                      ) : (
                        filteredSupplierSummaries.map((sup) => (
                          <div key={sup.id} className="py-3.5 space-y-2.5">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <button
                                  type="button"
                                  onClick={() => setSelectedSupplierId(sup.id)}
                                  className="font-semibold text-sm text-[#4F46E5] hover:underline text-left cursor-pointer"
                                >
                                  {sup.name} →
                                </button>
                                {(sup.companyName || sup.phone) && (
                                  <p className="text-xs text-zinc-500 mt-0.5">
                                    {[sup.companyName, sup.phone]
                                      .filter(Boolean)
                                      .join(' · ')}
                                  </p>
                                )}
                                {(() => {
                                  const lastAt =
                                    sup.lastPurchasedAt ||
                                    sup.payments[0]?.paidAt ||
                                    sup.createdAt;
                                  return lastAt ? (
                                    <p className="text-[11px] font-mono text-zinc-400 mt-0.5">
                                      {tr('শেষ লেনদেন:', 'Last:')} {formatDatePart(lastAt)} ·{' '}
                                      {formatTimePart(lastAt)}
                                    </p>
                                  ) : null;
                                })()}
                              </div>
                              {sup.dueAmount > 0 && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setPaySupplierTarget(sup);
                                    setSupPayAmount(String(sup.dueAmount));
                                    setSupPayMethod('CASH');
                                    setSupPayNote('');
                                  }}
                                  className="px-2.5 py-1.5 text-xs font-semibold text-white bg-emerald-600 rounded-lg cursor-pointer shrink-0"
                                >
                                  {tr('পরিশোধ', 'Pay')}
                                </button>
                              )}
                            </div>
                            <div className="grid grid-cols-2 gap-2 text-xs font-mono bg-zinc-50 p-2.5 rounded-xl">
                              <div>
                                <span className="text-zinc-500">{tr('মোট স্টক:', 'Stock:')} </span>
                                <strong className="text-zinc-900">{sup.totalStock}</strong>
                              </div>
                              <div className="text-right">
                                <span className="text-zinc-500">{tr('মোট মূল্য:', 'Total:')} </span>
                                <strong className="text-zinc-900">
                                  {formatBDT(sup.totalPrice)}
                                </strong>
                              </div>
                              <div>
                                <span className="text-zinc-500">{tr('পরিশোধ:', 'Paid:')} </span>
                                <strong className="text-emerald-700">
                                  {formatBDT(sup.paidAmount)}
                                </strong>
                              </div>
                              <div className="text-right">
                                <span className="text-zinc-500">{tr('বকেয়া:', 'Due:')} </span>
                                <strong
                                  className={
                                    sup.dueAmount > 0
                                      ? 'text-rose-600'
                                      : 'text-emerald-700'
                                  }
                                >
                                  {formatBDT(sup.dueAmount)}
                                </strong>
                              </div>
                            </div>
                          </div>
                        ))
                      )}
                    </div>

                    {/* Desktop Table */}
                    <div className="hidden md:block overflow-x-auto">
                      <table className="w-full text-left border-collapse text-sm">
                        <thead>
                          <tr className="bg-zinc-50 border-b border-zinc-200 text-xs text-zinc-500">
                            <th className="py-3 px-4 font-medium">
                              {tr('তারিখ ও সময়', 'Date & Time')}
                            </th>
                            <th className="py-3 px-4 font-medium">
                              {tr('Supplier Name (সাপ্লায়ারের নাম)', 'Supplier Name')}
                            </th>
                            <th className="py-3 px-4 font-medium text-right">
                              {tr('Total Stock (মোট স্টক)', 'Total Stock')}
                            </th>
                            <th className="py-3 px-4 font-medium text-right">
                              {tr('Total Price (মোট টাকা ৳)', 'Total Price (৳)')}
                            </th>
                            <th className="py-3 px-4 font-medium text-right">
                              {tr('পরিশোধ টাকা (৳)', 'Paid Amount (৳)')}
                            </th>
                            <th className="py-3 px-4 font-medium text-right">
                              {tr('বকেয়া টাকা (৳)', 'Due Amount (৳)')}
                            </th>
                            <th className="py-3 px-4 font-medium text-right">
                              {tr('Action', 'Action')}
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-100">
                          {filteredSupplierSummaries.length === 0 ? (
                            <tr>
                              <td
                                colSpan={7}
                                className="py-10 text-center text-xs text-zinc-500"
                              >
                                {tr('কোনো সাপ্লায়ার পাওয়া যায়নি।', 'No suppliers found.')}
                              </td>
                            </tr>
                          ) : (
                            filteredSupplierSummaries.map((sup) => {
                              const lastAt =
                                sup.lastPurchasedAt ||
                                sup.payments[0]?.paidAt ||
                                sup.createdAt;
                              return (
                              <tr key={sup.id} className="hover:bg-zinc-50/90">
                                <td className="py-3.5 px-4 text-xs text-zinc-700 whitespace-nowrap font-mono">
                                  <span>{formatDatePart(lastAt)}</span>
                                  {formatTimePart(lastAt) && (
                                    <span className="block text-[11px] text-zinc-400">
                                      {formatTimePart(lastAt)}
                                    </span>
                                  )}
                                </td>
                                <td className="py-3.5 px-4">
                                  <button
                                    type="button"
                                    onClick={() => setSelectedSupplierId(sup.id)}
                                    className="group/sup text-left cursor-pointer"
                                  >
                                    <span className="font-semibold text-[#4F46E5] group-hover/sup:underline inline-flex items-center gap-1">
                                      {sup.name}
                                      <ChevronRight className="w-3.5 h-3.5 opacity-60 group-hover/sup:translate-x-0.5 transition-transform" />
                                    </span>
                                    {(sup.companyName || sup.phone) && (
                                      <p className="text-xs text-zinc-500 mt-0.5">
                                        {[sup.companyName, sup.phone]
                                          .filter(Boolean)
                                          .join(' · ')}
                                      </p>
                                    )}
                                  </button>
                                </td>
                                <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-zinc-900">
                                  {sup.totalStock} {tr('জোড়া', 'pairs')}
                                </td>
                                <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-zinc-900">
                                  {formatBDT(sup.totalPrice)}
                                </td>
                                <td className="py-3.5 px-4 text-right font-mono tabular-nums font-bold text-emerald-700">
                                  {formatBDT(sup.paidAmount)}
                                </td>
                                <td className="py-3.5 px-4 text-right">
                                  <span
                                    className={`font-mono tabular-nums font-bold ${
                                      sup.dueAmount > 0
                                        ? 'text-rose-600'
                                        : 'text-emerald-700'
                                    }`}
                                  >
                                    {formatBDT(sup.dueAmount)}
                                  </span>
                                </td>
                                <td className="py-3.5 px-4 text-right whitespace-nowrap">
                                  {sup.dueAmount > 0 ? (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setPaySupplierTarget(sup);
                                        setSupPayAmount(String(sup.dueAmount));
                                        setSupPayMethod('CASH');
                                        setSupPayNote('');
                                      }}
                                      className="px-3 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg cursor-pointer"
                                    >
                                      {tr('পরিশোধ', 'Pay')}
                                    </button>
                                  ) : (
                                    <span className="text-xs font-medium text-emerald-700">
                                      {tr('পরিশোধিত', 'Paid')}
                                    </span>
                                  )}
                                </td>
                              </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* ================= 15. PRODUCT TABLE (ALL PURCHASED PRODUCTS) ================= */}
          {section === 'product-table' && canAccessSection('product-table') && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h1 className="font-display text-xl sm:text-2xl font-bold text-zinc-900">
                    {tr('প্রোডাক্ট টেবিল (আমার কেনা সকল প্রোডাক্ট লিস্ট)', 'Product Table (All Purchased Products)')}
                  </h1>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    {tr('সাপ্লায়ার অনুযায়ী দোকানে কেনা সকল জুতা, ক্রয় মূল্য ও বর্তমান স্টকের হিসাব', 'All purchased shoes, cost price, and current stock by supplier')}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedSupplierId(null);
                      selectSection('supplier-table');
                    }}
                    className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-zinc-700 bg-white border border-zinc-200 hover:bg-zinc-50 rounded-xl cursor-pointer"
                  >
                    <Users className="w-3.5 h-3.5" />
                    {tr('সাপ্লায়ার টেবিল', 'Supplier Table')}
                  </button>
                  <button
                    type="button"
                    onClick={() => selectSection('add-supplier')}
                    className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-zinc-700 bg-white border border-zinc-200 hover:bg-zinc-50 rounded-xl cursor-pointer"
                  >
                    <Building2 className="w-3.5 h-3.5" />
                    {tr('+ সাপ্লায়ার যোগ', '+ Add Supplier')}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      selectSection(
                        isAddProductPageVisible ? 'add-product' : 'supplier-purchase'
                      )
                    }
                    className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#4F46E5] hover:bg-[#4338CA] rounded-xl cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {tr('নতুন পণ্য কিনুন', 'Buy New Product')}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-white border border-zinc-200 rounded-2xl p-5 text-center space-y-1">
                  <p className="text-xs text-zinc-500">{tr('কেনা আইটেম (SKU)', 'Purchased Items (SKU)')}</p>
                  <p className="font-mono text-2xl font-bold text-[#4F46E5] tabular-nums">
                    {supplierTableStats.itemsCount}
                  </p>
                </div>
                <div className="bg-white border border-zinc-200 rounded-2xl p-5 text-center space-y-1">
                  <p className="text-xs text-zinc-500">{tr('মোট কেনা স্টক (জোড়া)', 'Total Stock (Pairs)')}</p>
                  <p className="font-mono text-2xl font-bold text-zinc-900 tabular-nums">
                    {supplierTableStats.totalPairs}
                  </p>
                </div>
                <div className="bg-white border border-zinc-200 rounded-2xl p-5 text-center space-y-1">
                  <p className="text-xs text-zinc-500">{tr('মোট ক্রয় মূল্য (স্টক ভ্যালু)', 'Total Cost Value')}</p>
                  <p className="font-mono text-2xl font-bold text-emerald-700 tabular-nums">
                    {formatBDT(supplierTableStats.totalCostValue)}
                  </p>
                </div>
              </div>

              <div className="bg-white border border-zinc-200 rounded-2xl p-4 sm:p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="relative flex-1 sm:max-w-sm">
                    <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={supplierSearch}
                      onChange={(e) => setSupplierSearch(e.target.value)}
                      placeholder={tr('পণ্যের নাম, SKU বা সাপ্লায়ার খুঁজুন...', 'Search product, SKU, or supplier...')}
                      className="w-full min-h-[44px] sm:min-h-[38px] pl-10 pr-4 py-2 text-xs border border-zinc-200 rounded-xl focus:outline-none focus:border-[#4F46E5]"
                    />
                  </div>
                  <select
                    value={supplierFilter}
                    onChange={(e) => setSupplierFilter(e.target.value)}
                    className="min-h-[44px] sm:min-h-[38px] px-3.5 py-2 text-xs border border-zinc-200 rounded-xl bg-white"
                  >
                    <option value="ALL">{tr('সকল সাপ্লায়ার', 'All Suppliers')}</option>
                    <option value="UNASSIGNED">{tr('সাপ্লায়ার উল্লেখ নেই', 'Unassigned Supplier')}</option>
                    {uniqueSupplierNames.map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Mobile Cards */}
                <div className="md:hidden divide-y divide-zinc-100">
                  {filteredSupplierProducts.length === 0 ? (
                    <div className="py-10 text-center text-xs text-zinc-500">
                      {tr('এই ফিল্টারে কোনো কেনা প্রোডাক্ট পাওয়া যায়নি।', 'No purchased products matched this filter.')}
                    </div>
                  ) : (
                    filteredSupplierProducts.map((row) => (
                      <div key={row.id} className="py-3.5 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-mono text-[11px] text-zinc-400">
                              {formatDatePart(row.productCreatedAt)}
                              {formatTimePart(row.productCreatedAt)
                                ? ` · ${formatTimePart(row.productCreatedAt)}`
                                : ''}
                            </p>
                            <p className="font-semibold text-sm text-zinc-900">
                              {row.productTitle}
                            </p>
                            <p className="text-xs font-mono text-zinc-500">
                              {row.sku}
                              {!isUnsizedValue(row.size)
                                ? ` · ${tr('সাইজ', 'Size')} ${row.size}`
                                : ''}
                            </p>
                            <p className="text-xs text-[#4F46E5] font-medium mt-0.5">
                              {tr('সাপ্লায়ার:', 'Supplier:')} {row.supplierName || tr('নিজস্ব / উল্লেখ নেই', 'Own / Unspecified')}
                            </p>
                          </div>
                          <div className="text-right shrink-0">
                            <p className="font-mono text-xs text-zinc-500">
                              {tr('স্টক:', 'Stock:')} <strong className="text-zinc-900">{row.stockQty}</strong>
                            </p>
                            <p className="font-mono text-sm font-bold text-emerald-700">
                              {tr('মোট:', 'Total:')} {formatBDT((row.costPrice || 0) * row.stockQty)}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center justify-between text-xs font-mono text-zinc-600 bg-zinc-50 px-3 py-2 rounded-lg">
                          <span>{tr('ক্রয়:', 'Cost:')} {formatBDT(row.costPrice || 0)}</span>
                          <span>{tr('খুচরা:', 'Retail:')} {formatBDT(row.retailPrice)}</span>
                          <span>{tr('পাইকারি:', 'Whl:')} {formatBDT(row.wholesalePrice)}</span>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Desktop Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="bg-zinc-50 border-b border-zinc-200 text-xs text-zinc-500">
                        <th className="py-3 px-4 font-medium">{tr('তারিখ ও সময়', 'Date & Time')}</th>
                        <th className="py-3 px-4 font-medium">{tr('পণ্য ও SKU', 'Product & SKU')}</th>
                        <th className="py-3 px-4 font-medium">{tr('সাপ্লায়ারের নাম', 'Supplier Name')}</th>
                        <th className="py-3 px-4 font-medium text-right">
                          {tr('ক্রয় মূল্য (৳)', 'Cost Price (৳)')}
                        </th>
                        <th className="py-3 px-4 font-medium text-right">
                          {tr('খুচরা / পাইকারি (৳)', 'Retail / Wholesale (৳)')}
                        </th>
                        <th className="py-3 px-4 font-medium text-right">{tr('স্টক', 'Stock')}</th>
                        <th className="py-3 px-4 font-medium text-right">
                          {tr('মোট ক্রয় মূল্য (৳)', 'Total Cost Value (৳)')}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100">
                      {filteredSupplierProducts.length === 0 ? (
                        <tr>
                          <td
                            colSpan={7}
                            className="py-10 text-center text-xs text-zinc-500"
                          >
                            {tr('এই ফিল্টারে কোনো কেনা প্রোডাক্ট পাওয়া যায়নি।', 'No purchased products matched this filter.')}
                          </td>
                        </tr>
                      ) : (
                        filteredSupplierProducts.map((row) => (
                          <tr key={row.id} className="hover:bg-zinc-50">
                            <td className="py-3 px-4 text-xs text-zinc-600 whitespace-nowrap font-mono">
                              <span>{formatDatePart(row.productCreatedAt)}</span>
                              {formatTimePart(row.productCreatedAt) && (
                                <span className="block text-[11px] text-zinc-400">
                                  {formatTimePart(row.productCreatedAt)}
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-4">
                              <p className="font-medium text-zinc-900">
                                {row.productTitle}
                              </p>
                              <p className="font-mono text-xs text-zinc-500">
                                {row.sku}
                                {!isUnsizedValue(row.size)
                                  ? ` · ${tr('সাইজ', 'Size')} ${row.size}`
                                  : ''}{' '}
                                · {row.category}
                              </p>
                            </td>
                            <td className="py-3 px-4 text-xs font-semibold text-[#4F46E5]">
                              {row.supplierName ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (row.supplierId) {
                                      setSelectedSupplierId(row.supplierId);
                                      selectSection('supplier-table');
                                    } else {
                                      const matched = supplierSummaries.find(
                                        (s) =>
                                          s.name.toLowerCase() ===
                                          row.supplierName?.trim().toLowerCase()
                                      );
                                      if (matched) {
                                        setSelectedSupplierId(matched.id);
                                        selectSection('supplier-table');
                                      }
                                    }
                                  }}
                                  className="hover:underline cursor-pointer"
                                >
                                  {row.supplierName}
                                </button>
                              ) : (
                                <span className="text-zinc-400 font-normal">
                                  {tr('উল্লেখ নেই', 'Unspecified')}
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-zinc-900">
                              {formatBDT(row.costPrice || 0)}
                            </td>
                            <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-zinc-600">
                              {formatBDT(row.retailPrice)} /{' '}
                              {formatBDT(row.wholesalePrice)}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold">
                              {row.stockQty}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-emerald-700">
                              {formatBDT((row.costPrice || 0) * row.stockQty)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ================= 13. SHOP SETTINGS (সেটিংস) ================= */}
          {section === 'settings' && canAccessSection('settings') && (
            <div className="w-full space-y-6">
              <div>
                <h1 className="font-display text-xl sm:text-2xl font-bold text-zinc-900">
                  {tr('দোকান সেটিংস (Shop Settings)', 'Shop Settings')}
                </h1>
                <p className="text-xs sm:text-sm text-zinc-500 mt-0.5">
                  {tr(
                    'এখানে দোকানের নাম, প্রোপ্রাইটর, ঠিকানা, লোগো ও যোগাযোগের তথ্য আপডেট করলে সম্পূর্ণ ওয়েবসাইট, অ্যাডমিন প্যানেল ও ক্যাশ মেমোতে স্বয়ংক্রিয়ভাবে আপডেট হয়ে যাবে।',
                    'Update your shop name, proprietor, address, logo, and contact info here—every page, storefront footer, and cash memo updates automatically.'
                  )}
                </p>
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 lg:gap-6 items-start">
                {/* LEFT MAIN COLUMN: Logo + Info Form + Pages + Sidebar Order */}
                <div className="xl:col-span-8 space-y-5 lg:space-y-6">
                  <form onSubmit={handleSaveShopSettings} className="space-y-5 lg:space-y-6">
                    {/* 1. Shop Logo Card (Dark Gradient Showcase) */}
                    <div className="bg-white border border-zinc-200/90 rounded-2xl p-4 sm:p-6 shadow-xs space-y-4">
                      <div className="flex items-start justify-between gap-3">
                        <div
                          onClick={() => toggleSettingsSection('shopLogo')}
                          className="min-w-0 flex-1 cursor-pointer"
                        >
                          <h2 className="font-display text-base sm:text-lg font-bold text-zinc-900">
                            {tr('দোকানের লোগো (Shop Logo)', 'Shop Logo')}
                          </h2>
                          <p className="text-xs text-zinc-500 mt-0.5">
                            {tr(
                              'লোগো আপলোড করুন বা সরাসরি ইমেজ লিংক দিন — মেমো ও হেডারে দেখাবে।',
                              'Upload a logo or paste an image URL for cash memos and storefront header.'
                            )}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => toggleSettingsSection('shopLogo')}
                          aria-expanded={!settingsCollapsed.shopLogo}
                          title={
                            settingsCollapsed.shopLogo
                              ? tr('সেকশন খুলুন', 'Expand section')
                              : tr('সেকশন ভাঁজ করুন', 'Fold section')
                          }
                          aria-label={
                            settingsCollapsed.shopLogo
                              ? tr('সেকশন খুলুন', 'Expand section')
                              : tr('সেকশন ভাঁজ করুন', 'Fold section')
                          }
                          className="w-8 h-8 rounded-xl border border-zinc-200 bg-zinc-50 hover:bg-[#EEF0FF] hover:border-[#4F46E5]/30 hover:text-[#4F46E5] text-zinc-600 flex items-center justify-center cursor-pointer transition-colors shrink-0"
                        >
                          <ChevronDown
                            className={`w-4 h-4 transition-transform duration-200 ${
                              settingsCollapsed.shopLogo ? '' : 'rotate-180'
                            }`}
                          />
                        </button>
                      </div>

                      {!settingsCollapsed.shopLogo && (
                        <div className="rounded-2xl bg-gradient-to-br from-[#14192E] via-[#1C2342] to-[#2C1F52] p-4 sm:p-5 border border-indigo-950/60 shadow-inner">
                          <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-5">
                            <label className="group relative w-full sm:w-52 h-28 rounded-xl border border-dashed border-indigo-300/40 bg-white/[0.04] hover:bg-white/[0.08] hover:border-indigo-300/70 flex flex-col items-center justify-center overflow-hidden cursor-pointer transition-all shrink-0 p-2">
                              {cfgLogoUrl ? (
                                <img
                                  src={cfgLogoUrl}
                                  alt={cfgShopName || 'Shop Logo'}
                                  className="max-h-full max-w-full object-contain rounded-lg"
                                />
                              ) : (
                                <div className="flex flex-col items-center gap-1.5 text-indigo-200/80 group-hover:text-white transition-colors">
                                  <Store className="w-8 h-8" />
                                  <span className="text-[11px] font-medium">
                                    {tr('লোগো প্রিভিউ', 'Logo Preview')}
                                  </span>
                                </div>
                              )}
                              <input
                                type="file"
                                accept="image/*"
                                onChange={handleLogoFileUpload}
                                className="hidden"
                              />
                            </label>

                            <div className="flex-1 min-w-0 space-y-2.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <label className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-white bg-white/15 hover:bg-white/25 border border-white/20 rounded-xl cursor-pointer transition-colors backdrop-blur-xs">
                                  <Upload className="w-3.5 h-3.5" />
                                  <span>{tr('লোগো আপলোড করুন', 'Upload Logo')}</span>
                                  <input
                                    type="file"
                                    accept="image/*"
                                    onChange={handleLogoFileUpload}
                                    className="hidden"
                                  />
                                </label>
                                {cfgLogoUrl && (
                                  <button
                                    type="button"
                                    onClick={() => setCfgLogoUrl('')}
                                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-rose-200 bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/30 rounded-xl cursor-pointer transition-colors"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    <span>{tr('লোগো মুছুন', 'Remove Logo')}</span>
                                  </button>
                                )}
                              </div>

                              <p className="text-[11px] text-indigo-100/75">
                                {tr(
                                  'কম্পিউটার বা মোবাইল থেকে লোগো আপলোড করুন অথবা নিচে সরাসরি ইমেজ লিংক দিন।',
                                  'Upload from device or paste a direct image URL below.'
                                )}
                              </p>

                              <input
                                type="text"
                                value={cfgLogoUrl.startsWith('data:') ? '' : cfgLogoUrl}
                                onChange={(e) => setCfgLogoUrl(e.target.value)}
                                placeholder={
                                  cfgLogoUrl.startsWith('data:')
                                    ? tr(
                                        'আপলোডকৃত লোগো ব্যবহৃত হচ্ছে (নতুন URL দিলে বদলাবে)',
                                        'Uploaded logo active (or paste URL)'
                                      )
                                    : 'https://example.com/logo.png'
                                }
                                className="w-full px-3.5 py-2 text-xs text-white placeholder:text-indigo-200/45 bg-white/[0.08] border border-white/15 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-400"
                              />
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* 2. Shop Information Form Card */}
                    <div className="bg-white border border-zinc-200/90 rounded-2xl p-4 sm:p-6 shadow-xs space-y-5">
                      <div
                        className={`flex items-start justify-between gap-3 ${
                          settingsCollapsed.shopInfo ? '' : 'border-b border-zinc-100 pb-3'
                        }`}
                      >
                        <div
                          onClick={() => toggleSettingsSection('shopInfo')}
                          className="min-w-0 flex-1 cursor-pointer"
                        >
                          <h2 className="font-display text-base sm:text-lg font-bold text-zinc-900">
                            {tr('দোকানের মূল তথ্য (Shop Information Form)', 'Shop Information Form')}
                          </h2>
                          <p className="text-xs text-zinc-500 mt-0.5">
                            {tr(
                              'দোকানের নাম, প্রোপ্রাইটর, যোগাযোগের তথ্য ও মেমো ফুটার পরিবর্তন করুন।',
                              'Update shop name, proprietor, contact info, address, and memo footer.'
                            )}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => toggleSettingsSection('shopInfo')}
                          aria-expanded={!settingsCollapsed.shopInfo}
                          title={
                            settingsCollapsed.shopInfo
                              ? tr('সেকশন খুলুন', 'Expand section')
                              : tr('সেকশন ভাঁজ করুন', 'Fold section')
                          }
                          aria-label={
                            settingsCollapsed.shopInfo
                              ? tr('সেকশন খুলুন', 'Expand section')
                              : tr('সেকশন ভাঁজ করুন', 'Fold section')
                          }
                          className="w-8 h-8 rounded-xl border border-zinc-200 bg-zinc-50 hover:bg-[#EEF0FF] hover:border-[#4F46E5]/30 hover:text-[#4F46E5] text-zinc-600 flex items-center justify-center cursor-pointer transition-colors shrink-0"
                        >
                          <ChevronDown
                            className={`w-4 h-4 transition-transform duration-200 ${
                              settingsCollapsed.shopInfo ? '' : 'rotate-180'
                            }`}
                          />
                        </button>
                      </div>

                      {!settingsCollapsed.shopInfo && (
                        <div className="space-y-4">
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                            <div>
                              <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                                {tr('দোকানের নাম (Shop Name) *', 'Shop Name *')}
                              </label>
                              <div className="relative">
                                <Store className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                                <input
                                  type="text"
                                  required
                                  value={cfgShopName}
                                  onChange={(e) => setCfgShopName(e.target.value)}
                                  placeholder={tr('যেমন: LM SHOES', 'e.g. LM SHOES')}
                                  className="w-full pl-9 pr-3.5 py-2.5 text-sm bg-zinc-50/70 focus:bg-white border border-zinc-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#4F46E5] transition-colors"
                                />
                              </div>
                            </div>

                            <div>
                              <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                                {tr('প্রোপ্রাইটরের নাম (Proprietor Name)', 'Proprietor Name')}
                              </label>
                              <div className="relative">
                                <User className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                                <input
                                  type="text"
                                  value={cfgProprietorName}
                                  onChange={(e) => setCfgProprietorName(e.target.value)}
                                  placeholder={tr('মালিক / প্রোপ্রাইটরের নাম', 'Owner / Proprietor Name')}
                                  className="w-full pl-9 pr-3.5 py-2.5 text-sm bg-zinc-50/70 focus:bg-white border border-zinc-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#4F46E5] transition-colors"
                                />
                              </div>
                            </div>

                            <div>
                              <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                                {tr('ট্যাগলাইন / ব্যবসার ধরন', 'Business Tagline')}
                              </label>
                              <div className="relative">
                                <Tag className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                                <input
                                  type="text"
                                  value={cfgTagline}
                                  onChange={(e) => setCfgTagline(e.target.value)}
                                  placeholder="Footwear & Wholesale Distribution"
                                  className="w-full pl-9 pr-3.5 py-2.5 text-sm bg-zinc-50/70 focus:bg-white border border-zinc-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#4F46E5] transition-colors"
                                />
                              </div>
                            </div>

                            <div>
                              <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                                {tr('মোবাইল / হটলাইন নম্বর', 'Phone Number')}
                              </label>
                              <div className="relative">
                                <Phone className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                                <input
                                  type="text"
                                  value={cfgPhone}
                                  onChange={(e) => setCfgPhone(e.target.value)}
                                  placeholder="+880 1700-000000"
                                  className="w-full pl-9 pr-3.5 py-2.5 text-sm bg-zinc-50/70 focus:bg-white border border-zinc-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#4F46E5] transition-colors"
                                />
                              </div>
                            </div>

                            <div>
                              <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                                {tr('ইমেইল ঠিকানা', 'Email Address')}
                              </label>
                              <div className="relative">
                                <Mail className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                                <input
                                  type="email"
                                  value={cfgEmail}
                                  onChange={(e) => setCfgEmail(e.target.value)}
                                  placeholder="billing@yourshop.com"
                                  className="w-full pl-9 pr-3.5 py-2.5 text-sm bg-zinc-50/70 focus:bg-white border border-zinc-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#4F46E5] transition-colors"
                                />
                              </div>
                            </div>

                            <div>
                              <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                                {tr('ওয়েবসাইট / ফেসবুক পেজ', 'Website / Page URL')}
                              </label>
                              <div className="relative">
                                <Globe className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                                <input
                                  type="text"
                                  value={cfgWebsite}
                                  onChange={(e) => setCfgWebsite(e.target.value)}
                                  placeholder="https://yourshop.com"
                                  className="w-full pl-9 pr-3.5 py-2.5 text-sm bg-zinc-50/70 focus:bg-white border border-zinc-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#4F46E5] transition-colors"
                                />
                              </div>
                            </div>
                          </div>

                          <div>
                            <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                              {tr('দোকানের সম্পূর্ণ ঠিকানা (Address)', 'Shop Address')}
                            </label>
                            <div className="relative">
                              <MapPin className="w-4 h-4 text-zinc-400 absolute left-3 top-3 pointer-events-none" />
                              <input
                                type="text"
                                value={cfgAddress}
                                onChange={(e) => setCfgAddress(e.target.value)}
                                placeholder={tr('দোকান নং, মার্কেট, এলাকা, শহর...', 'Shop no, Market, Area, City...')}
                                className="w-full pl-9 pr-3.5 py-2.5 text-sm bg-zinc-50/70 focus:bg-white border border-zinc-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#4F46E5] transition-colors"
                              />
                            </div>
                          </div>

                          <div>
                            <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                              {tr('ক্যাশ মেমো / ইনভয়েস ফুটার নোট', 'Cash Memo / Invoice Footer Note')}
                            </label>
                            <div className="relative">
                              <FileText className="w-4 h-4 text-zinc-400 absolute left-3 top-3 pointer-events-none" />
                              <input
                                type="text"
                                value={cfgMemoFooterNote}
                                onChange={(e) => setCfgMemoFooterNote(e.target.value)}
                                placeholder="Thank you for your business."
                                className="w-full pl-9 pr-3.5 py-2.5 text-sm bg-zinc-50/70 focus:bg-white border border-zinc-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#4F46E5] transition-colors"
                              />
                            </div>
                          </div>

                          <div className="pt-1 flex flex-wrap items-center justify-end gap-3">
                            <button
                              type="submit"
                              disabled={cfgSaving}
                              className="min-h-[42px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#4F46E5] hover:bg-[#4338CA] disabled:opacity-60 rounded-xl cursor-pointer transition-colors shadow-xs"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                              <span>
                                {cfgSaving
                                  ? tr('সেভ হচ্ছে...', 'Saving...')
                                  : tr('সেটিংস আপডেট করুন', 'Save Shop Settings')}
                              </span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </form>

                  {/* 3 & 4. Bottom Two-Card Sub-Grid: Pages + Sidebar Menu Order */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
                    {/* 3. Pages Visibility Settings Card */}
                    <div className="lg:col-span-5 bg-white border border-zinc-200/90 rounded-2xl p-4 sm:p-5 shadow-xs space-y-4">
                      <div
                        className={`flex items-start justify-between gap-2.5 ${
                          settingsCollapsed.pages ? '' : 'border-b border-zinc-100 pb-3'
                        }`}
                      >
                        <div
                          onClick={() => toggleSettingsSection('pages')}
                          className="min-w-0 flex-1 cursor-pointer"
                        >
                          <h2 className="font-display text-base font-bold text-zinc-900">
                            {tr('Pages (পেজসমূহ)', 'Pages')}
                          </h2>
                          <p className="text-[11px] text-zinc-500 mt-0.5">
                            {tr(
                              'পেজ অন/অফ করুন — প্যানেল ও সাইট কন্ট্রোল',
                              'Toggle pages visible or hidden across the panel.'
                            )}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => toggleSettingsSection('pages')}
                          aria-expanded={!settingsCollapsed.pages}
                          title={
                            settingsCollapsed.pages
                              ? tr('সেকশন খুলুন', 'Expand section')
                              : tr('সেকশন ভাঁজ করুন', 'Fold section')
                          }
                          aria-label={
                            settingsCollapsed.pages
                              ? tr('সেকশন খুলুন', 'Expand section')
                              : tr('সেকশন ভাঁজ করুন', 'Fold section')
                          }
                          className="w-8 h-8 rounded-xl border border-zinc-200 bg-zinc-50 hover:bg-[#EEF0FF] hover:border-[#4F46E5]/30 hover:text-[#4F46E5] text-zinc-600 flex items-center justify-center cursor-pointer transition-colors shrink-0"
                        >
                          <ChevronDown
                            className={`w-4 h-4 transition-transform duration-200 ${
                              settingsCollapsed.pages ? '' : 'rotate-180'
                            }`}
                          />
                        </button>
                      </div>

                      {!settingsCollapsed.pages && (
                        <div className="space-y-2.5">
                          {[
                            {
                              key: 'addProduct' as const,
                              title: tr('Add Product (পণ্য যোগ করুন)', 'Add Product'),
                              desc: isAddProductPageVisible
                                ? tr('মেনুতে চালু আছে', 'Visible in admin menu')
                                : tr('মেনু থেকে হাইড করা আছে', 'Hidden from admin menu'),
                              enabled: isAddProductPageVisible,
                            },
                            {
                              key: 'wholesalePortal' as const,
                              title: tr('Wholesale (ওয়েবসাইট হোলসেল)', 'Website Wholesale'),
                              desc: isWholesalePortalPageVisible
                                ? tr('ওয়েবসাইটে চালু আছে', 'Live on storefront')
                                : tr('ওয়েবসাইটে বন্ধ রাখা হয়েছে', 'Disabled on storefront'),
                              enabled: isWholesalePortalPageVisible,
                            },
                            {
                              key: 'wholesaleOrder' as const,
                              title: tr('Wholesale Order Page (হোলসেল অর্ডার)', 'Wholesale Order Page'),
                              desc: isWholesaleOrderPageVisible
                                ? tr('অ্যাডমিন মেনুতে চালু আছে', 'Visible in admin menu')
                                : tr('অ্যাডমিন মেনু থেকে হাইড', 'Hidden from admin menu'),
                              enabled: isWholesaleOrderPageVisible,
                            },
                          ].map((item) => (
                            <div
                              key={item.key}
                              className="flex items-center justify-between gap-2.5 px-3.5 py-3 rounded-xl bg-zinc-50/90 hover:bg-zinc-50 border border-zinc-200/90 transition-colors"
                            >
                              <div className="min-w-0">
                                <p className="text-xs sm:text-sm font-semibold text-zinc-900 truncate">
                                  {item.title}
                                </p>
                                <p className="text-[11px] text-zinc-500 truncate mt-0.5">
                                  {item.desc}
                                </p>
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0">
                                <ArrowRight className="w-3.5 h-3.5 text-zinc-400 hidden sm:block" />
                                <button
                                  type="button"
                                  role="switch"
                                  aria-checked={item.enabled}
                                  disabled={savingPageVisibility}
                                  onClick={() => handleTogglePageVisibility(item.key, !item.enabled)}
                                  className={`inline-flex items-center gap-1.5 pl-1.5 pr-2.5 py-1 rounded-full border text-[11px] font-bold cursor-pointer transition-all disabled:opacity-50 ${
                                    item.enabled
                                      ? 'bg-emerald-50 border-emerald-300 text-emerald-700 hover:bg-emerald-100'
                                      : 'bg-rose-50/90 border-rose-300 text-rose-600 hover:bg-rose-100'
                                  }`}
                                >
                                  <span
                                    className={`w-4 h-4 rounded-full bg-white shadow-xs border transition-transform ${
                                      item.enabled
                                        ? 'border-emerald-400'
                                        : 'border-rose-300'
                                    }`}
                                  />
                                  <span>
                                    {item.enabled ? tr('চালু', 'ON') : tr('বন্ধ', 'OFF')}
                                  </span>
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* 4. Sidebar Menu Drag & Drop Order Card */}
                    <div className="lg:col-span-7 bg-white border border-zinc-200/90 rounded-2xl p-4 sm:p-5 shadow-xs space-y-4">
                      <div
                        className={`flex items-start justify-between gap-2.5 ${
                          settingsCollapsed.sidebarOrder ? '' : 'border-b border-zinc-100 pb-3'
                        }`}
                      >
                        <div
                          onClick={() => toggleSettingsSection('sidebarOrder')}
                          className="min-w-0 flex-1 cursor-pointer"
                        >
                          <h2 className="font-display text-base font-bold text-zinc-900">
                            {tr('সাইডবার মেনু অর্ডার (Drag & Drop)', 'Sidebar Menu Order (Drag & Drop)')}
                          </h2>
                          <p className="text-[11px] text-zinc-500 mt-0.5">
                            {tr(
                              'টেনে (Drag & Drop) বা ↑ / ↓ দিয়ে মেনুর সিরিয়াল ঠিক করুন।',
                              'Drag & drop or use ↑ / ↓ arrows to reorder sidebar items.'
                            )}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {!settingsCollapsed.sidebarOrder && (
                            <button
                              type="button"
                              disabled={savingSidebarOrder}
                              onClick={() =>
                                persistSidebarMenuOrder(
                                  [...DEFAULT_SIDEBAR_MENU_ORDER],
                                  tr(
                                    'মেনু অর্ডার ডিফল্ট অবস্থায় ফিরিয়ে আনা হয়েছে।',
                                    'Sidebar order reset to default.'
                                  )
                                )
                              }
                              title={tr('ডিফল্ট অর্ডার ফিরিয়ে আনুন', 'Reset Default Order')}
                              aria-label={tr('ডিফল্ট অর্ডার ফিরিয়ে আনুন', 'Reset Default Order')}
                              className="h-8 px-2.5 rounded-xl border border-zinc-200 bg-zinc-50 hover:bg-zinc-100 text-zinc-600 hover:text-zinc-900 inline-flex items-center justify-center gap-1 text-[11px] font-semibold cursor-pointer transition-colors disabled:opacity-50"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span className="hidden sm:inline">{tr('ডিফল্ট', 'Reset')}</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => toggleSettingsSection('sidebarOrder')}
                            aria-expanded={!settingsCollapsed.sidebarOrder}
                            title={
                              settingsCollapsed.sidebarOrder
                                ? tr('সেকশন খুলুন', 'Expand section')
                                : tr('সেকশন ভাঁজ করুন', 'Fold section')
                            }
                            aria-label={
                              settingsCollapsed.sidebarOrder
                                ? tr('সেকশন খুলুন', 'Expand section')
                                : tr('সেকশন ভাঁজ করুন', 'Fold section')
                            }
                            className="w-8 h-8 rounded-xl border border-zinc-200 bg-zinc-50 hover:bg-[#EEF0FF] hover:border-[#4F46E5]/30 hover:text-[#4F46E5] text-zinc-600 flex items-center justify-center cursor-pointer transition-colors shrink-0"
                          >
                            <ChevronDown
                              className={`w-4 h-4 transition-transform duration-200 ${
                                settingsCollapsed.sidebarOrder ? '' : 'rotate-180'
                              }`}
                            />
                          </button>
                        </div>
                      </div>

                      {!settingsCollapsed.sidebarOrder && (
                        <div className="space-y-1.5 max-h-[370px] overflow-y-auto pr-1">
                          {draftSidebarOrder.map((itemId, idx) => {
                            const metaMap: Record<
                              SidebarMenuItemId,
                              { label: string; meta: string; icon: React.ReactNode }
                            > = {
                              dashboard: {
                                label: tr('ড্যাশবোর্ড', 'Dashboard'),
                                meta: tr('মেইন পেজ', 'Main Page'),
                                icon: <Home className="w-3.5 h-3.5" />,
                              },
                              'event-calendar': {
                                label: tr('ইভেন্ট ক্যালেন্ডার', 'Event Calendar'),
                                meta: tr('প্ল্যান ও নোটস', 'Plans & Notes'),
                                icon: <Calendar className="w-3.5 h-3.5" />,
                              },
                              'add-product': {
                                label: tr('পণ্য যোগ করুন', 'Add Product'),
                                meta: tr('পণ্য এন্ট্রি', 'Product Entry'),
                                icon: <Plus className="w-3.5 h-3.5" />,
                              },
                              inventory: {
                                label: tr('ইনভেন্টরি লিস্ট', 'Inventory List'),
                                meta: tr('স্টক ও প্রাইস', 'Stock & Pricing'),
                                icon: <Boxes className="w-3.5 h-3.5" />,
                              },
                              'shop-page': {
                                label: tr('শপ পেজ (Shop Page)', 'Shop Page'),
                                meta: tr('স্টোরফ্রন্ট প্রোডাক্ট', 'Storefront Stock'),
                                icon: <Store className="w-3.5 h-3.5" />,
                              },
                              'single-sale': {
                                label: tr('সিঙ্গেল সেল (POS ও লিস্ট)', 'Single Sale (Group)'),
                                meta: tr('গ্রুপ মেনু', 'Menu Group'),
                                icon: <ShoppingBag className="w-3.5 h-3.5" />,
                              },
                              wholesale: {
                                label: tr('হোলসেল (সেল, অর্ডার ও টেবিল)', 'Wholesale (Group)'),
                                meta: tr('গ্রুপ মেনু', 'Menu Group'),
                                icon: <Users className="w-3.5 h-3.5" />,
                              },
                              'sale-quotation': {
                                label: tr('সেল কোটেশন (কোটেশন ও লিস্ট)', 'Sale Quotation (Group)'),
                                meta: tr('গ্রুপ মেনু', 'Menu Group'),
                                icon: <ClipboardList className="w-3.5 h-3.5" />,
                              },
                              supplier: {
                                label: tr('সাপ্লায়ার (ক্রয়, টেবিল ও পণ্য)', 'Suppliers (Group)'),
                                meta: tr('গ্রুপ মেনু', 'Menu Group'),
                                icon: <Truck className="w-3.5 h-3.5" />,
                              },
                              reports: {
                                label: tr('হিসাব ও রিপোর্ট', 'Reports & Orders (Group)'),
                                meta: tr('গ্রুপ মেনু', 'Menu Group'),
                                icon: <BarChart3 className="w-3.5 h-3.5" />,
                              },
                              staff: {
                                label: tr('স্টাফ ম্যানেজমেন্ট', 'Staff Management'),
                                meta: tr('শুধুমাত্র অ্যাডমিন', 'Admin Only'),
                                icon: <UserPlus className="w-3.5 h-3.5" />,
                              },
                              expenses: {
                                label: tr('দোকান খরচ', 'Shop Expenses'),
                                meta: tr('দৈনিক খরচ', 'Daily Expenses'),
                                icon: <Wallet className="w-3.5 h-3.5" />,
                              },
                              invoices: {
                                label: tr('ইনভয়েস সমূহ', 'Invoices'),
                                meta: tr('ক্যাশ মেমো', 'Cash Memos'),
                                icon: <FileSpreadsheet className="w-3.5 h-3.5" />,
                              },
                              'customize-studio': {
                                label: 'Customize Studio',
                                meta: tr('শুধুমাত্র অ্যাডমিন · গ্রুপ', 'Admin Only · Group'),
                                icon: <Palette className="w-3.5 h-3.5" />,
                              },
                              ledger: {
                                label: tr('লেজার বুক', 'General Ledger'),
                                meta: tr('হিসাবের খাতা', 'Accounting'),
                                icon: <BookOpen className="w-3.5 h-3.5" />,
                              },
                              profile: {
                                label: tr('প্রোফাইল', 'Profile'),
                                meta: tr('অ্যাকাউন্ট', 'Account'),
                                icon: <User className="w-3.5 h-3.5" />,
                              },
                              settings: {
                                label: tr('সেটিংস', 'Settings'),
                                meta: tr('শুধুমাত্র অ্যাডমিন', 'Admin Only'),
                                icon: <Settings className="w-3.5 h-3.5" />,
                              },
                            };
                            const meta = metaMap[itemId];
                            const isDragged = draggedMenuId === itemId;
                            const isDragOver =
                              dragOverMenuId === itemId && draggedMenuId !== itemId;

                            return (
                              <div
                                key={itemId}
                                draggable={!savingSidebarOrder}
                                onDragStart={(e) => {
                                  setDraggedMenuId(itemId);
                                  e.dataTransfer.effectAllowed = 'move';
                                  e.dataTransfer.setData('text/plain', itemId);
                                }}
                                onDragOver={(e) => {
                                  e.preventDefault();
                                  e.dataTransfer.dropEffect = 'move';
                                  if (dragOverMenuId !== itemId) {
                                    setDragOverMenuId(itemId);
                                  }
                                }}
                                onDragLeave={() => {
                                  if (dragOverMenuId === itemId) {
                                    setDragOverMenuId(null);
                                  }
                                }}
                                onDrop={(e) => {
                                  e.preventDefault();
                                  handleDropSidebarMenuItem(itemId);
                                }}
                                onDragEnd={() => {
                                  setDraggedMenuId(null);
                                  setDragOverMenuId(null);
                                }}
                                className={`flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl border transition-all select-none ${
                                  isDragged
                                    ? 'opacity-50 bg-[#EEF0FF]/60 border-[#4F46E5]'
                                    : isDragOver
                                      ? 'bg-[#EEF0FF] border-[#4F46E5] ring-2 ring-[#4F46E5]/20'
                                      : 'bg-zinc-50/90 hover:bg-white border-zinc-200/90'
                                } cursor-grab active:cursor-grabbing`}
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <span
                                    aria-hidden="true"
                                    className="text-zinc-400 hover:text-[#4F46E5] shrink-0"
                                  >
                                    <GripVertical className="w-3.5 h-3.5" />
                                  </span>
                                  <span className="font-mono text-[10px] font-bold bg-[#4F46E5] text-white px-1.5 py-0.5 rounded-md tabular-nums shrink-0">
                                    {String(idx + 1).padStart(2, '0')}
                                  </span>
                                  <span className="w-7 h-7 rounded-lg bg-white border border-zinc-200 text-[#4F46E5] flex items-center justify-center shrink-0">
                                    {meta.icon}
                                  </span>
                                  <div className="min-w-0">
                                    <p className="text-xs font-semibold text-zinc-900 truncate">
                                      {meta.label}
                                    </p>
                                    <p className="text-[10px] text-zinc-500 truncate">{meta.meta}</p>
                                  </div>
                                </div>

                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    disabled={idx === 0 || savingSidebarOrder}
                                    onClick={() => handleMoveSidebarMenuStep(idx, -1)}
                                    title={tr('ওপরে তুলুন', 'Move Up')}
                                    aria-label={tr('ওপরে তুলুন', 'Move Up')}
                                    className="w-7 h-7 rounded-lg border border-zinc-200 bg-white hover:bg-[#EEF0FF] hover:border-[#4F46E5]/30 hover:text-[#4F46E5] text-zinc-600 disabled:opacity-35 flex items-center justify-center cursor-pointer transition-colors"
                                  >
                                    <ArrowUp className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={
                                      idx === draftSidebarOrder.length - 1 || savingSidebarOrder
                                    }
                                    onClick={() => handleMoveSidebarMenuStep(idx, 1)}
                                    title={tr('নিচে নামান', 'Move Down')}
                                    aria-label={tr('নিচে নামান', 'Move Down')}
                                    className="w-7 h-7 rounded-lg border border-zinc-200 bg-white hover:bg-[#EEF0FF] hover:border-[#4F46E5]/30 hover:text-[#4F46E5] text-zinc-600 disabled:opacity-35 flex items-center justify-center cursor-pointer transition-colors"
                                  >
                                    <ArrowDown className="w-3 h-3" />
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* RIGHT COLUMN: Sticky Live Memo & Header Preview */}
                <div className="xl:col-span-4 xl:sticky xl:top-6">
                  <div className="bg-white border border-zinc-200/90 rounded-2xl p-4 sm:p-5 shadow-xs space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <div
                        onClick={() => toggleSettingsSection('livePreview')}
                        className="min-w-0 flex-1 cursor-pointer"
                      >
                        <h2 className="font-display text-base font-bold text-zinc-900 truncate">
                          {tr('লাইভ প্রিভিউ (মেমো ও হেডার)', 'Live Branding Preview')}
                        </h2>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="inline-flex items-center gap-1.5 text-[10px] font-bold tracking-wide px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                          <span>LIVE SYNC</span>
                        </span>

                        <button
                          type="button"
                          onClick={() => toggleSettingsSection('livePreview')}
                          aria-expanded={!settingsCollapsed.livePreview}
                          title={
                            settingsCollapsed.livePreview
                              ? tr('সেকশন খুলুন', 'Expand section')
                              : tr('সেকশন ভাঁজ করুন', 'Fold section')
                          }
                          aria-label={
                            settingsCollapsed.livePreview
                              ? tr('সেকশন খুলুন', 'Expand section')
                              : tr('সেকশন ভাঁজ করুন', 'Fold section')
                          }
                          className="w-8 h-8 rounded-xl border border-zinc-200 bg-zinc-50 hover:bg-[#EEF0FF] hover:border-[#4F46E5]/30 hover:text-[#4F46E5] text-zinc-600 flex items-center justify-center cursor-pointer transition-colors shrink-0"
                        >
                          <ChevronDown
                            className={`w-4 h-4 transition-transform duration-200 ${
                              settingsCollapsed.livePreview ? '' : 'rotate-180'
                            }`}
                          />
                        </button>
                      </div>
                    </div>

                    {!settingsCollapsed.livePreview && (
                      <div className="rounded-2xl bg-gradient-to-b from-[#3A4252] via-[#313846] to-[#262C38] p-4 sm:p-6 pt-7 flex flex-col items-center justify-center shadow-inner">
                        {/* Metallic Clipboard Clip */}
                        <div className="relative z-10 flex flex-col items-center -mb-2.5">
                          <div className="w-5 h-3.5 rounded-t-full border-2 border-zinc-300 bg-zinc-400/30 flex items-center justify-center">
                            <span className="w-1.5 h-1.5 rounded-full bg-zinc-200" />
                          </div>
                          <div className="w-16 h-3 rounded-md bg-gradient-to-b from-zinc-200 via-zinc-300 to-zinc-400 shadow-md border border-zinc-400/60" />
                        </div>

                        {/* Thermal / Cash Memo Paper Preview */}
                        <div className="w-full max-w-[310px] bg-white text-zinc-900 rounded-t-sm shadow-2xl px-5 pt-6 pb-5 relative">
                          <div className="text-center space-y-1 border-b border-dashed border-zinc-200 pb-3.5">
                            {cfgLogoUrl && (
                              <img
                                src={cfgLogoUrl}
                                alt={cfgShopName || 'Shop'}
                                className="w-12 h-12 mx-auto rounded-lg object-contain border border-zinc-100 bg-white mb-1.5"
                              />
                            )}
                            <h3 className="font-display text-lg font-extrabold tracking-tight text-zinc-950 uppercase break-words">
                              {cfgShopName || 'LM SHOES'}
                            </h3>
                            {cfgTagline && (
                              <p className="text-[11px] font-medium text-zinc-500">
                                {cfgTagline}
                              </p>
                            )}
                            {cfgProprietorName && (
                              <p className="text-[11px] font-semibold text-zinc-700">
                                {tr('প্রোপ্রাইটর:', 'Prop:')} {cfgProprietorName}
                              </p>
                            )}
                          </div>

                          <div className="py-3 text-center space-y-0.5 text-[11px] text-zinc-600 border-b border-dashed border-zinc-200">
                            {cfgAddress && <p className="leading-snug">{cfgAddress}</p>}
                            {cfgPhone && <p className="font-mono text-[11px]">{cfgPhone}</p>}
                            {cfgEmail && <p className="truncate">{cfgEmail}</p>}
                            {cfgWebsite && (
                              <p className="text-[#4F46E5] truncate text-[10px]">{cfgWebsite}</p>
                            )}
                          </div>

                          {/* Sample Receipt Rows */}
                          <div className="py-3.5 space-y-2.5 text-[11px]">
                            <div className="flex items-center justify-between font-semibold text-zinc-800">
                              <span>{tr('সাব-টোটাল', 'Sub-total')}</span>
                              <span className="h-2 w-12 rounded-full bg-zinc-200" />
                            </div>
                            <div className="flex items-center justify-between font-semibold text-zinc-700 pb-2 border-b border-zinc-100">
                              <span>{tr('বকেয়া / ডিউ', 'Sub-total due')}</span>
                              <span className="h-2 w-10 rounded-full bg-zinc-200" />
                            </div>

                            <div className="space-y-2 py-1">
                              {[
                                { w1: 'w-20', w2: 'w-8' },
                                { w1: 'w-24', w2: 'w-10' },
                                { w1: 'w-16', w2: 'w-9' },
                              ].map((row, i) => (
                                <div key={i} className="flex items-center justify-between gap-2">
                                  <span className={`h-2 ${row.w1} rounded-full bg-zinc-200/80`} />
                                  <span className="h-2 w-5 rounded-full bg-zinc-200/70" />
                                  <span className={`h-2 ${row.w2} rounded-full bg-zinc-200/90`} />
                                </div>
                              ))}
                            </div>

                            <div className="pt-2 border-t border-dashed border-zinc-200 space-y-1.5">
                              <div className="flex items-center justify-between text-zinc-700 font-semibold">
                                <span>{tr('মোট', 'Subtotal')}</span>
                                <span className="h-2 w-12 rounded-full bg-zinc-200" />
                              </div>
                              <div className="flex items-center justify-between text-zinc-900 font-bold">
                                <span>{tr('সর্বমোট বিল', 'Total')}</span>
                                <span className="h-2.5 w-14 rounded-full bg-zinc-300" />
                              </div>
                            </div>
                          </div>

                          {/* Crisp Barcode Strip */}
                          <div className="pt-2 pb-1 flex flex-col items-center gap-2 border-t border-dashed border-zinc-200">
                            <div
                              aria-hidden="true"
                              className="h-8 w-44 flex items-stretch justify-between px-1 pt-2 opacity-85"
                            >
                              {[
                                2, 1, 3, 1, 2, 2, 1, 3, 1, 1, 2, 3, 1, 2, 1, 1, 3, 2, 1, 2, 1, 3,
                                1, 2, 1, 2, 3, 1, 2,
                              ].map((w, bi) => (
                                <span
                                  key={bi}
                                  style={{ width: `${w}px` }}
                                  className="bg-zinc-900 rounded-[0.5px]"
                                />
                              ))}
                            </div>
                            <p className="text-[10px] text-center text-zinc-500 leading-relaxed px-2">
                              {cfgMemoFooterNote ||
                                tr(
                                  'আমাদের সাথে কেনাকাটার জন্য ধন্যবাদ।',
                                  'This is a computer-generated official memo. Thank you for your business.'
                                )}
                            </p>
                          </div>

                          {/* Serrated Receipt Bottom Edge */}
                          <div
                            aria-hidden="true"
                            className="absolute left-0 right-0 -bottom-2 h-2 overflow-hidden flex"
                          >
                            {Array.from({ length: 24 }).map((_, ti) => (
                              <span
                                key={ti}
                                className="flex-1 h-2 bg-white"
                                style={{
                                  clipPath: 'polygon(0 0, 50% 100%, 100% 0)',
                                }}
                              />
                            ))}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ================= 14. CUSTOMIZE STUDIO: INVOICE & BUSINESS CARD ================= */}
          {section === 'invoice-studio' && canAccessSection('invoice-studio') && (
            <InvoiceStudioView onNotify={showToastMsg} onError={setError} />
          )}

          {section === 'business-card-studio' && canAccessSection('business-card-studio') && (
            <BusinessCardStudioView
              staffList={staffList}
              initialStaffId={selectedBusinessCardStaffId}
              onStaffRefresh={loadAllAdmin}
              onOpenStaffSection={() => selectSection('staff')}
              onNotify={showToastMsg}
              onError={setError}
            />
          )}

          {section === 'event-calendar' && canAccessSection('event-calendar') && (
            <EventCalendarView
              events={adminEvents}
              canDelete={canDelete}
              onRefreshEvents={() => loadAllAdmin(true)}
              onNotify={showToastMsg}
            />
          )}
        </main>
      </div>

      {/* MODAL: ADJUST STOCK */}
      {adjustRow && canManageAllOps && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleAdjustStock}
            className="bg-white w-full max-w-md rounded-2xl border border-zinc-200 p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold">
                {tr('স্টক আপডেট', 'Adjust Stock')} · {adjustRow.sku}
              </h3>
              <button
                type="button"
                onClick={() => setAdjustRow(null)}
                className="p-1 text-zinc-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-zinc-500">
              {adjustRow.productTitle}
              {!isUnsizedValue(adjustRow.size)
                ? ` (${tr('সাইজ', 'Size')} ${adjustRow.size})`
                : ''}{' '}
              · {tr('বর্তমান স্টক:', 'Current stock:')}{' '}
              <strong>{adjustRow.stockQty}</strong>
            </p>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                {tr('পরিমাণ পরিবর্তন (+ যোগ করতে, - কমাতে)', 'Quantity change (+ to add, - to deduct)')}
              </label>
              <input
                type="number"
                required
                value={adjustDelta === 0 ? '' : adjustDelta}
                placeholder="0"
                onChange={(e) => setAdjustDelta(parseInt(e.target.value || '0', 10))}
                className="w-full px-3.5 py-2 text-sm font-mono border border-zinc-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                {tr('নোট / কারণ', 'Note / Reason')}
              </label>
              <input
                type="text"
                required
                value={adjustNote}
                onChange={(e) => setAdjustNote(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-zinc-200 rounded-xl"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 text-sm font-semibold text-white bg-[#4F46E5] rounded-xl cursor-pointer"
            >
              {tr('স্টক সেভ করুন', 'Save Stock')}
            </button>
          </form>
        </div>
      )}

      {/* MODAL: CUSTOM INVENTORY DELETE CONFIRMATION */}
      {deleteInventoryTarget && canDelete && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white w-full max-w-md rounded-2xl border border-zinc-200 shadow-2xl overflow-hidden">
            <div className="p-6 space-y-4">
              <div className="flex items-start gap-3.5">
                <div className="w-11 h-11 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="font-display text-lg font-bold text-zinc-900">
                    {tr('পণ্য ডিলিট নিশ্চিতকরণ', 'Confirm Product Delete')}
                  </h3>
                  <p className="text-xs text-zinc-500 mt-1 leading-relaxed">
                    {tr(
                      'আপনি কি নিশ্চিতভাবে এই পণ্যটি ইনভেন্টরি তালিকা থেকে মুছে ফেলতে চান? ডিলিট করলে এটি আর স্টক বা বিক্রয়ের তালিকায় থাকবে না।',
                      'Are you sure you want to delete this product from the inventory list? Once deleted, it will be removed from stock and sales screens.'
                    )}
                  </p>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200 space-y-1">
                <p className="text-sm font-bold text-zinc-900 truncate">
                  {deleteInventoryTarget.productTitle}
                </p>
                <p className="text-xs font-mono text-zinc-600">
                  SKU: {deleteInventoryTarget.sku}
                  {!isUnsizedValue(deleteInventoryTarget.size)
                    ? ` · ${tr('সাইজ', 'Size')}: ${deleteInventoryTarget.size}`
                    : ''}{' '}
                  · {deleteInventoryTarget.color}
                </p>
                <p className="text-xs text-zinc-500">
                  {tr('বর্তমান স্টক:', 'Current Stock:')}{' '}
                  <strong className="font-mono text-zinc-800">
                    {deleteInventoryTarget.availableQty} {tr('জোড়া', 'pairs')}
                  </strong>
                </p>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={deletingInventory}
                  onClick={() => setDeleteInventoryTarget(null)}
                  className="min-h-[42px] px-4 py-2 text-xs font-semibold text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-xl cursor-pointer transition-colors"
                >
                  {tr('বাতিল (Cancel)', 'Cancel')}
                </button>
                <button
                  type="button"
                  disabled={deletingInventory}
                  onClick={handleDeleteInventoryConfirm}
                  className="min-h-[42px] inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-60 rounded-xl cursor-pointer transition-colors shadow-xs"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>
                    {deletingInventory
                      ? tr('ডিলিট হচ্ছে...', 'Deleting...')
                      : tr('OK, ডিলিট করুন', 'OK, Delete')}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: ADD WHOLESALE PARTNER */}
      {showAddPartner && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreatePartner}
            className="bg-white w-full max-w-md rounded-2xl border border-zinc-200 p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold">
                {tr('নতুন হোলসেল পার্টনার যোগ করুন', 'Add New Wholesale Partner')}
              </h3>
              <button
                type="button"
                onClick={() => setShowAddPartner(false)}
                className="p-1 text-zinc-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">{tr('নাম', 'Name')}</label>
              <input
                type="text"
                required
                value={partnerName}
                onChange={(e) => setPartnerName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-zinc-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">{tr('দোকান / কোম্পানি', 'Shop / Company')}</label>
              <input
                type="text"
                required
                value={partnerCompany}
                onChange={(e) => setPartnerCompany(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-zinc-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">{tr('মোবাইল', 'Mobile')}</label>
              <input
                type="tel"
                required
                value={partnerPhone}
                onChange={(e) => setPartnerPhone(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-zinc-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">{tr('ঠিকানা', 'Address')}</label>
              <input
                type="text"
                required
                value={partnerAddress}
                onChange={(e) => setPartnerAddress(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-zinc-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">{tr('ডিসকাউন্ট (%)', 'Discount (%)')}</label>
              <input
                type="number"
                min={0}
                max={50}
                value={partnerDiscount === 0 ? '' : partnerDiscount}
                placeholder="0"
                onChange={(e) => setPartnerDiscount(Number(e.target.value || 0))}
                className="w-full px-3 py-2 text-sm font-mono border border-zinc-200 rounded-xl"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 text-sm font-semibold text-white bg-[#4F46E5] rounded-xl cursor-pointer"
            >
              {tr('পার্টনার যুক্ত করুন', 'Add Partner')}
            </button>
          </form>
        </div>
      )}

      {/* MODAL: DUE COLLECTION */}
      {dueOrder && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleCollectDue}
            className="bg-white w-full max-w-md rounded-2xl border border-zinc-200 p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold">
                {tr('বকেয়া আদায়', 'Collect Due')} · {dueOrder.customerName}
              </h3>
              <button
                type="button"
                onClick={() => setDueOrder(null)}
                className="p-1 text-zinc-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-zinc-500">
              {tr('অর্ডার', 'Order')} {dueOrder.orderNumber} · {tr('বাকি বকেয়া:', 'Remaining due:')}{' '}
              <strong className="text-rose-600">
                {formatBDT(dueOrder.dueAmount)}
              </strong>
            </p>
            <div>
              <label className="block text-xs font-medium mb-1">
                {tr('আদায়কৃত টাকার পরিমাণ (৳)', 'Collected Amount (৳)')}
              </label>
              <input
                type="number"
                min={1}
                max={dueOrder.dueAmount}
                required
                value={duePayAmount === 0 ? '' : duePayAmount}
                placeholder="0"
                onChange={(e) => setDuePayAmount(Number(e.target.value || 0))}
                className="w-full px-3 py-2 text-sm font-mono border border-zinc-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">{tr('মাধ্যম', 'Method')}</label>
              <select
                value={duePayMethod}
                onChange={(e) => setDuePayMethod(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-zinc-200 rounded-xl bg-white"
              >
                <option value="Cash">{tr('ক্যাশ', 'Cash')}</option>
                <option value="bKash">bKash</option>
                <option value="Bank">{tr('ব্যাংক', 'Bank')}</option>
              </select>
            </div>
            <button
              type="submit"
              className="w-full py-2.5 text-sm font-semibold text-white bg-emerald-600 rounded-xl cursor-pointer"
            >
              {tr('বকেয়া আদায় সেভ করুন', 'Save Due Payment')}
            </button>
          </form>
        </div>
      )}

      {/* MODAL: WHOLESALER BULK DUE COLLECTION */}
      {wsBulkDueOpen && selectedWholesalerDetail && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => {
            if (!wsBulkDueSubmitting) setWsBulkDueOpen(false);
          }}
        >
          <form
            onSubmit={handleCollectWholesalerBulkDue}
            onClick={(e) => e.stopPropagation()}
            className="bg-white w-full max-w-md rounded-2xl border border-zinc-200 p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div className="min-w-0">
                <h3 className="font-display text-lg font-bold text-zinc-900 truncate">
                  {tr('এককালীন বকেয়া আদায়', 'Collect Full / Partial Due')}
                </h3>
                <p className="text-xs text-zinc-500 truncate">
                  {selectedWholesalerDetail.name}
                  {selectedWholesalerDetail.phone ? ` · ${selectedWholesalerDetail.phone}` : ''}
                </p>
              </div>
              <button
                type="button"
                disabled={wsBulkDueSubmitting}
                onClick={() => setWsBulkDueOpen(false)}
                className="p-1 text-zinc-500 hover:text-zinc-900 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-between">
              <span className="text-xs font-medium text-rose-800">
                {tr('সর্বমোট বাকি বকেয়া:', 'Total Remaining Due:')}
              </span>
              <span className="font-mono text-base font-bold text-rose-700 tabular-nums">
                {formatBDT(selectedWholesalerDetail.dueAmount)}
              </span>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-medium text-zinc-700">
                  {tr('আদায়কৃত টাকার পরিমাণ (৳)', 'Amount to Collect (৳)')}
                </label>
                <button
                  type="button"
                  onClick={() => setWsBulkDueAmount(String(selectedWholesalerDetail.dueAmount))}
                  className="text-[11px] font-semibold text-[#4F46E5] hover:underline cursor-pointer"
                >
                  {tr('সম্পূর্ণ বকেয়া দিন', 'Fill Full Due')}
                </button>
              </div>
              <input
                type="number"
                min={1}
                max={selectedWholesalerDetail.dueAmount}
                required
                value={wsBulkDueAmount}
                onChange={(e) => setWsBulkDueAmount(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm font-mono font-bold border border-zinc-200 rounded-xl focus:outline-none focus:border-[#4F46E5]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                {tr('পেমেন্ট মাধ্যম', 'Payment Method')}
              </label>
              <select
                value={wsBulkDueMethod}
                onChange={(e) => setWsBulkDueMethod(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-zinc-200 rounded-xl bg-white"
              >
                <option value="Cash">{tr('নগদ (Cash)', 'Cash')}</option>
                <option value="bKash">bKash</option>
                <option value="Nagad">Nagad</option>
                <option value="Bank">{tr('ব্যাংক ট্রান্সফার', 'Bank Transfer')}</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                {tr('নোট / রেফারেন্স (ঐচ্ছিক)', 'Note / Reference (Optional)')}
              </label>
              <input
                type="text"
                value={wsBulkDueNote}
                onChange={(e) => setWsBulkDueNote(e.target.value)}
                placeholder={tr('যেমন: চেক বা রসিদ নং...', 'e.g. slip or cheque ref...')}
                className="w-full px-3.5 py-2 text-xs border border-zinc-200 rounded-xl focus:outline-none focus:border-[#4F46E5]"
              />
            </div>

            <button
              type="submit"
              disabled={wsBulkDueSubmitting}
              className="w-full min-h-[44px] py-2.5 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl cursor-pointer disabled:opacity-50"
            >
              {wsBulkDueSubmitting
                ? tr('সংরক্ষণ হচ্ছে...', 'Saving...')
                : tr('সম্পূর্ণ বকেয়া আদায় নিশ্চিত করুন', 'Confirm & Save Collection')}
            </button>
          </form>
        </div>
      )}

      {/* MODAL: WHOLESALER RETURN ORDER PICKER */}
      {wsReturnPickerOpen && selectedWholesalerDetail && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setWsReturnPickerOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white w-full max-w-lg rounded-2xl border border-zinc-200 overflow-hidden shadow-2xl flex flex-col max-h-[82vh]"
          >
            <div className="px-5 py-4 border-b border-zinc-200 flex items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-bold text-zinc-900">
                  {tr('কোন অর্ডারের পণ্য রিটার্ন রিসিভ করবেন?', 'Select Order to Receive Return')}
                </h3>
                <p className="text-xs text-zinc-500 mt-0.5">
                  {selectedWholesalerDetail.name} ·{' '}
                  {tr('একটি অর্ডার নির্বাচন করুন', 'Pick a wholesale order below')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setWsReturnPickerOpen(false)}
                className="p-1.5 text-zinc-500 hover:bg-zinc-100 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto divide-y divide-zinc-100 space-y-2">
              {selectedWholesalerDetail.orders.filter(canOrderReturn).map((o) => {
                const totalPairs = o.items.reduce((s, it) => s + it.quantity, 0);
                return (
                  <div
                    key={o.id}
                    className="pt-3 first:pt-0 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="font-mono text-xs font-bold text-zinc-900">
                        {o.memo?.memoNumber || o.orderNumber} · {formatDatePart(o.createdAt)}
                      </p>
                      <p className="text-xs text-zinc-600 truncate mt-0.5">
                        {o.items.map((it) => `${it.productTitle} × ${it.quantity}`).join(', ')}
                      </p>
                      <p className="text-[11px] font-mono text-zinc-500 mt-0.5">
                        {totalPairs} {tr('জোড়া', 'pairs')} · {tr('মোট:', 'Total:')}{' '}
                        {formatBDT(o.totalAmount)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setWsReturnPickerOpen(false);
                        openReturnModal(o);
                      }}
                      className="shrink-0 min-h-[36px] inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-xl cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      {tr('রিটার্ন রিসিভ', 'Receive Return')}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* MODAL: EDIT PENDING WEBSITE WHOLESALE ORDER */}
      {editWsOrder && (() => {
        const totalPairs = editWsItems.reduce((s, it) => s + (Number(it.quantity) || 0), 0);
        const subtotal = editWsItems.reduce(
          (s, it) => s + (Number(it.quantity) || 0) * (Number(it.unitPrice) || 0),
          0
        );
        const disc = Math.max(0, Math.min(subtotal, Math.round(Number(editWsDiscount) || 0)));
        const afterDisc = Math.max(0, subtotal - disc);
        const less = Math.max(0, Math.min(afterDisc, Math.round(Number(editWsLess) || 0)));
        const netTotal = Math.max(0, afterDisc - less);
        const paid = Math.max(0, Math.min(netTotal, Math.round(Number(editWsPaid) || 0)));
        const due = Math.max(0, netTotal - paid);

        const q = editWsProductSearch.trim().toLowerCase();
        const searchMatches = q
          ? products
              .filter(
                (p) =>
                  p.title.toLowerCase().includes(q) ||
                  p.category.toLowerCase().includes(q) ||
                  p.variants.some((v) => v.sku.toLowerCase().includes(q))
              )
              .slice(0, 8)
          : products.slice(0, 6);

        return (
          <div
            className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => !editWsSaving && setEditWsOrder(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white w-full max-w-2xl rounded-2xl border border-zinc-200 overflow-hidden shadow-2xl flex flex-col max-h-[90vh]"
            >
              <div className="px-5 py-4 border-b border-zinc-200 flex items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-base font-bold text-zinc-900">
                    {tr('হোলসেল অর্ডার এডিট করুন', 'Edit Wholesale Order')} ·{' '}
                    <span className="font-mono text-[#4F46E5]">{editWsOrder.orderNumber}</span>
                  </h3>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    {tr(
                      'পণ্য যোগ/পরিবর্তন করে আপডেট করুন এবং কনফার্ম করলে হোলসেল সেল লিস্টে যুক্ত হবে ও স্টক সমন্বয় হবে',
                      'Add/edit items and save, then confirm to deduct stock and add to Wholesale Sale List'
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={editWsSaving}
                  onClick={() => setEditWsOrder(null)}
                  className="p-1.5 text-zinc-500 hover:bg-zinc-100 rounded-lg cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 overflow-y-auto space-y-4">
                {/* Buyer Details */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-500 mb-1">
                      {tr('হোলসেলারের নাম', 'Wholesaler Name')}
                    </label>
                    <input
                      type="text"
                      value={editWsCustomerName}
                      onChange={(e) => setEditWsCustomerName(e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-zinc-200 rounded-xl focus:outline-none focus:border-[#4F46E5]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-500 mb-1">
                      {tr('মোবাইল নম্বর', 'Phone')}
                    </label>
                    <input
                      type="text"
                      value={editWsCustomerPhone}
                      onChange={(e) => setEditWsCustomerPhone(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-mono border border-zinc-200 rounded-xl focus:outline-none focus:border-[#4F46E5]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-500 mb-1">
                      {tr('ঠিকানা', 'Address')}
                    </label>
                    <input
                      type="text"
                      value={editWsAddress}
                      onChange={(e) => setEditWsAddress(e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-zinc-200 rounded-xl focus:outline-none focus:border-[#4F46E5]"
                    />
                  </div>
                </div>

                {/* Add Product to Order */}
                <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-zinc-800">
                      {tr('অর্ডারে নতুন পণ্য যোগ করুন', 'Add Product to Order')}
                    </span>
                  </div>
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={editWsProductSearch}
                      onChange={(e) => setEditWsProductSearch(e.target.value)}
                      placeholder={tr(
                        'জুতার নাম বা SKU লিখে খুঁজুন...',
                        'Search shoe title or SKU...'
                      )}
                      className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-zinc-200 rounded-xl focus:outline-none focus:border-[#4F46E5]"
                    />
                  </div>
                  {searchMatches.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-36 overflow-y-auto">
                      {searchMatches.map((prod) => {
                        const firstVar = prod.variants[0];
                        return (
                          <button
                            key={prod.id}
                            type="button"
                            onClick={() => {
                              setEditWsItems((prev) => {
                                const idx = prev.findIndex(
                                  (item) =>
                                    item.productId === prod.id ||
                                    (firstVar && item.variantId === firstVar.id)
                                );
                                if (idx >= 0) {
                                  return prev.map((it, i) =>
                                    i === idx ? { ...it, quantity: it.quantity + 1 } : it
                                  );
                                }
                                return [
                                  ...prev,
                                  {
                                    productId: prod.id,
                                    variantId: firstVar?.id,
                                    productTitle: prod.title,
                                    sku: firstVar?.sku || '',
                                    color: firstVar?.color || '',
                                    quantity: 6,
                                    unitPrice: prod.minWholesalePrice,
                                  },
                                ];
                              });
                            }}
                            className="flex items-center justify-between gap-2 px-2.5 py-2 bg-white hover:bg-[#EEF0FF] border border-zinc-200 rounded-lg text-left cursor-pointer transition-colors"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-zinc-900 truncate">
                                {prod.title}
                              </p>
                              <p className="text-[11px] font-mono text-zinc-500">
                                {formatBDT(prod.minWholesalePrice)} · {tr('স্টক:', 'Stock:')}{' '}
                                {prod.totalAvailable}
                              </p>
                            </div>
                            <span className="shrink-0 inline-flex items-center gap-0.5 px-2 py-1 text-[11px] font-semibold text-[#4F46E5] bg-[#EEF0FF] rounded-md">
                              <Plus className="w-3 h-3" />
                              {tr('যোগ', 'Add')}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Order Items Table / List */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-zinc-800">
                      {tr('অর্ডারকৃত পণ্যসমূহ', 'Order Items')} ({editWsItems.length}{' '}
                      {tr('টি মডেল', 'models')} · {totalPairs} {tr('জোড়া', 'pairs')})
                    </span>
                  </div>
                  {editWsItems.length === 0 ? (
                    <div className="py-6 text-center text-xs text-zinc-500 border border-dashed border-zinc-200 rounded-xl">
                      {tr('উপর থেকে কমপক্ষে একটি পণ্য যোগ করুন।', 'Add at least one product above.')}
                    </div>
                  ) : (
                    <div className="divide-y divide-zinc-100 border border-zinc-200 rounded-xl overflow-hidden">
                      {editWsItems.map((it, idx) => (
                        <div
                          key={`${it.variantId || it.productId || idx}-${idx}`}
                          className="p-3 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold text-zinc-900 truncate">
                              {it.productTitle}
                            </p>
                            <p className="text-[11px] font-mono text-zinc-500">
                              {it.sku}
                              {it.color ? ` · ${it.color}` : ''}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <div className="flex items-center gap-1">
                              <span className="text-[11px] text-zinc-500">{tr('দর:', 'Rate:')}</span>
                              <input
                                type="number"
                                min={0}
                                value={it.unitPrice}
                                onChange={(e) => {
                                  const val = Math.max(0, Math.round(Number(e.target.value) || 0));
                                  setEditWsItems((prev) =>
                                    prev.map((row, i) =>
                                      i === idx ? { ...row, unitPrice: val } : row
                                    )
                                  );
                                }}
                                className="w-20 px-2 py-1 text-xs font-mono border border-zinc-200 rounded-lg text-right"
                              />
                            </div>
                            <div className="flex items-center border border-zinc-200 rounded-lg overflow-hidden">
                              <button
                                type="button"
                                onClick={() =>
                                  setEditWsItems((prev) =>
                                    prev.map((row, i) =>
                                      i === idx
                                        ? { ...row, quantity: Math.max(1, row.quantity - 1) }
                                        : row
                                    )
                                  )
                                }
                                className="px-2 py-1 text-zinc-600 hover:bg-zinc-100 cursor-pointer"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <input
                                type="number"
                                min={1}
                                value={it.quantity}
                                onChange={(e) => {
                                  const val = Math.max(1, Math.trunc(Number(e.target.value) || 1));
                                  setEditWsItems((prev) =>
                                    prev.map((row, i) =>
                                      i === idx ? { ...row, quantity: val } : row
                                    )
                                  );
                                }}
                                className="w-14 py-1 text-xs font-mono text-center border-x border-zinc-200 focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  setEditWsItems((prev) =>
                                    prev.map((row, i) =>
                                      i === idx ? { ...row, quantity: row.quantity + 1 } : row
                                    )
                                  )
                                }
                                className="px-2 py-1 text-zinc-600 hover:bg-zinc-100 cursor-pointer"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>
                            <span className="font-mono text-xs font-bold text-[#4F46E5] min-w-[72px] text-right">
                              {formatBDT(it.quantity * it.unitPrice)}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setEditWsItems((prev) => prev.filter((_, i) => i !== idx))
                              }
                              aria-label={tr('পণ্য সরান', 'Remove item')}
                              className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Amounts & Payment */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-500 mb-1">
                      {tr('ডিসকাউন্ট (৳)', 'Discount (৳)')}
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={editWsDiscount}
                      onChange={(e) => setEditWsDiscount(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-mono border border-zinc-200 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-500 mb-1">
                      {tr('লেস (৳)', 'Less (৳)')}
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={editWsLess}
                      onChange={(e) => setEditWsLess(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-mono border border-zinc-200 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-500 mb-1">
                      {tr('জমা (৳)', 'Paid (৳)')}
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={editWsPaid}
                      onChange={(e) => setEditWsPaid(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-mono border border-zinc-200 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-500 mb-1">
                      {tr('পেমেন্ট মাধ্যম', 'Method')}
                    </label>
                    <select
                      value={editWsPaymentMethod}
                      onChange={(e) => setEditWsPaymentMethod(e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-zinc-200 rounded-xl bg-white"
                    >
                      <option value="BANK_TRANSFER">Bank Transfer</option>
                      <option value="CASH">Cash</option>
                      <option value="BKASH">bKash</option>
                      <option value="NAGAD">Nagad</option>
                      <option value="COD">COD / Credit</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-zinc-500 mb-1">
                    {tr('নোট (ঐচ্ছিক)', 'Note (Optional)')}
                  </label>
                  <input
                    type="text"
                    value={editWsNote}
                    onChange={(e) => setEditWsNote(e.target.value)}
                    placeholder={tr('অর্ডার সম্পর্কিত নোট...', 'Order note...')}
                    className="w-full px-3 py-2 text-xs border border-zinc-200 rounded-xl"
                  />
                </div>

                {/* Live Summary */}
                <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                  <span>
                    {tr('সাবটোটাল:', 'Subtotal:')} <strong>{formatBDT(subtotal)}</strong>
                  </span>
                  <span>
                    {tr('সর্বমোট বিল:', 'Total:')}{' '}
                    <strong className="text-[#4F46E5]">{formatBDT(netTotal)}</strong>
                  </span>
                  <span>
                    {tr('জমা:', 'Paid:')}{' '}
                    <strong className="text-emerald-700">{formatBDT(paid)}</strong>
                  </span>
                  <span>
                    {tr('বকেয়া:', 'Due:')}{' '}
                    <strong className={due > 0 ? 'text-rose-600' : 'text-emerald-700'}>
                      {formatBDT(due)}
                    </strong>
                  </span>
                </div>
              </div>

              <div className="px-5 py-4 border-t border-zinc-200 bg-zinc-50 flex flex-col sm:flex-row items-center justify-end gap-2.5">
                <button
                  type="button"
                  disabled={editWsSaving || editWsItems.length === 0}
                  onClick={() => handleSaveEditedWsOrder(false)}
                  className="w-full sm:w-auto min-h-[42px] px-4 py-2 text-xs font-semibold text-zinc-800 bg-white hover:bg-zinc-100 border border-zinc-300 rounded-xl cursor-pointer disabled:opacity-50"
                >
                  {editWsSaving
                    ? tr('সংরক্ষণ হচ্ছে...', 'Saving...')
                    : tr('শুধু আপডেট করুন', 'Update Order')}
                </button>
                <button
                  type="button"
                  disabled={editWsSaving || editWsItems.length === 0}
                  onClick={() => handleSaveEditedWsOrder(true)}
                  className="w-full sm:w-auto min-h-[42px] inline-flex items-center justify-center gap-1.5 px-5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl cursor-pointer disabled:opacity-50"
                >
                  <Check className="w-4 h-4" />
                  {editWsSaving
                    ? tr('প্রসেস হচ্ছে...', 'Processing...')
                    : tr('আপডেট ও কনফার্ম করুন', 'Update & Confirm')}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* MODAL: MANUAL LEDGER ENTRY */}
      {showLedgerModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleAddManualLedger}
            className="bg-white w-full max-w-md rounded-2xl border border-zinc-200 p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold">
                {tr('লেজারে নতুন এন্ট্রি যোগ করুন', 'Add Manual Ledger Entry')}
              </h3>
              <button
                type="button"
                onClick={() => setShowLedgerModal(false)}
                className="p-1 text-zinc-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">{tr('ধরন', 'Type')}</label>
              <select
                value={ledgerType}
                onChange={(e) =>
                  setLedgerType(e.target.value as 'CREDIT' | 'DEBIT')
                }
                className="w-full px-3 py-2 text-sm border border-zinc-200 rounded-xl bg-white"
              >
                <option value="CREDIT">{tr('ক্রেডিট (আয় / জমা)', 'Credit (Income / Deposit)')}</option>
                <option value="DEBIT">{tr('ডেবিট (ব্যয় / খরচ)', 'Debit (Expense / Payout)')}</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">{tr('পরিমাণ (৳)', 'Amount (৳)')}</label>
              <input
                type="number"
                min={1}
                required
                value={ledgerAmount}
                placeholder="0"
                onChange={(e) => setLedgerAmount(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-zinc-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">{tr('বিবরণ', 'Description')}</label>
              <input
                type="text"
                required
                value={ledgerDesc}
                onChange={(e) => setLedgerDesc(e.target.value)}
                placeholder={tr('যেমন: ব্যাংক জমা বা সরবরাহকারী পেমেন্ট', 'e.g. Bank deposit or supplier payment')}
                className="w-full px-3 py-2 text-sm border border-zinc-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">
                {tr('ইনভয়েস / রেফারেন্স নং (ঐচ্ছিক)', 'Invoice / Reference No. (Optional)')}
              </label>
              <input
                type="text"
                value={ledgerInv}
                onChange={(e) => setLedgerInv(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-zinc-200 rounded-xl"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 text-sm font-semibold text-white bg-[#4F46E5] rounded-xl cursor-pointer"
            >
              {tr('এন্ট্রি সেভ করুন', 'Save Entry')}
            </button>
          </form>
        </div>
      )}

      {/* MODAL: SUPPLIER DUE PAYMENT */}
      {paySupplierTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleRecordSupplierPayment}
            className="bg-white w-full max-w-md rounded-2xl border border-zinc-200 p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-zinc-900">
                {tr('সাপ্লায়ার পেমেন্ট', 'Supplier Payment')} · {paySupplierTarget.name}
              </h3>
              <button
                type="button"
                onClick={() => setPaySupplierTarget(null)}
                className="p-1 text-zinc-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2 text-xs bg-zinc-50 p-3 rounded-xl">
              <div>
                <p className="text-zinc-500">{tr('মোট মূল্য', 'Total Price')}</p>
                <p className="font-mono font-bold text-zinc-900">
                  {formatBDT(paySupplierTarget.totalPrice)}
                </p>
              </div>
              <div>
                <p className="text-zinc-500">{tr('পরিশোধিত', 'Paid')}</p>
                <p className="font-mono font-bold text-emerald-700">
                  {formatBDT(paySupplierTarget.paidAmount)}
                </p>
              </div>
              <div>
                <p className="text-zinc-500">{tr('বকেয়া', 'Due')}</p>
                <p className="font-mono font-bold text-rose-600">
                  {formatBDT(paySupplierTarget.dueAmount)}
                </p>
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-medium text-zinc-700">
                  {tr('পরিশোধের পরিমাণ (৳) *', 'Payment Amount (৳) *')}
                </label>
                {paySupplierTarget.dueAmount > 0 && (
                  <button
                    type="button"
                    onClick={() => setSupPayAmount(String(paySupplierTarget.dueAmount))}
                    className="text-[11px] font-semibold text-[#4F46E5] hover:underline cursor-pointer"
                  >
                    {tr('সম্পূর্ণ বকেয়া', 'Full Due')} ({formatBDT(paySupplierTarget.dueAmount)})
                  </button>
                )}
              </div>
              <input
                type="number"
                min={1}
                required
                value={supPayAmount}
                placeholder="0"
                onChange={(e) => setSupPayAmount(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 text-sm font-mono border border-zinc-200 rounded-xl focus:outline-none focus:border-[#4F46E5]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                {tr('পেমেন্ট মাধ্যম', 'Payment Method')}
              </label>
              <select
                value={supPayMethod}
                onChange={(e) => setSupPayMethod(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 text-sm border border-zinc-200 rounded-xl bg-white"
              >
                <option value="CASH">{tr('ক্যাশ (Cash)', 'Cash')}</option>
                <option value="BKASH">bKash</option>
                <option value="NAGAD">Nagad</option>
                <option value="BANK_TRANSFER">{tr('ব্যাংক ট্রান্সফার', 'Bank Transfer')}</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                {tr('নোট / মন্তব্য (ঐচ্ছিক)', 'Note / Remarks (Optional)')}
              </label>
              <input
                type="text"
                value={supPayNote}
                onChange={(e) => setSupPayNote(e.target.value)}
                placeholder={tr('যেমন: নগদ বকেয়া পরিশোধ', 'e.g. Cash due payment')}
                className="w-full min-h-[44px] px-3.5 py-2 text-sm border border-zinc-200 rounded-xl focus:outline-none focus:border-[#4F46E5]"
              />
            </div>
            <button
              type="submit"
              disabled={supPaySubmitting}
              className="w-full min-h-[44px] py-2.5 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl disabled:opacity-50 cursor-pointer"
            >
              {supPaySubmitting ? tr('সংরক্ষণ হচ্ছে...', 'Saving...') : tr('পরিশোধ সেভ করুন', 'Save Payment')}
            </button>
          </form>
        </div>
      )}

      {/* MODAL: SUPPLIER PURCHASE RETURN */}
      {supplierReturnBatch && (() => {
        const returnableEntries = supplierReturnBatch.batch.items.filter(
          (it) => it.id > 0
        );
        const totalSelectedPairs = returnableEntries.reduce(
          (s, it) => s + Math.max(0, supplierReturnQtys[it.id] || 0),
          0
        );
        const totalReturnCredit = returnableEntries.reduce(
          (s, it) => s + Math.max(0, supplierReturnQtys[it.id] || 0) * it.unitCost,
          0
        );

        return (
          <div
            className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-4"
            onClick={() => setSupplierReturnBatch(null)}
          >
            <form
              onSubmit={handleSubmitSupplierReturn}
              onClick={(e) => e.stopPropagation()}
              className="bg-white w-full max-w-2xl max-h-[90vh] rounded-2xl border border-zinc-200 shadow-2xl flex flex-col overflow-hidden"
            >
              <div className="px-5 py-4 border-b border-zinc-200 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="font-display text-base sm:text-lg font-bold text-zinc-900 flex items-center gap-2">
                    <RotateCcw className="w-4 h-4 text-rose-600 shrink-0" />
                    {tr('সাপ্লায়ারকে পণ্য রিটার্ন', 'Return Purchased Products')} ·{' '}
                    <span className="font-mono">{supplierReturnBatch.batch.memoNo}</span>
                  </h3>
                  <p className="text-xs text-zinc-500 mt-0.5 truncate">
                    {supplierReturnBatch.supplierName} ·{' '}
                    {new Date(supplierReturnBatch.batch.purchasedAt).toLocaleDateString(
                      'en-GB'
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSupplierReturnBatch(null)}
                  className="w-9 h-9 inline-flex items-center justify-center rounded-xl text-zinc-500 hover:bg-zinc-100 cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-zinc-700">
                    {tr(
                      'যে পণ্য ও পরিমাণ সাপ্লায়ারকে ফেরত দেবেন তা নির্বাচন করুন:',
                      'Select products & quantities to return to supplier:'
                    )}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      const next: Record<number, number> = {};
                      for (const it of returnableEntries) {
                        next[it.id] = Math.max(
                          0,
                          Math.min(it.netQty, it.availableStock)
                        );
                      }
                      setSupplierReturnQtys(next);
                    }}
                    className="text-xs font-semibold text-[#4F46E5] hover:underline cursor-pointer"
                  >
                    {tr('সবগুলো নির্বাচন করুন', 'Select Max Returnable')}
                  </button>
                </div>

                <div className="space-y-3">
                  {supplierReturnBatch.batch.items.map((it) => {
                    const maxReturnable =
                      it.id > 0
                        ? Math.max(0, Math.min(it.netQty, it.availableStock))
                        : 0;
                    const qty = Math.max(0, supplierReturnQtys[it.id] || 0);

                    return (
                      <div
                        key={it.id}
                        className="p-3.5 rounded-xl border border-zinc-200 bg-zinc-50/70 space-y-2.5"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-zinc-900">
                              {it.productTitle}
                            </p>
                            <p className="text-xs font-mono text-zinc-500">
                              {it.sku}
                              {!isUnsizedValue(it.size)
                                ? ` · ${tr('সাইজ', 'Size')} ${it.size}`
                                : ''}{' '}
                              · {formatBDT(it.unitCost)} × {it.netQty}{' '}
                              {tr('জোড়া', 'pairs')}
                              {it.returnedQty > 0 && (
                                <span className="text-rose-600 ml-2">
                                  ({tr('আগে রিটার্ন:', 'Prior return:')} {it.returnedQty})
                                </span>
                              )}
                            </p>
                          </div>
                          <span className="text-xs font-mono text-zinc-600 shrink-0">
                            {tr('ফেরতযোগ্য:', 'Returnable:')}{' '}
                            <strong className="text-zinc-900">{maxReturnable}</strong>
                          </span>
                        </div>

                        {it.id <= 0 ? (
                          <p className="text-[11px] text-zinc-500">
                            {tr(
                              'পুরোনো ওপেনিং স্টক — ইনভেন্টরি লিস্ট থেকে স্টক সমন্বয় করুন।',
                              'Legacy opening stock — adjust from Inventory List.'
                            )}
                          </p>
                        ) : maxReturnable > 0 ? (
                          <div className="flex items-center justify-between gap-3">
                            <div className="inline-flex items-center border border-zinc-200 rounded-lg bg-white overflow-hidden">
                              <button
                                type="button"
                                disabled={qty <= 0}
                                onClick={() =>
                                  setSupplierReturnQtys((prev) => ({
                                    ...prev,
                                    [it.id]: Math.max(0, qty - 1),
                                  }))
                                }
                                className="w-8 h-8 flex items-center justify-center text-zinc-600 hover:bg-zinc-100 disabled:opacity-40 cursor-pointer"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <input
                                type="number"
                                min={0}
                                max={maxReturnable}
                                value={qty === 0 ? '' : qty}
                                placeholder="0"
                                onChange={(e) => {
                                  const val = Math.max(
                                    0,
                                    Math.min(
                                      maxReturnable,
                                      parseInt(e.target.value || '0', 10) || 0
                                    )
                                  );
                                  setSupplierReturnQtys((prev) => ({
                                    ...prev,
                                    [it.id]: val,
                                  }));
                                }}
                                className="w-16 h-8 text-center font-mono text-xs font-bold border-x border-zinc-200 focus:outline-none"
                              />
                              <button
                                type="button"
                                disabled={qty >= maxReturnable}
                                onClick={() =>
                                  setSupplierReturnQtys((prev) => ({
                                    ...prev,
                                    [it.id]: Math.min(maxReturnable, qty + 1),
                                  }))
                                }
                                className="w-8 h-8 flex items-center justify-center text-zinc-600 hover:bg-zinc-100 disabled:opacity-40 cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <span className="font-mono text-xs font-bold text-[#4F46E5]">
                              {formatBDT(qty * it.unitCost)}
                            </span>
                          </div>
                        ) : (
                          <p className="text-xs font-medium text-zinc-500">
                            {tr(
                              'গুদামে ফেরতযোগ্য স্টক বাকি নেই বা সম্পূর্ণ রিটার্ন হয়েছে।',
                              'No warehouse stock left to return.'
                            )}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    {tr('রিটার্নের কারণ / নোট (ঐচ্ছিক)', 'Return Reason / Note (Optional)')}
                  </label>
                  <input
                    type="text"
                    value={supplierReturnNote}
                    onChange={(e) => setSupplierReturnNote(e.target.value)}
                    placeholder={tr(
                      'যেমন: পণ্যে ত্রুটি / মডেল পরিবর্তন',
                      'e.g. Defect / model exchange'
                    )}
                    className="w-full min-h-[42px] px-3.5 py-2 text-sm border border-zinc-200 rounded-xl focus:outline-none focus:border-[#4F46E5]"
                  />
                </div>
              </div>

              <div className="px-5 py-4 border-t border-zinc-200 bg-zinc-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-xs text-zinc-600 space-y-0.5">
                  <p>
                    {tr('মোট রিটার্ন:', 'Returning:')}{' '}
                    <strong className="font-mono text-zinc-900">
                      {totalSelectedPairs} {tr('জোড়া', 'pairs')}
                    </strong>{' '}
                    · {tr('সাপ্লায়ার হিসাব থেকে বাদ:', 'Balance Credit:')}{' '}
                    <strong className="font-mono text-rose-600">
                      {formatBDT(totalReturnCredit)}
                    </strong>
                  </p>
                  <p className="text-[11px] text-zinc-500">
                    {tr(
                      'ইনভেন্টরি স্টক ও সাপ্লায়ার বকেয়া স্বয়ংক্রিয়ভাবে আপডেট হবে।',
                      'Inventory stock and supplier payable due will adjust automatically.'
                    )}
                  </p>
                </div>
                <button
                  type="submit"
                  disabled={supplierReturnSubmitting || totalSelectedPairs === 0}
                  className="min-h-[44px] px-5 py-2.5 text-sm font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-xl disabled:opacity-50 cursor-pointer shrink-0"
                >
                  {supplierReturnSubmitting
                    ? tr('প্রসেস হচ্ছে...', 'Processing...')
                    : tr('রিটার্ন কনফার্ম করুন', 'Confirm Supplier Return')}
                </button>
              </div>
            </form>
          </div>
        );
      })()}

      {/* MODAL: PROCESS PRODUCT RETURN */}
      {returnOrder && (() => {
        const maxRefundable = Math.max(
          0,
          returnOrder.paidAmount - (returnOrder.refundedAmount || 0)
        );
        const totalSelectedQty = returnOrder.items.reduce(
          (s, it) => s + (returnDrafts[it.id]?.quantity || 0),
          0
        );
        const resellablePreview = returnOrder.items.reduce((s, it) => {
          const d = returnDrafts[it.id];
          return s + (d && d.condition === 'RESELLABLE' ? d.quantity : 0);
        }, 0);
        const damagedPreview = returnOrder.items.reduce((s, it) => {
          const d = returnDrafts[it.id];
          return s + (d && d.condition === 'DAMAGED' ? d.quantity : 0);
        }, 0);

        return (
          <div
            className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-4"
            onClick={() => setReturnOrder(null)}
          >
            <form
              onSubmit={handleProcessReturn}
              onClick={(e) => e.stopPropagation()}
              className="bg-white dark:bg-zinc-900 w-full max-w-2xl max-h-[90vh] rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-2xl flex flex-col overflow-hidden"
            >
              <div className="px-5 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="font-display text-base sm:text-lg font-bold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
                    <RotateCcw className="w-4 h-4 text-rose-600 shrink-0" />
                    {tr('প্রোডাক্ট রিটার্ন প্রসেস', 'Process Product Return')} ·{' '}
                    <span className="font-mono">{returnOrder.orderNumber}</span>
                  </h3>
                  <p className="text-xs text-zinc-500 mt-0.5 truncate">
                    {returnOrder.customerName} · {returnOrder.customerPhone} ·{' '}
                    {tr('মোট:', 'Total:')} {formatBDT(returnOrder.totalAmount)} ·{' '}
                    {tr('পরিশোধিত:', 'Paid:')} {formatBDT(returnOrder.paidAmount)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setReturnOrder(null)}
                  className="w-9 h-9 inline-flex items-center justify-center rounded-xl text-zinc-500 hover:bg-zinc-100 cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-zinc-700">
                    {tr(
                      'রিটার্ন আসা পণ্য, পরিমাণ ও অবস্থা নির্বাচন করুন:',
                      'Select returned items, quantities & condition:'
                    )}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      const next: Record<
                        number,
                        { quantity: number; condition: 'RESELLABLE' | 'DAMAGED' }
                      > = {};
                      for (const it of returnOrder.items) {
                        const remaining = Math.max(
                          0,
                          it.quantity - getItemReturnedQty(returnOrder, it.id)
                        );
                        next[it.id] = {
                          quantity: remaining,
                          condition: returnDrafts[it.id]?.condition || 'RESELLABLE',
                        };
                      }
                      setReturnDrafts(next);
                    }}
                    className="text-xs font-semibold text-[#4F46E5] hover:underline cursor-pointer"
                  >
                    {tr('সবগুলো নির্বাচন করুন', 'Select All Remaining')}
                  </button>
                </div>

                <div className="space-y-3">
                  {returnOrder.items.map((it) => {
                    const already = getItemReturnedQty(returnOrder, it.id);
                    const remaining = Math.max(0, it.quantity - already);
                    const draft = returnDrafts[it.id] || {
                      quantity: 0,
                      condition: 'RESELLABLE' as const,
                    };

                    return (
                      <div
                        key={it.id}
                        className="p-3.5 rounded-xl border border-zinc-200 bg-zinc-50/70 space-y-3"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <p className="text-sm font-semibold text-zinc-900">
                              {it.productTitle}
                            </p>
                            <p className="text-xs font-mono text-zinc-500">
                              {it.sku} · {tr('সাইজ', 'Size')} {it.size} ({it.color}) ·{' '}
                              {formatBDT(it.unitPrice)} × {it.quantity}
                              {already > 0 && (
                                <span className="text-rose-600 ml-2">
                                  ({tr('আগে রিটার্ন:', 'Prior return:')} {already})
                                </span>
                              )}
                            </p>
                          </div>
                          <span className="text-xs font-mono text-zinc-600">
                            {tr('বাকি আছে:', 'Returnable:')}{' '}
                            <strong>{remaining}</strong>
                          </span>
                        </div>

                        {remaining > 0 ? (
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="flex items-center gap-2">
                              <span className="text-xs text-zinc-600">
                                {tr('রিটার্ন পরিমাণ:', 'Return Qty:')}
                              </span>
                              <div className="inline-flex items-center border border-zinc-200 rounded-lg bg-white overflow-hidden">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setReturnDrafts((prev) => ({
                                      ...prev,
                                      [it.id]: {
                                        ...draft,
                                        quantity: Math.max(0, draft.quantity - 1),
                                      },
                                    }))
                                  }
                                  className="w-8 h-8 flex items-center justify-center text-zinc-600 hover:bg-zinc-100 cursor-pointer"
                                >
                                  <Minus className="w-3.5 h-3.5" />
                                </button>
                                <input
                                  type="number"
                                  min={0}
                                  max={remaining}
                                  value={draft.quantity === 0 ? '' : draft.quantity}
                                  placeholder="0"
                                  onChange={(e) => {
                                    const val = Math.max(
                                      0,
                                      Math.min(
                                        remaining,
                                        parseInt(e.target.value || '0', 10) || 0
                                      )
                                    );
                                    setReturnDrafts((prev) => ({
                                      ...prev,
                                      [it.id]: { ...draft, quantity: val },
                                    }));
                                  }}
                                  className="w-12 h-8 text-center font-mono text-xs font-bold border-x border-zinc-200 focus:outline-none"
                                />
                                <button
                                  type="button"
                                  onClick={() =>
                                    setReturnDrafts((prev) => ({
                                      ...prev,
                                      [it.id]: {
                                        ...draft,
                                        quantity: Math.min(remaining, draft.quantity + 1),
                                      },
                                    }))
                                  }
                                  className="w-8 h-8 flex items-center justify-center text-zinc-600 hover:bg-zinc-100 cursor-pointer"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>

                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  setReturnDrafts((prev) => ({
                                    ...prev,
                                    [it.id]: { ...draft, condition: 'RESELLABLE' },
                                  }))
                                }
                                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                                  draft.condition === 'RESELLABLE'
                                    ? 'bg-emerald-600 text-white border-emerald-600'
                                    : 'bg-white text-zinc-600 border-zinc-200'
                                }`}
                              >
                                {tr('ভালো (বিক্রিযোগ্য)', 'Resellable')}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setReturnDrafts((prev) => ({
                                    ...prev,
                                    [it.id]: { ...draft, condition: 'DAMAGED' },
                                  }))
                                }
                                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                                  draft.condition === 'DAMAGED'
                                    ? 'bg-rose-600 text-white border-rose-600'
                                    : 'bg-white text-zinc-600 border-zinc-200'
                                }`}
                              >
                                {tr('নষ্ট (Damaged)', 'Damaged')}
                              </button>
                            </div>
                          </div>
                        ) : (
                          <p className="text-xs font-medium text-zinc-500">
                            {tr('এই আইটেম সম্পূর্ণ রিটার্ন হয়েছে।', 'Fully returned.')}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1">
                      {tr(
                        'রিটার্ন কুরিয়ার চার্জ / লস (৳)',
                        'Return Courier Fee / Loss (৳)'
                      )}
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={returnCourierFee}
                      placeholder="0"
                      onChange={(e) => setReturnCourierFee(e.target.value)}
                      className="w-full min-h-[42px] px-3.5 py-2 text-sm font-mono border border-zinc-200 rounded-xl focus:outline-none focus:border-[#4F46E5]"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-medium text-zinc-700">
                        {tr('কাস্টমারকে রিফান্ড (৳)', 'Refund to Customer (৳)')}
                      </label>
                      <span className="text-[11px] font-mono text-zinc-500">
                        {tr('সর্বোচ্চ:', 'Max:')} {formatBDT(maxRefundable)}
                      </span>
                    </div>
                    <input
                      type="number"
                      min={0}
                      max={maxRefundable}
                      value={returnRefundAmount}
                      placeholder="0"
                      onChange={(e) => setReturnRefundAmount(e.target.value)}
                      className="w-full min-h-[42px] px-3.5 py-2 text-sm font-mono border border-zinc-200 rounded-xl focus:outline-none focus:border-[#4F46E5]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    {tr('রিটার্নের কারণ / নোট (ঐচ্ছিক)', 'Return Reason / Note (Optional)')}
                  </label>
                  <input
                    type="text"
                    value={returnNote}
                    onChange={(e) => setReturnNote(e.target.value)}
                    placeholder={tr(
                      'যেমন: সাইজ মেলেনি / ডেলিভারি রিটার্ন',
                      'e.g. Size mismatch / Courier undelivered return'
                    )}
                    className="w-full min-h-[42px] px-3.5 py-2 text-sm border border-zinc-200 rounded-xl focus:outline-none focus:border-[#4F46E5]"
                  />
                </div>

                {(returnOrder.returns?.length || 0) > 0 && (
                  <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200 space-y-1.5">
                    <p className="text-xs font-semibold text-zinc-700">
                      {tr('পূর্বের রিটার্ন ইতিহাস:', 'Previous Return History:')}
                    </p>
                    {returnOrder.returns!.map((r) => (
                      <p key={r.id} className="text-[11px] font-mono text-zinc-600">
                        • {r.productTitle} ({r.size}) ×{r.quantity} · {r.condition}
                        {r.returnCourierFee > 0
                          ? ` · Courier: ${formatBDT(r.returnCourierFee)}`
                          : ''}
                        {r.refundAmount > 0
                          ? ` · Refund: ${formatBDT(r.refundAmount)}`
                          : ''}
                      </p>
                    ))}
                  </div>
                )}
              </div>

              <div className="px-5 py-4 border-t border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-xs text-zinc-600 space-y-0.5">
                  <p>
                    {tr('ভালো স্টকে যোগ:', 'Restock:')}{' '}
                    <strong className="font-mono text-emerald-700">
                      +{resellablePreview}
                    </strong>{' '}
                    · {tr('ড্যামেজ স্টক:', 'Damaged:')}{' '}
                    <strong className="font-mono text-rose-600">
                      +{damagedPreview}
                    </strong>
                  </p>
                  <p className="text-[11px] text-zinc-500">
                    {tr(
                      'কুরিয়ার ফি ও ড্যামেজ লস অটোমেটিক খরচ ও লেজারে যুক্ত হবে।',
                      'Courier fee & damaged loss will auto-record in Expenses & Ledger.'
                    )}
                  </p>
                </div>
                <button
                  type="submit"
                  disabled={returnSubmitting || totalSelectedQty === 0}
                  className="min-h-[44px] px-5 py-2.5 text-sm font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-xl disabled:opacity-50 cursor-pointer shrink-0"
                >
                  {returnSubmitting
                    ? tr('প্রসেস হচ্ছে...', 'Processing...')
                    : tr('রিটার্ন কনফার্ম করুন', 'Confirm Return')}
                </button>
              </div>
            </form>
          </div>
        );
      })()}

      {/* MODAL: NOTIFICATIONS CENTER POPUP */}
      {notifModalOpen && (() => {
        const visibleNotifs = notifications.filter((n) =>
          notifTab === 'all' ? true : notifTab === 'orders' ? n.type === 'order' : n.type === 'stock'
        );
        const orderNotifCount = notifications.filter((n) => n.type === 'order').length;
        const stockNotifCount = notifications.filter((n) => n.type === 'stock').length;

        return (
          <div
            className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-4"
            onClick={() => setNotifModalOpen(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label={tr('নোটিফিকেশন সেন্টার', 'Notification Center')}
              onClick={(e) => e.stopPropagation()}
              className="bg-white dark:bg-zinc-900 w-full max-w-2xl max-h-[88vh] rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-2xl flex flex-col overflow-hidden"
            >
              {/* Popup Header */}
              <div className="px-5 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-[#EEF0FF] dark:bg-[#4F46E5]/20 text-[#4F46E5] dark:text-indigo-400 flex items-center justify-center shrink-0">
                    <Bell className="w-4.5 h-4.5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="font-display text-base sm:text-lg font-bold text-zinc-900 dark:text-zinc-100 truncate">
                        {tr('নোটিফিকেশন সেন্টার', 'Notification Center')}
                      </h3>
                      {unreadNotifCount > 0 && (
                        <span className="px-2 py-0.5 text-[11px] font-mono font-bold text-white bg-rose-600 rounded-md">
                          {unreadNotifCount} {tr('নতুন', 'new')}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                      {tr('কম স্টক অ্যালার্ট ও নতুন অর্ডার আপডেট', 'Low-stock inventory alerts & placed order updates')}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => loadAllAdmin(false)}
                    disabled={loading}
                    title={tr('ডেটা রিফ্রেশ করুন', 'Sync notifications')}
                    className="w-9 h-9 inline-flex items-center justify-center rounded-xl border border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                  >
                    <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                  </button>
                  {unreadNotifCount > 0 && (
                    <button
                      type="button"
                      onClick={markAllNotifsRead}
                      className="h-9 px-2.5 sm:px-3 inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-medium text-[#4F46E5] dark:text-indigo-400 hover:bg-[#EEF0FF] dark:hover:bg-zinc-800 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">{tr('সব পঠিত', 'Mark all read')}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setNotifModalOpen(false)}
                    aria-label={tr('বন্ধ করুন', 'Close')}
                    className="w-9 h-9 inline-flex items-center justify-center rounded-xl text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Filter Tabs */}
              <div className="px-5 py-2.5 bg-zinc-50 dark:bg-zinc-950/60 border-b border-zinc-200 dark:border-zinc-800 flex items-center gap-2 overflow-x-auto">
                <button
                  type="button"
                  onClick={() => setNotifTab('all')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    notifTab === 'all'
                      ? 'bg-[#4F46E5] text-white'
                      : 'bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                  }`}
                >
                  {tr('সব', 'All')} ({notifications.length})
                </button>
                <button
                  type="button"
                  onClick={() => setNotifTab('orders')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                    notifTab === 'orders'
                      ? 'bg-[#4F46E5] text-white'
                      : 'bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                  }`}
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  {tr('নতুন অর্ডার', 'Placed Orders')} ({orderNotifCount})
                </button>
                <button
                  type="button"
                  onClick={() => setNotifTab('stock')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                    notifTab === 'stock'
                      ? 'bg-[#4F46E5] text-white'
                      : 'bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                  }`}
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  {tr('কম স্টক অ্যালার্ট', 'Low Stock Alerts')} ({stockNotifCount})
                </button>
              </div>

              {/* Notification List */}
              <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3">
                {visibleNotifs.length === 0 ? (
                  <div className="py-14 text-center space-y-2">
                    <div className="w-12 h-12 mx-auto rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                      <CheckCircle2 className="w-6 h-6" />
                    </div>
                    <p className="text-sm font-semibold text-zinc-800 dark:text-zinc-200">
                      {tr('কোনো নতুন নোটিফিকেশন নেই', 'All caught up!')}
                    </p>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      {notifTab === 'stock'
                        ? tr('সকল প্রোডাক্টের স্টক পর্যাপ্ত রয়েছে।', 'All product variants have healthy stock levels.')
                        : notifTab === 'orders'
                        ? tr('এখনও কোনো অর্ডার প্লেস হয়নি।', 'No placed orders to review right now.')
                        : tr('কম স্টক বা নতুন অর্ডার এলে এখানে দেখাবে।', 'Low stock alerts and placed orders will appear here.')}
                    </p>
                  </div>
                ) : (
                  visibleNotifs.map((n) => {
                    const isRead = readNotifIds.has(n.id);

                    if (n.type === 'order') {
                      const itemsSummary = n.order.items
                        .slice(0, 2)
                        .map((it) => `${it.productTitle} (${it.size}) ×${it.quantity}`)
                        .join(', ');
                      const moreCount = Math.max(0, n.order.items.length - 2);

                      return (
                        <div
                          key={n.id}
                          onClick={() => {
                            markNotifRead(n.id);
                            setNotifModalOpen(false);
                            selectSection('orders-manage');
                          }}
                          className={`rounded-2xl border p-4 transition-colors cursor-pointer ${
                            isRead
                              ? 'bg-zinc-50/70 dark:bg-zinc-900/60 border-zinc-200 dark:border-zinc-800 opacity-85 hover:opacity-100'
                              : 'bg-indigo-50/50 dark:bg-indigo-950/30 border-indigo-200 dark:border-indigo-800/70 hover:bg-indigo-50/90 dark:hover:bg-indigo-950/50'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-start gap-3 min-w-0">
                              <div className="w-9 h-9 rounded-xl bg-[#4F46E5] text-white flex items-center justify-center shrink-0 mt-0.5">
                                <ShoppingBag className="w-4 h-4" />
                              </div>
                              <div className="min-w-0 space-y-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {!isRead && (
                                    <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
                                  )}
                                  <span className="font-mono text-xs font-bold text-zinc-900 dark:text-zinc-100">
                                    {n.order.orderNumber}
                                  </span>
                                  <span
                                    className={`px-2 py-0.5 text-[10px] font-bold rounded-md ${
                                      n.order.orderType === 'WHOLESALE'
                                        ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                                        : 'bg-indigo-100 text-[#4F46E5] dark:bg-indigo-950 dark:text-indigo-300'
                                    }`}
                                  >
                                    {n.order.orderType === 'WHOLESALE'
                                      ? tr('পাইকারি', 'WHOLESALE')
                                      : tr('খুচরা', 'RETAIL')}
                                  </span>
                                  <span
                                    className={`px-2 py-0.5 text-[10px] font-bold rounded-md ${
                                      n.isPending
                                        ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                                        : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                                    }`}
                                  >
                                    {n.isPending
                                      ? tr('নতুন অর্ডার (Pending)', 'New Order · PENDING')
                                      : n.order.status}
                                  </span>
                                </div>
                                <p className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                                  {n.order.customerName} ·{' '}
                                  <span className="font-mono text-zinc-500 dark:text-zinc-400">
                                    {n.order.customerPhone}
                                  </span>
                                </p>
                                {itemsSummary && (
                                  <p className="text-[11px] text-zinc-600 dark:text-zinc-400 truncate">
                                    {itemsSummary}
                                    {moreCount > 0 ? ` +${moreCount} ${tr('আরও', 'more')}` : ''}
                                  </p>
                                )}
                                <p className="text-[11px] text-zinc-400">
                                  {new Date(n.timestamp).toLocaleString()}
                                </p>
                              </div>
                            </div>

                            <div className="text-right shrink-0 space-y-2">
                              <p className="font-mono text-sm font-bold text-[#4F46E5] dark:text-indigo-400 tabular-nums">
                                {formatBDT(n.order.totalAmount)}
                              </p>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  markNotifRead(n.id);
                                  setNotifModalOpen(false);
                                  selectSection('orders-manage');
                                }}
                                className="px-2.5 py-1.5 text-[11px] font-semibold text-white bg-[#4F46E5] hover:bg-[#4338CA] rounded-lg cursor-pointer whitespace-nowrap"
                              >
                                {tr('অর্ডার দেখুন', 'View Order')}
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    }

                    // Stock Alert card
                    return (
                      <div
                        key={n.id}
                        className={`rounded-2xl border p-4 transition-colors ${
                          isRead
                            ? 'bg-zinc-50/70 dark:bg-zinc-900/60 border-zinc-200 dark:border-zinc-800 opacity-85'
                            : n.isOut
                            ? 'bg-rose-50/70 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800/70'
                            : 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800/70'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-3 min-w-0">
                            <div
                              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                                n.isOut
                                  ? 'bg-rose-600 text-white'
                                  : 'bg-amber-500 text-white'
                              }`}
                            >
                              <AlertTriangle className="w-4 h-4" />
                            </div>
                            <div className="min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                {!isRead && (
                                  <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
                                )}
                                <span
                                  className={`px-2 py-0.5 text-[10px] font-bold rounded-md ${
                                    n.isOut
                                      ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                                      : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                                  }`}
                                >
                                  {n.isOut
                                    ? tr('স্টক শেষ!', 'Out of Stock!')
                                    : tr('কম স্টক অ্যালার্ট', 'Low Stock Alert')}
                                </span>
                                <span className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                                  {n.row.sku}
                                </span>
                              </div>
                              <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                                {n.row.productTitle}
                                {!isUnsizedValue(n.row.size)
                                  ? ` · ${tr('সাইজ', 'Size')} ${n.row.size}`
                                  : ''}{' '}
                                ({n.row.color})
                              </p>
                              <p className="text-[11px] text-zinc-600 dark:text-zinc-400">
                                {tr('উপলব্ধ স্টক:', 'Available:')}{' '}
                                <strong className="font-mono text-rose-600 dark:text-rose-400">
                                  {n.row.availableQty} {tr('জোড়া', 'pairs')}
                                </strong>{' '}
                                · {tr('সতর্কতা সীমা:', 'Alert threshold:')} {n.row.lowStockAlert}
                                {n.row.supplierName ? ` · ${n.row.supplierName}` : ''}
                              </p>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              markNotifRead(n.id);
                              setNotifModalOpen(false);
                              setAdjustRow(n.row);
                              setAdjustDelta(20);
                            }}
                            className="px-3 py-1.5 text-[11px] font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg cursor-pointer shrink-0 whitespace-nowrap"
                          >
                            {tr('স্টক যোগ', 'Restock')}
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        );
      })()}

      <ShopSizeSplitModal
        product={shopSplitProduct}
        studioImagePresets={STUDIO_IMAGE_PRESETS}
        apiFetch={apiFetch}
        tr={tr}
        onClose={() => setShopSplitProduct(null)}
        onSuccessRefresh={async () => {
          await loadAllAdmin(true);
          onRefreshCatalog();
        }}
        onError={setError}
        onToast={showToastMsg}
      />

      <QuotationDetailModal
        quotation={quotationModalState?.quotation || null}
        focusSaleConfirm={Boolean(quotationModalState?.focusSale)}
        onClose={() => setQuotationModalState(null)}
        onEdit={(q) => {
          setQuotationModalState(null);
          setEditingQuotation(q);
          selectSection('make-quotation');
        }}
        apiFetch={apiFetch}
        onConverted={async (res) => {
          setQuotationModalState(null);
          await loadAllAdmin(true);
          onRefreshCatalog();
          selectSection(
            res.order.orderType === 'WHOLESALE'
              ? 'wholesale-sale-list'
              : 'single-sale-list'
          );
          showToastMsg(
            tr(
              `কোটেশন ${res.quotation.quotationNumber} থেকে বিক্রি সম্পন্ন হয়েছে (${res.order.orderNumber})।`,
              `Sale confirmed from quotation ${res.quotation.quotationNumber} (${res.order.orderNumber}).`
            )
          );
          if (res.memo) {
            setActiveMemo(res.memo);
          }
        }}
        onError={setError}
      />

      {/* Wholesale Multi-Select Product Picker Modal */}
      {wsProductPickerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-3 sm:p-5">
          <div className="bg-white border border-zinc-200 rounded-2xl shadow-2xl w-full max-w-4xl max-h-[88vh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-zinc-200 flex items-center justify-between gap-3 shrink-0">
              <div>
                <h3 className="font-display text-base sm:text-lg font-bold text-zinc-900">
                  {tr('পণ্য নির্বাচন করুন (হোলসেল)', 'Select Wholesale Products')}
                </h3>
                <p className="text-xs text-zinc-500 mt-0.5">
                  {tr(
                    '+ বাটনে ক্লিক করলে ৬ জোড়া করে বাড়বে (৬, ১২, ১৮...) এবং - বাটনে ৬ করে কমবে; চাইলে নিজেও সংখ্যা লিখতে পারবেন।',
                    'Click + to add in steps of 6 (6, 12, 18...) or - to subtract 6, or type any pair count directly.'
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setWsProductPickerOpen(false)}
                aria-label={tr('বন্ধ করুন', 'Close')}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-zinc-500 hover:bg-zinc-100 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-5 py-3 border-b border-zinc-100 bg-zinc-50/70 shrink-0">
              <div className="relative">
                <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={wsPickerSearch}
                  onChange={(e) => setWsPickerSearch(e.target.value)}
                  placeholder={tr(
                    'পণ্যের নাম, ক্যাটাগরি, রং বা SKU লিখে খুঁজুন...',
                    'Search by product name, category, color, or SKU...'
                  )}
                  className="w-full min-h-[40px] pl-10 pr-4 py-2 text-sm bg-white border border-zinc-200 rounded-xl focus:outline-none focus:border-[#4F46E5]"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto">
              {(() => {
                const q = wsPickerSearch.trim().toLowerCase();
                const pickerProducts = products.filter((p) => {
                  if (p.totalAvailable <= 0) return false;
                  if (!q) return true;
                  const primaryColor = p.variants[0]?.color || '';
                  return (
                    p.title.toLowerCase().includes(q) ||
                    p.category.toLowerCase().includes(q) ||
                    p.gender.toLowerCase().includes(q) ||
                    primaryColor.toLowerCase().includes(q) ||
                    p.variants.some((v) => v.sku.toLowerCase().includes(q))
                  );
                });

                if (pickerProducts.length === 0) {
                  return (
                    <div className="py-12 text-center text-xs text-zinc-500">
                      {tr('কোনো উপলব্ধ পণ্য পাওয়া যায়নি।', 'No available products found.')}
                    </div>
                  );
                }

                return (
                  <table className="w-full text-left border-collapse text-sm">
                    <thead className="sticky top-0 z-10 bg-zinc-50 border-b border-zinc-200 text-xs text-zinc-500">
                      <tr>
                        <th className="py-3 px-4 font-medium">{tr('পণ্য', 'Product')}</th>
                        <th className="py-3 px-4 font-medium">
                          {tr('ক্যাটাগরি ও রং', 'Category & Color')}
                        </th>
                        <th className="py-3 px-4 font-medium text-right">
                          {tr('পাইকারি রেট', 'Wholesale Rate')}
                        </th>
                        <th className="py-3 px-4 font-medium text-right">
                          {tr('স্টক', 'Stock')}
                        </th>
                        <th className="py-3 px-4 font-medium text-right">
                          {tr('পরিমাণ (জোড়া)', 'Quantity (Pairs)')}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100">
                      {pickerProducts.map((p) => {
                        const inCartQty =
                          wsPosCart.find((c) => c.product.id === p.id)?.quantity || 0;
                        const maxAddable = Math.max(0, p.totalAvailable - inCartQty);
                        const draftQty = Math.min(
                          maxAddable,
                          Math.max(0, wsPickerDraftQtys[p.id] || 0)
                        );
                        const primaryColor = p.variants[0]?.color || 'Assorted';

                        return (
                          <tr key={p.id} className="hover:bg-zinc-50/80">
                            <td className="py-3 px-4">
                              <p className="font-medium text-zinc-900">{p.title}</p>
                              {inCartQty > 0 && (
                                <span className="text-[11px] font-mono text-[#4F46E5]">
                                  {tr('কার্টে আছে:', 'In Cart:')} {inCartQty}
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-4 text-xs text-zinc-500">
                              {p.gender} · {p.category} · {primaryColor}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-zinc-900 whitespace-nowrap">
                              {formatBDT(p.minWholesalePrice)}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums text-zinc-700">
                              {maxAddable}
                            </td>
                            <td className="py-3 px-4 text-right">
                              <div className="inline-flex items-center border border-zinc-200 rounded-xl bg-white overflow-hidden">
                                <button
                                  type="button"
                                  disabled={draftQty <= 0}
                                  onClick={() =>
                                    setWsPickerDraftQtys((prev) => ({
                                      ...prev,
                                      [p.id]: Math.max(0, (prev[p.id] || 0) - 6),
                                    }))
                                  }
                                  aria-label={tr('৬ জোড়া কমান', 'Decrease by 6')}
                                  className="h-9 w-9 flex items-center justify-center text-zinc-600 hover:bg-zinc-100 disabled:opacity-35 cursor-pointer"
                                >
                                  <Minus className="w-3.5 h-3.5" />
                                </button>
                                <input
                                  type="text"
                                  inputMode="numeric"
                                  value={String(draftQty)}
                                  onFocus={(e) => e.currentTarget.select()}
                                  onClick={(e) => e.currentTarget.select()}
                                  onChange={(e) => {
                                    const digits = e.target.value.replace(/\D/g, '');
                                    const raw = digits === '' ? 0 : parseInt(digits, 10);
                                    const clamped = Math.max(
                                      0,
                                      Math.min(maxAddable, Number.isFinite(raw) ? raw : 0)
                                    );
                                    setWsPickerDraftQtys((prev) => ({
                                      ...prev,
                                      [p.id]: clamped,
                                    }));
                                  }}
                                  className="w-14 h-9 px-1 text-center font-mono text-xs font-semibold border-x border-zinc-200 focus:outline-none"
                                />
                                <button
                                  type="button"
                                  disabled={draftQty >= maxAddable}
                                  onClick={() =>
                                    setWsPickerDraftQtys((prev) => ({
                                      ...prev,
                                      [p.id]: Math.min(
                                        maxAddable,
                                        (prev[p.id] || 0) + 6
                                      ),
                                    }))
                                  }
                                  aria-label={tr('৬ জোড়া বাড়ান', 'Increase by 6')}
                                  className="h-9 w-9 flex items-center justify-center text-zinc-600 hover:bg-zinc-100 disabled:opacity-35 cursor-pointer"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                );
              })()}
            </div>

            {(() => {
              const selectedEntries = Object.values(wsPickerDraftQtys).filter(
                (q) => q > 0
              );
              const totalPairsSelected = selectedEntries.reduce((s, q) => s + q, 0);
              return (
                <div className="px-5 py-4 border-t border-zinc-200 bg-zinc-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
                  <p className="text-xs font-medium text-zinc-600">
                    {tr('মোট নির্বাচিত:', 'Selected:')}{' '}
                    <strong className="font-mono text-zinc-900">
                      {selectedEntries.length} {tr('টি পণ্য', 'products')} ·{' '}
                      {totalPairsSelected} {tr('জোড়া', 'pairs')}
                    </strong>
                  </p>
                  <div className="flex items-center justify-end gap-2.5">
                    <button
                      type="button"
                      onClick={() => setWsProductPickerOpen(false)}
                      className="min-h-[40px] px-4 py-2 text-xs font-semibold text-zinc-700 bg-white border border-zinc-200 hover:bg-zinc-100 rounded-xl cursor-pointer"
                    >
                      {tr('বাতিল', 'Cancel')}
                    </button>
                    <button
                      type="button"
                      disabled={totalPairsSelected <= 0}
                      onClick={handleApplyWsProductPicker}
                      className="min-h-[40px] inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold text-white bg-[#4F46E5] hover:bg-[#4338CA] rounded-xl cursor-pointer disabled:opacity-45"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      {tr(
                        `কার্টে যোগ করুন (${totalPairsSelected} জোড়া)`,
                        `Add to Cart (${totalPairsSelected} pairs)`
                      )}
                    </button>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* Sticky Mobile Bottom Navigation Bar */}
      <nav
        aria-label={tr('মোবাইল কুইক নেভিগেশন', 'Mobile Quick Navigation')}
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-zinc-200 shadow-[0_-6px_24px_rgba(15,23,42,0.06)]"
      >
        <div className="grid grid-cols-5 items-end px-1.5 pt-1.5 pb-2">
          {(
            [
              {
                id: 'inventory' as AdminSection,
                label: tr('স্টক', 'Stock'),
                active: section === 'inventory',
                icon: <Boxes className="w-5 h-5" />,
              },
              {
                id: 'single-sale' as AdminSection,
                label: tr('সিঙ্গেল সেল', 'Single Sale'),
                active:
                  section === 'single-sale' || section === 'single-sale-list',
                icon: <ShoppingBag className="w-5 h-5" />,
              },
              isSalesman
                ? {
                    id: 'sale-entries' as AdminSection,
                    label: tr('বিক্রয় এন্ট্রি', 'Sales'),
                    active: section === 'sale-entries',
                    icon: <BarChart3 className="w-5 h-5" />,
                  }
                : {
                    id: 'dashboard' as AdminSection,
                    label: tr('ড্যাশবোর্ড', 'Dashboard'),
                    active: section === 'dashboard',
                    icon: <Home className="w-5 h-5" />,
                  },
              {
                id: 'wholesale-sale' as AdminSection,
                label: tr('হোলসেল', 'Wholesale'),
                active:
                  section === 'wholesale-sale' ||
                  section === 'wholesale-sale-list' ||
                  section === 'wholesale-order' ||
                  section === 'wholesale-table',
                icon: <Users className="w-5 h-5" />,
              },
              {
                id: 'profile' as AdminSection,
                label: tr('প্রোফাইল', 'Profile'),
                active: section === 'profile',
                icon: null,
              },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => selectSection(item.id)}
              aria-current={item.active ? 'page' : undefined}
              className="flex flex-col items-center justify-end gap-0.5 min-h-[44px] py-1 rounded-xl cursor-pointer group transition-colors"
            >
              {item.id === 'profile' ? (
                firebaseUser?.photoURL ? (
                  <span
                    className={`rounded-full overflow-hidden flex items-center justify-center transition-all duration-200 ${
                      item.active
                        ? '-mt-6 w-12 h-12 border-4 border-[#4F46E5] bg-white shadow-lg ring-2 ring-white dark:ring-zinc-900'
                        : 'w-6 h-6 border border-zinc-300'
                    }`}
                  >
                    <img
                      src={firebaseUser.photoURL}
                      alt={profile?.name || 'Profile'}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </span>
                ) : (
                  <span
                    className={`rounded-full flex items-center justify-center transition-all duration-200 ${
                      item.active
                        ? '-mt-6 w-12 h-12 bg-[#4F46E5] text-white border-4 border-white dark:border-zinc-900 shadow-lg'
                        : 'w-6 h-6 bg-zinc-100 text-zinc-500 border border-zinc-300'
                    }`}
                  >
                    <User className={item.active ? 'w-5 h-5' : 'w-3.5 h-3.5'} />
                  </span>
                )
              ) : (
                <span
                  className={`flex items-center justify-center rounded-full transition-all duration-200 ${
                    item.active
                      ? '-mt-6 w-12 h-12 bg-[#4F46E5] text-white border-4 border-white dark:border-zinc-900 shadow-lg group-active:scale-95'
                      : 'w-6 h-6 text-zinc-500 group-hover:text-zinc-900'
                  }`}
                >
                  {item.icon}
                </span>
              )}

              <span
                className={`text-[11px] leading-tight truncate max-w-full px-0.5 transition-colors ${
                  item.active
                    ? 'text-[#4F46E5] font-semibold'
                    : 'text-zinc-500 group-hover:text-zinc-900'
                }`}
              >
                {item.label}
              </span>
            </button>
          ))}
        </div>
      </nav>

      {/* Wholesaler Partner Applications List Popup Modal */}
      {wsApplicationsListOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setWsApplicationsListOpen(false)}
        >
          <div
            className="w-full max-w-4xl max-h-[88vh] flex flex-col bg-white border border-zinc-200 rounded-2xl shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 sm:px-6 py-4 border-b border-zinc-200 flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <h2 className="font-display text-lg font-bold text-zinc-900">
                  {tr('হোলসেলার আবেদনসমূহ (Partner Applications)', 'Wholesaler Partner Applications')}
                </h2>
                <p className="text-xs text-zinc-500">
                  {tr(
                    'নতুন হোলসেল পার্টনার আবেদন দেখুন — যেকোনো আবেদনে ক্লিক করে বিস্তারিত ও অনুমোদন দিন',
                    'Click any application to review details and approve or cancel'
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setWsApplicationsListOpen(false)}
                aria-label={tr('বন্ধ করুন', 'Close')}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center text-zinc-500 hover:text-zinc-900 rounded-xl hover:bg-zinc-100 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-6 overflow-y-auto space-y-4">
              <div className="grid grid-cols-3 gap-3">
                <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-3 text-center">
                  <p className="text-[11px] text-zinc-500">{tr('অপেক্ষমাণ আবেদন', 'Pending Review')}</p>
                  <p className="font-mono text-lg sm:text-xl font-bold text-amber-600 tabular-nums">
                    {wholesaleOverviewStats.pendingCount}
                  </p>
                </div>
                <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-3 text-center">
                  <p className="text-[11px] text-zinc-500">{tr('বাতিলকৃত আবেদন', 'Rejected')}</p>
                  <p className="font-mono text-lg sm:text-xl font-bold text-rose-600 tabular-nums">
                    {wholesaleOverviewStats.rejectedCount}
                  </p>
                </div>
                <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-3 text-center">
                  <p className="text-[11px] text-zinc-500">{tr('অনুমোদিত পার্টনার', 'Approved Partners')}</p>
                  <p className="font-mono text-lg sm:text-xl font-bold text-emerald-700 tabular-nums">
                    {wholesaleOverviewStats.wholesalerCount}
                  </p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="relative flex-1 sm:max-w-sm">
                  <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={wsAppSearch}
                    onChange={(e) => setWsAppSearch(e.target.value)}
                    placeholder={tr(
                      'দোকান, আবেদনকারীর নাম, মোবাইল বা ঠিকানা খুঁজুন...',
                      'Search shop, applicant name, phone, or address...'
                    )}
                    className="w-full min-h-[40px] pl-10 pr-4 py-2 text-xs border border-zinc-200 rounded-xl focus:outline-none focus:border-[#4F46E5]"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      {
                        id: 'PENDING',
                        label: tr(
                          `অপেক্ষমাণ (${wholesaleOverviewStats.pendingCount})`,
                          `Pending (${wholesaleOverviewStats.pendingCount})`
                        ),
                      },
                      {
                        id: 'REJECTED',
                        label: tr(
                          `বাতিলকৃত (${wholesaleOverviewStats.rejectedCount})`,
                          `Rejected (${wholesaleOverviewStats.rejectedCount})`
                        ),
                      },
                      {
                        id: 'ALL',
                        label: tr(
                          `সকল (${wholesalerApplicants.length})`,
                          `All (${wholesalerApplicants.length})`
                        ),
                      },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setWsAppStatusFilter(tab.id)}
                      className={`min-h-[34px] px-3 py-1.5 text-xs font-semibold rounded-xl border transition-colors cursor-pointer ${
                        wsAppStatusFilter === tab.id
                          ? 'bg-[#4F46E5] text-white border-[#4F46E5]'
                          : 'bg-zinc-50 text-zinc-600 border-zinc-200 hover:bg-zinc-100'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Mobile Application Cards */}
              <div className="md:hidden divide-y divide-zinc-100 border border-zinc-200 rounded-xl px-3">
                {filteredWholesalerApplicants.length === 0 ? (
                  <div className="py-10 text-center text-xs text-zinc-500">
                    {tr('এই মুহূর্তে কোনো হোলসেলার আবেদন নেই।', 'No wholesaler applications found.')}
                  </div>
                ) : (
                  filteredWholesalerApplicants.map((app) => (
                    <div
                      key={app.id}
                      onClick={() => setSelectedApplicantModal(app)}
                      className="py-3.5 space-y-1.5 cursor-pointer"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-semibold text-sm text-[#4F46E5]">
                            {app.companyName || app.name}
                          </p>
                          <p className="text-xs text-zinc-600 mt-0.5">
                            {app.name} {app.phone ? `· ${app.phone}` : ''}
                          </p>
                          {app.address && (
                            <p className="text-xs text-zinc-500 mt-0.5">{app.address}</p>
                          )}
                        </div>
                        <span
                          className={`px-2 py-0.5 text-[10px] font-mono font-semibold rounded border shrink-0 ${
                            app.wholesalerStatus === 'PENDING'
                              ? 'bg-amber-50 text-amber-700 border-amber-200'
                              : 'bg-rose-50 text-rose-700 border-rose-200'
                          }`}
                        >
                          {app.wholesalerStatus === 'PENDING'
                            ? tr('অপেক্ষমাণ', 'PENDING')
                            : tr('বাতিল', 'REJECTED')}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Desktop Application Table */}
              <div className="hidden md:block overflow-x-auto border border-zinc-200 rounded-xl">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-zinc-50 border-b border-zinc-200 text-xs text-zinc-500">
                      <th className="py-3 px-4 font-medium">{tr('তারিখ ও সময়', 'Date & Time')}</th>
                      <th className="py-3 px-4 font-medium">{tr('দোকান ও আবেদনকারীর নাম', 'Shop & Applicant Name')}</th>
                      <th className="py-3 px-4 font-medium">{tr('যোগাযোগ ও ঠিকানা', 'Contact & Address')}</th>
                      <th className="py-3 px-4 font-medium">{tr('ট্রেড লাইসেন্স', 'Trade License')}</th>
                      <th className="py-3 px-4 font-medium text-right">{tr('স্ট্যাটাস', 'Status')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {filteredWholesalerApplicants.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-10 text-center text-xs text-zinc-500">
                          {tr('এই মুহূর্তে কোনো হোলসেলার আবেদন নেই।', 'No wholesaler applications found.')}
                        </td>
                      </tr>
                    ) : (
                      filteredWholesalerApplicants.map((app) => (
                        <tr
                          key={app.id}
                          onClick={() => setSelectedApplicantModal(app)}
                          className="hover:bg-zinc-50/90 cursor-pointer"
                        >
                          <td className="py-3 px-4 text-xs text-zinc-700 whitespace-nowrap font-mono">
                            <span>{formatDatePart(app.createdAt)}</span>
                            {formatTimePart(app.createdAt) && (
                              <span className="block text-[11px] text-zinc-400">
                                {formatTimePart(app.createdAt)}
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            <span className="font-semibold text-[#4F46E5] hover:underline inline-flex items-center gap-1">
                              {app.companyName || app.name}
                              <ChevronRight className="w-3.5 h-3.5 opacity-60" />
                            </span>
                            <span className="block text-xs text-zinc-600 mt-0.5">{app.name}</span>
                          </td>
                          <td className="py-3 px-4 text-xs text-zinc-600">
                            <p className="font-mono text-zinc-800">{app.phone || '—'}</p>
                            <p className="text-zinc-500 truncate max-w-xs">
                              {[app.email, app.address].filter(Boolean).join(' · ') || '—'}
                            </p>
                          </td>
                          <td className="py-3 px-4 font-mono text-xs text-zinc-700">
                            {app.tradeLicense || '—'}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <span
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-mono font-semibold rounded border ${
                                app.wholesalerStatus === 'PENDING'
                                  ? 'bg-amber-50 text-amber-700 border-amber-200'
                                  : 'bg-rose-50 text-rose-700 border-rose-200'
                              }`}
                            >
                              {app.wholesalerStatus === 'PENDING'
                                ? tr('অপেক্ষমাণ — দেখুন', 'PENDING — Review')
                                : tr('বাতিল — দেখুন', 'REJECTED — Review')}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Wholesaler Application Detail Popup Modal */}
      {selectedApplicantModal && (
        <div
          className="fixed inset-0 z-[60] bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => {
            if (!processingAppId) setSelectedApplicantModal(null);
          }}
        >
          <div
            className="w-full max-w-lg bg-white border border-zinc-200 rounded-2xl shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h2 className="font-display text-lg font-bold text-zinc-900 truncate">
                  {selectedApplicantModal.companyName || selectedApplicantModal.name}
                </h2>
                <p className="text-xs text-zinc-500">
                  {tr('হোলসেলার আবেদনের বিস্তারিত তথ্য', 'Wholesaler Application Details')}
                </p>
              </div>
              <button
                type="button"
                disabled={processingAppId === selectedApplicantModal.id}
                onClick={() => setSelectedApplicantModal(null)}
                aria-label={tr('বন্ধ করুন', 'Close')}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center text-zinc-500 hover:text-zinc-900 rounded-xl hover:bg-zinc-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-zinc-100">
                <span className="text-xs text-zinc-500">
                  {tr('আবেদনের স্ট্যাটাস', 'Application Status')}
                </span>
                <span
                  className={`px-2.5 py-0.5 text-[11px] font-mono font-semibold rounded border ${
                    selectedApplicantModal.wholesalerStatus === 'PENDING'
                      ? 'bg-amber-50 text-amber-700 border-amber-200'
                      : 'bg-rose-50 text-rose-700 border-rose-200'
                  }`}
                >
                  {selectedApplicantModal.wholesalerStatus === 'PENDING'
                    ? tr('অপেক্ষমাণ', 'PENDING')
                    : tr('বাতিলকৃত', 'REJECTED')}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
                <div className="p-3 bg-zinc-50 border border-zinc-200/80 rounded-xl">
                  <p className="text-[11px] text-zinc-500">
                    {tr('দোকান / প্রতিষ্ঠানের নাম', 'Shop / Company Name')}
                  </p>
                  <p className="font-semibold text-zinc-900 mt-0.5">
                    {selectedApplicantModal.companyName || '—'}
                  </p>
                </div>
                <div className="p-3 bg-zinc-50 border border-zinc-200/80 rounded-xl">
                  <p className="text-[11px] text-zinc-500">
                    {tr('আবেদনকারীর নাম', 'Applicant Name')}
                  </p>
                  <p className="font-semibold text-zinc-900 mt-0.5">
                    {selectedApplicantModal.name || '—'}
                  </p>
                </div>
                <div className="p-3 bg-zinc-50 border border-zinc-200/80 rounded-xl">
                  <p className="text-[11px] text-zinc-500">
                    {tr('মোবাইল নম্বর', 'Mobile Number')}
                  </p>
                  <p className="font-mono font-semibold text-zinc-900 mt-0.5">
                    {selectedApplicantModal.phone || '—'}
                  </p>
                </div>
                <div className="p-3 bg-zinc-50 border border-zinc-200/80 rounded-xl">
                  <p className="text-[11px] text-zinc-500">{tr('ইমেইল', 'Email')}</p>
                  <p className="text-zinc-900 font-medium mt-0.5 break-all">
                    {selectedApplicantModal.email || '—'}
                  </p>
                </div>
                <div className="p-3 bg-zinc-50 border border-zinc-200/80 rounded-xl">
                  <p className="text-[11px] text-zinc-500">
                    {tr('ট্রেড লাইসেন্স / NID', 'Trade License / NID')}
                  </p>
                  <p className="font-mono text-zinc-900 mt-0.5">
                    {selectedApplicantModal.tradeLicense || '—'}
                  </p>
                </div>
                <div className="p-3 bg-zinc-50 border border-zinc-200/80 rounded-xl">
                  <p className="text-[11px] text-zinc-500">
                    {tr('আবেদনের তারিখ', 'Applied Date')}
                  </p>
                  <p className="font-mono text-zinc-900 mt-0.5">
                    {formatDatePart(selectedApplicantModal.createdAt)} ·{' '}
                    {formatTimePart(selectedApplicantModal.createdAt)}
                  </p>
                </div>
                <div className="sm:col-span-2 p-3 bg-zinc-50 border border-zinc-200/80 rounded-xl">
                  <p className="text-[11px] text-zinc-500">
                    {tr('দোকান / মার্কেটের ঠিকানা', 'Shop / Market Address')}
                  </p>
                  <p className="text-zinc-900 font-medium mt-0.5 leading-relaxed">
                    {selectedApplicantModal.address || '—'}
                  </p>
                </div>
              </div>
            </div>

            <div className="px-6 py-4 bg-zinc-50 border-t border-zinc-200 grid grid-cols-2 gap-3">
              <button
                type="button"
                disabled={processingAppId === selectedApplicantModal.id}
                onClick={() =>
                  handleWholesalerApproval(selectedApplicantModal.id, 'APPROVED')
                }
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl cursor-pointer disabled:opacity-50"
              >
                <Check className="w-4 h-4" />
                {processingAppId === selectedApplicantModal.id
                  ? tr('সংরক্ষণ হচ্ছে...', 'Saving...')
                  : tr('অনুমোদন', 'Approve')}
              </button>
              <button
                type="button"
                disabled={processingAppId === selectedApplicantModal.id}
                onClick={() =>
                  handleWholesalerApproval(selectedApplicantModal.id, 'REJECTED')
                }
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-xl cursor-pointer disabled:opacity-50"
              >
                <X className="w-4 h-4" />
                {tr('বাতিল', 'Cancel')}
              </button>
            </div>
          </div>
        </div>
      )}

      <MemoModal memo={activeMemo} onClose={() => setActiveMemo(null)} />
    </div>
  );
}
