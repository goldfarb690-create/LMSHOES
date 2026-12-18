import crypto from 'node:crypto';
import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm';
import { sanitizeRichTextHtml, stripHtmlTags } from '../lib/sanitizeHtml.ts';
import { db } from './index.ts';
import {
  adminEvents,
  invoiceMemos,
  ledgerEntries,
  orderItems,
  orderReturns,
  orders,
  products,
  productVariants,
  saleQuotationItems,
  saleQuotations,
  shopExpenses,
  shopSettings,
  staffMembers,
  stockMovements,
  supplierPayments,
  supplierPurchaseReturns,
  supplierPurchases,
  suppliers,
  users,
} from './schema.ts';

export const DEFAULT_INVOICE_CONFIG = {
  templateId: 'classic-executive' as const,
  accentColor: '#C8102E',
  invoiceHeading: 'OFFICIAL CASH MEMO',
  paperSize: 'A4' as const,
  showLogo: true,
  showProprietor: true,
  showTagline: true,
  showPaymentSummary: true,
  showSignature: true,
  signatureLabel: 'Authorized Signature',
  showFooterNote: true,
};

const VALID_INVOICE_TEMPLATES = new Set([
  'classic-executive',
  'modern-banner',
  'minimal-boutique',
  'pos-thermal',
  'wholesale-ledger',
  'heritage-stamp',
]);

export function sanitizeInvoiceConfig(raw: unknown) {
  const input = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const templateId =
    typeof input.templateId === 'string' && VALID_INVOICE_TEMPLATES.has(input.templateId)
      ? input.templateId
      : DEFAULT_INVOICE_CONFIG.templateId;
  const rawColor = typeof input.accentColor === 'string' ? input.accentColor.trim() : '';
  const accentColor = /^#[0-9A-Fa-f]{6}$/.test(rawColor)
    ? rawColor
    : DEFAULT_INVOICE_CONFIG.accentColor;
  const paperSize =
    input.paperSize === 'A5' || input.paperSize === 'THERMAL_80'
      ? input.paperSize
      : 'A4';
  return {
    templateId,
    accentColor,
    invoiceHeading:
      typeof input.invoiceHeading === 'string' && input.invoiceHeading.trim()
        ? input.invoiceHeading.trim().slice(0, 80)
        : DEFAULT_INVOICE_CONFIG.invoiceHeading,
    paperSize,
    showLogo: typeof input.showLogo === 'boolean' ? input.showLogo : true,
    showProprietor: typeof input.showProprietor === 'boolean' ? input.showProprietor : true,
    showTagline: typeof input.showTagline === 'boolean' ? input.showTagline : true,
    showPaymentSummary:
      typeof input.showPaymentSummary === 'boolean' ? input.showPaymentSummary : true,
    showSignature: typeof input.showSignature === 'boolean' ? input.showSignature : true,
    signatureLabel:
      typeof input.signatureLabel === 'string' && input.signatureLabel.trim()
        ? input.signatureLabel.trim().slice(0, 60)
        : DEFAULT_INVOICE_CONFIG.signatureLabel,
    showFooterNote: typeof input.showFooterNote === 'boolean' ? input.showFooterNote : true,
  };
}

export const DEFAULT_BUSINESS_CARD_CONFIG = {
  templateId: 'nexus-circuit' as const,
  frontBgColor: '#071B34',
  accentColor: '#00D2FF',
  secondaryAccentColor: '#0062E6',
  useShopLogoOnFront: false,
  showSubBrand: true,
  showWebsite: true,
  showEmail: false,
  showAddress: true,
};

const VALID_BUSINESS_CARD_TEMPLATES = new Set([
  'nexus-circuit',
  'midnight-gold',
  'crimson-atelier',
  'minimal-slate',
]);

export function sanitizeBusinessCardConfig(raw: unknown) {
  const input = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const templateId =
    typeof input.templateId === 'string' && VALID_BUSINESS_CARD_TEMPLATES.has(input.templateId)
      ? input.templateId
      : DEFAULT_BUSINESS_CARD_CONFIG.templateId;
  const parseHex = (val: unknown, fallback: string) => {
    const s = typeof val === 'string' ? val.trim() : '';
    return /^#[0-9A-Fa-f]{6}$/.test(s) ? s : fallback;
  };
  return {
    templateId,
    frontBgColor: parseHex(input.frontBgColor, DEFAULT_BUSINESS_CARD_CONFIG.frontBgColor),
    accentColor: parseHex(input.accentColor, DEFAULT_BUSINESS_CARD_CONFIG.accentColor),
    secondaryAccentColor: parseHex(
      input.secondaryAccentColor,
      DEFAULT_BUSINESS_CARD_CONFIG.secondaryAccentColor
    ),
    useShopLogoOnFront:
      typeof input.useShopLogoOnFront === 'boolean' ? input.useShopLogoOnFront : false,
    showSubBrand: typeof input.showSubBrand === 'boolean' ? input.showSubBrand : true,
    showWebsite: typeof input.showWebsite === 'boolean' ? input.showWebsite : true,
    showEmail: typeof input.showEmail === 'boolean' ? input.showEmail : false,
    showAddress: typeof input.showAddress === 'boolean' ? input.showAddress : true,
  };
}

export const DEFAULT_SIDEBAR_ORDER = [
  'dashboard',
  'event-calendar',
  'add-product',
  'inventory',
  'shop-page',
  'single-sale',
  'wholesale',
  'sale-quotation',
  'supplier',
  'reports',
  'staff',
  'expenses',
  'invoices',
  'customize-studio',
  'ledger',
  'profile',
  'settings',
];

const VALID_SIDEBAR_ITEM_SET = new Set(DEFAULT_SIDEBAR_ORDER);

export function sanitizeSidebarOrder(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [...DEFAULT_SIDEBAR_ORDER];
  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const item of raw) {
    if (typeof item === 'string' && VALID_SIDEBAR_ITEM_SET.has(item) && !seen.has(item)) {
      seen.add(item);
      cleaned.push(item);
    }
  }
  for (const defItem of DEFAULT_SIDEBAR_ORDER) {
    if (!seen.has(defItem)) {
      seen.add(defItem);
      cleaned.push(defItem);
    }
  }
  return cleaned;
}

export const DEFAULT_PAGE_VISIBILITY = {
  addProduct: true,
  wholesalePortal: true,
  wholesaleOrder: true,
  sidebarOrder: [...DEFAULT_SIDEBAR_ORDER],
};

export function sanitizePageVisibility(raw: unknown) {
  const input = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return {
    addProduct: typeof input.addProduct === 'boolean' ? input.addProduct : true,
    wholesalePortal:
      typeof input.wholesalePortal === 'boolean' ? input.wholesalePortal : true,
    wholesaleOrder:
      typeof input.wholesaleOrder === 'boolean' ? input.wholesaleOrder : true,
    sidebarOrder: sanitizeSidebarOrder(input.sidebarOrder),
  };
}

export const DEFAULT_SHOP_SETTINGS = {
  shopName: 'LM SHOES',
  proprietorName: '',
  tagline: 'Footwear & Wholesale Distribution',
  phone: '+880 1700-000880',
  email: 'billing@lmshoes.com',
  address: 'Plot 42, Gulshan Avenue, Dhaka 1212, Bangladesh',
  logoUrl: '',
  website: '',
  memoFooterNote:
    'This is a computer-generated official memo. Thank you for your business.',
  invoiceConfig: DEFAULT_INVOICE_CONFIG,
  businessCardConfig: DEFAULT_BUSINESS_CARD_CONFIG,
  pageVisibility: DEFAULT_PAGE_VISIBILITY,
};

export function sanitizeLogoUrl(raw: string): string {
  const value = String(raw || '').trim();
  if (!value) return '';
  if (value.startsWith('/')) return value;
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(value)) {
    if (value.length > 3_500_000) {
      throw new Error('Logo image is too large. Please upload a smaller image (under 2MB).');
    }
    return value;
  }
  try {
    const parsed = new URL(value);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    // invalid URL
  }
  throw new Error('Invalid logo URL. Use a valid http(s) URL or upload an image file.');
}

export function sanitizePublicUser<T extends typeof users.$inferSelect>(row: T) {
  const { passwordHash, ...rest } = row;
  return {
    ...rest,
    hasPassword: Boolean(passwordHash && passwordHash.length > 0),
  };
}

export async function getOrCreateUser(
  uid: string,
  email: string,
  name: string,
  emailVerified = false
) {
  try {
    const existing = await db.select().from(users).where(eq(users.uid, uid));
    if (existing.length > 0) {
      return sanitizePublicUser(existing[0]);
    }

    const normalizedEmail = email.trim().toLowerCase();
    if (emailVerified && normalizedEmail) {
      const existingByEmail = await db
        .select()
        .from(users)
        .where(sql`lower(${users.email}) = ${normalizedEmail}`);

      if (existingByEmail.length > 0) {
        const target = existingByEmail[0];
        const [linked] = await db
          .update(users)
          .set({
            uid,
            email: normalizedEmail,
            ...(target.name ? {} : { name: name.trim() || 'LM Customer' }),
          })
          .where(eq(users.id, target.id))
          .returning();
        return sanitizePublicUser(linked);
      }
    }

    const adminCheck = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(users)
      .where(eq(users.role, 'ADMIN'));

    const isFirstAdmin = (adminCheck[0]?.count ?? 0) === 0;

    const inserted = await db
      .insert(users)
      .values({
        uid,
        email: normalizedEmail || email,
        name: name.trim() || 'LM Customer',
        role: isFirstAdmin ? 'ADMIN' : 'CUSTOMER',
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: { email: normalizedEmail || email },
      })
      .returning();

    return sanitizePublicUser(inserted[0]);
  } catch (error) {
    console.error('getOrCreateUser failed:', error);
    throw new Error('Failed to synchronize user profile.', { cause: error });
  }
}

export async function findUserByEmailForAuth(email: string) {
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail) return null;
  const rows = await db
    .select()
    .from(users)
    .where(sql`lower(${users.email}) = ${normalizedEmail}`);
  return rows[0] || null;
}

export async function getUserWithPasswordByUid(uid: string) {
  const rows = await db.select().from(users).where(eq(users.uid, uid));
  return rows[0] || null;
}

export async function getUserByIdForAuth(id: number) {
  const rows = await db.select().from(users).where(eq(users.id, id));
  return rows[0] ? sanitizePublicUser(rows[0]) : null;
}

export async function registerRawUser(data: {
  name: string;
  email: string;
  phone: string;
  address: string;
  passwordHash: string;
}) {
  const normalizedEmail = data.email.trim().toLowerCase();
  const existing = await db
    .select()
    .from(users)
    .where(sql`lower(${users.email}) = ${normalizedEmail}`);

  if (existing.length > 0) {
    const existingUser = existing[0];
    if (existingUser.uid.startsWith('pending-admin:') && !existingUser.passwordHash) {
      const claimedUid = `local-${crypto.randomUUID()}`;
      const [claimed] = await db
        .update(users)
        .set({
          uid: claimedUid,
          email: normalizedEmail,
          name: data.name.trim() || existingUser.name,
          phone: data.phone.trim(),
          address: data.address.trim(),
          passwordHash: data.passwordHash,
        })
        .where(eq(users.id, existingUser.id))
        .returning();
      return sanitizePublicUser(claimed);
    }

    const err = new Error('An account with this email already exists.');
    (err as Error & { status?: number }).status = 409;
    throw err;
  }

  const adminCheck = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(users)
    .where(eq(users.role, 'ADMIN'));

  const isFirstAdmin = (adminCheck[0]?.count ?? 0) === 0;
  const uid = `local-${crypto.randomUUID()}`;

  const [created] = await db
    .insert(users)
    .values({
      uid,
      email: normalizedEmail,
      name: data.name.trim(),
      phone: data.phone.trim(),
      address: data.address.trim(),
      passwordHash: data.passwordHash,
      role: isFirstAdmin ? 'ADMIN' : 'CUSTOMER',
    })
    .returning();

  return sanitizePublicUser(created);
}

export async function setUserPasswordAndProfile(
  uid: string,
  data: {
    name: string;
    phone: string;
    address?: string;
    passwordHash: string;
  }
) {
  const [updated] = await db
    .update(users)
    .set({
      name: data.name.trim(),
      phone: data.phone.trim(),
      ...(data.address !== undefined ? { address: data.address.trim() } : {}),
      passwordHash: data.passwordHash,
    })
    .where(eq(users.uid, uid))
    .returning();
  if (!updated) {
    throw new Error('User account not found.');
  }
  return sanitizePublicUser(updated);
}

export async function updateUserPasswordHash(uid: string, passwordHash: string) {
  const [updated] = await db
    .update(users)
    .set({ passwordHash })
    .where(eq(users.uid, uid))
    .returning();
  if (!updated) {
    throw new Error('User account not found.');
  }
  return sanitizePublicUser(updated);
}

export async function listCatalogProducts(filters?: {
  gender?: string;
  category?: string;
  search?: string;
}) {
  try {
    const allProducts = await db
      .select()
      .from(products)
      .where(eq(products.isActive, true))
      .orderBy(desc(products.createdAt), desc(products.id));

    const allVariants = await db
      .select()
      .from(productVariants)
      .where(eq(productVariants.isActive, true))
      .orderBy(desc(productVariants.id));

    const variantsByProduct = new Map<number, typeof allVariants>();
    for (const v of allVariants) {
      const list = variantsByProduct.get(v.productId) || [];
      list.push(v);
      variantsByProduct.set(v.productId, list);
    }

    let result = allProducts.map((p) => {
      const variants = (variantsByProduct.get(p.id) || []).map((v) => {
        const availableQty = Math.max(
          0,
          v.stockQty - v.reservedQty - (v.quotationQty ?? 0)
        );
        const rawShopQty = Math.max(0, v.shopQty ?? 0);
        const shopAvailableQty = Math.max(0, Math.min(availableQty, rawShopQty));
        return {
          ...v,
          costPrice: 0,
          availableQty,
          shopQty: rawShopQty,
          shopAvailableQty,
        };
      });
      const totalAvailable = variants.reduce((sum, v) => sum + v.availableQty, 0);

      const rawJsonList = Array.isArray(p.shopSizesJson) ? p.shopSizesJson : [];
      const cleanShopSizes: Array<{ size: string; qty: number }> = [];
      const seenSz = new Set<string>();
      for (const entry of rawJsonList) {
        const sz = String(entry?.size || '').trim().toUpperCase();
        const q = Math.max(0, Math.trunc(Number(entry?.qty || 0)));
        if (!sz || sz === 'CARTON' || q <= 0 || seenSz.has(sz)) continue;
        seenSz.add(sz);
        cleanShopSizes.push({ size: sz, qty: q });
      }

      let shopDisplaySizes: Array<{
        variantId: number;
        size: string;
        color: string;
        sku: string;
        retailPrice: number;
        wholesalePrice: number;
        minWholesaleQty: number;
        qty: number;
        shopAvailableQty: number;
      }> = [];

      if (cleanShopSizes.length > 0 && variants.length > 0) {
        const primaryVar = variants.find((v) => v.availableQty > 0) || variants[0];
        let remainingAvail = totalAvailable;
        shopDisplaySizes = cleanShopSizes.map((entry) => {
          const alloc = Math.max(0, Math.min(entry.qty, remainingAvail));
          remainingAvail = Math.max(0, remainingAvail - alloc);
          return {
            variantId: primaryVar.id,
            size: entry.size,
            color: primaryVar.color,
            sku: primaryVar.sku,
            retailPrice: primaryVar.retailPrice,
            wholesalePrice: primaryVar.wholesalePrice,
            minWholesaleQty: primaryVar.minWholesaleQty,
            qty: entry.qty,
            shopAvailableQty: alloc,
          };
        });
      } else {
        shopDisplaySizes = variants
          .filter((v) => v.shopAvailableQty > 0)
          .map((v) => ({
            variantId: v.id,
            size: v.size,
            color: v.color,
            sku: v.sku,
            retailPrice: v.retailPrice,
            wholesalePrice: v.wholesalePrice,
            minWholesaleQty: v.minWholesaleQty,
            qty: v.shopQty,
            shopAvailableQty: v.shopAvailableQty,
          }));
      }

      const totalShopAvailable = shopDisplaySizes.reduce(
        (sum, d) => sum + d.shopAvailableQty,
        0
      );
      const minRetailPrice =
        variants.length > 0 ? Math.min(...variants.map((v) => v.retailPrice)) : 0;
      const minWholesalePrice =
        variants.length > 0 ? Math.min(...variants.map((v) => v.wholesalePrice)) : 0;

      return {
        ...p,
        variants,
        shopSizes: cleanShopSizes,
        shopDisplaySizes,
        totalAvailable,
        totalShopAvailable,
        minRetailPrice,
        minWholesalePrice,
      };
    });

    if (filters?.gender && filters.gender !== 'ALL') {
      result = result.filter(
        (p) => p.gender.toUpperCase() === filters.gender!.toUpperCase()
      );
    }
    if (filters?.category && filters.category !== 'ALL') {
      result = result.filter(
        (p) => p.category.toLowerCase() === filters.category!.toLowerCase()
      );
    }
    if (filters?.search && filters.search.trim()) {
      const q = filters.search.trim().toLowerCase();
      result = result.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          stripHtmlTags(p.description).toLowerCase().includes(q) ||
          p.variants.some((v) => v.sku.toLowerCase().includes(q))
      );
    }

    return result;
  } catch (error) {
    console.error('listCatalogProducts failed:', error);
    throw new Error('Failed to load product catalog.', { cause: error });
  }
}

export async function updateUserProfile(
  uid: string,
  data: {
    name?: string;
    phone?: string;
    address?: string;
  }
) {
  try {
    const updated = await db
      .update(users)
      .set({
        ...(data.name ? { name: data.name.trim() } : {}),
        ...(data.phone !== undefined ? { phone: data.phone.trim() } : {}),
        ...(data.address !== undefined ? { address: data.address.trim() } : {}),
      })
      .where(eq(users.uid, uid))
      .returning();
    return updated[0] ? sanitizePublicUser(updated[0]) : undefined;
  } catch (error) {
    console.error('updateUserProfile failed:', error);
    throw new Error('Failed to update profile.', { cause: error });
  }
}

export async function applyForWholesaler(
  uid: string,
  data: {
    companyName: string;
    tradeLicense: string;
    phone: string;
    address: string;
  }
) {
  try {
    const updated = await db
      .update(users)
      .set({
        companyName: data.companyName.trim(),
        tradeLicense: data.tradeLicense.trim(),
        phone: data.phone.trim(),
        address: data.address.trim(),
        wholesalerStatus: 'PENDING',
      })
      .where(eq(users.uid, uid))
      .returning();
    return updated[0] ? sanitizePublicUser(updated[0]) : undefined;
  } catch (error) {
    console.error('applyForWholesaler failed:', error);
    throw new Error('Failed to submit wholesaler application.', { cause: error });
  }
}

export async function createOrderTransaction(params: {
  buyerUserId: number;
  orderType: 'RETAIL' | 'WHOLESALE';
  createdByAdminUid?: string | null;
  customerName: string;
  customerPhone: string;
  shippingAddress: string;
  paymentMethod: string;
  discountAmount?: number;
  lessAmount?: number;
  paidAmount?: number;
  shippingFeeOverride?: number;
  courierCharge?: number;
  initialStatus?: 'PENDING' | 'CONFIRMED' | 'COMPLETED';
  note?: string;
  items: Array<{ variantId?: number; productId?: number; size?: string; quantity: number }>;
}) {
  try {
    return await db.transaction(async (tx) => {
      if (!params.items.length) {
        throw new Error('Order must contain at least one item.');
      }

      const isWebsiteRetailOrder =
        params.orderType === 'RETAIL' && !params.createdByAdminUid;

      const requestedVariantIds = [
        ...new Set(
          params.items
            .map((i) => Number(i.variantId))
            .filter((id) => Number.isInteger(id) && id > 0)
        ),
      ];
      const requestedProductIds = [
        ...new Set(
          params.items
            .map((i) => Number(i.productId))
            .filter((id) => Number.isInteger(id) && id > 0)
        ),
      ];

      const lockedByVariant = requestedVariantIds.length
        ? await tx
            .select()
            .from(productVariants)
            .where(inArray(productVariants.id, requestedVariantIds))
        : [];

      const allRelatedProductIds = [
        ...new Set([
          ...requestedProductIds,
          ...lockedByVariant.map((v) => v.productId),
        ]),
      ];

      const allProductVariants = allRelatedProductIds.length
        ? await tx
            .select()
            .from(productVariants)
            .where(
              and(
                inArray(productVariants.productId, allRelatedProductIds),
                eq(productVariants.isActive, true)
              )
            )
            .orderBy(asc(productVariants.id))
        : [];

      // Ensure explicitly referenced variantIds (even if inactive/edge) are in the map
      const variantMap = new Map<number, (typeof allProductVariants)[number]>();
      for (const v of lockedByVariant) variantMap.set(v.id, v);
      for (const v of allProductVariants) variantMap.set(v.id, v);

      const variantsByProduct = new Map<number, Array<(typeof allProductVariants)[number]>>();
      for (const v of allProductVariants) {
        const list = variantsByProduct.get(v.productId) || [];
        list.push(v);
        variantsByProduct.set(v.productId, list);
      }

      const linkedProducts = allRelatedProductIds.length
        ? await tx
            .select()
            .from(products)
            .where(inArray(products.id, allRelatedProductIds))
        : [];
      const productMap = new Map(linkedProducts.map((p) => [p.id, p]));

      const isUnsized = (sz?: string | null) => {
        const clean = String(sz || '').trim().toUpperCase();
        return clean === '' || clean === '—' || clean === 'CARTON' || clean === 'ASSORTED';
      };

      // Mutable remaining availability inside transaction so multiple lines for same product cannot oversell
      const remainingAvailable = new Map<number, number>();
      const remainingShopAvailable = new Map<number, number>();
      for (const v of variantMap.values()) {
        const avail = Math.max(0, v.stockQty - v.reservedQty - (v.quotationQty ?? 0));
        remainingAvailable.set(v.id, avail);
        remainingShopAvailable.set(
          v.id,
          Math.max(0, Math.min(avail, v.shopQty ?? 0))
        );
      }

      const shopSizesByProduct = new Map<number, Array<{ size: string; qty: number }>>();
      const shopSizesChanged = new Set<number>();
      for (const prod of linkedProducts) {
        const rawList = Array.isArray(prod.shopSizesJson) ? prod.shopSizesJson : [];
        const cleanList: Array<{ size: string; qty: number }> = [];
        for (const entry of rawList) {
          const sz = String(entry?.size || '').trim().toUpperCase();
          const q = Math.max(0, Math.trunc(Number(entry?.qty || 0)));
          if (sz && q > 0) cleanList.push({ size: sz, qty: q });
        }
        shopSizesByProduct.set(prod.id, cleanList);
      }

      const targetStatus = params.initialStatus || 'PENDING';
      const isWebsiteWholesalePending =
        params.orderType === 'WHOLESALE' &&
        !params.createdByAdminUid &&
        targetStatus === 'PENDING';
      const orderNum = `LM-${new Date().getFullYear()}-${String(
        Math.floor(10000 + Math.random() * 89999)
      )}`;

      let subtotal = 0;
      const preparedItems: Array<{
        variantId: number;
        productTitle: string;
        sku: string;
        size: string;
        color: string;
        quantity: number;
        unitPrice: number;
        lineTotal: number;
      }> = [];
      const stockAllocations: Array<{ variantId: number; quantity: number }> = [];

      for (const reqItem of params.items) {
        const qty = Math.trunc(Number(reqItem.quantity || 0));
        if (!Number.isFinite(qty) || qty <= 0) {
          throw new Error('Item quantity must be positive.');
        }

        const reqProductId = Number(reqItem.productId);
        const reqVariantId = Number(reqItem.variantId);
        const useProductLevel =
          !isWebsiteRetailOrder && Number.isInteger(reqProductId) && reqProductId > 0;

        if (useProductLevel) {
          const product = productMap.get(reqProductId);
          const pVariants = variantsByProduct.get(reqProductId) || [];
          if (!product || pVariants.length === 0) {
            throw new Error(`Product #${reqProductId} not found or has no active stock.`);
          }

          const totalProductAvailable = pVariants.reduce(
            (sum, v) => sum + (remainingAvailable.get(v.id) ?? 0),
            0
          );
          if (totalProductAvailable < qty) {
            throw new Error(
              `Insufficient stock for ${product.title}. Available: ${totalProductAvailable}`
            );
          }

          const desiredSize = String(reqItem.size || '').trim();
          const orderedCandidates = [...pVariants].sort((a, b) => {
            if (params.orderType === 'RETAIL' && desiredSize) {
              const aMatch = a.size.trim().toLowerCase() === desiredSize.toLowerCase() ? 0 : 1;
              const bMatch = b.size.trim().toLowerCase() === desiredSize.toLowerCase() ? 0 : 1;
              if (aMatch !== bMatch) return aMatch - bMatch;
            }
            const aUnsized = isUnsized(a.size) ? 0 : 1;
            const bUnsized = isUnsized(b.size) ? 0 : 1;
            if (aUnsized !== bUnsized) return aUnsized - bUnsized;
            return a.id - b.id;
          });

          let need = qty;
          let primaryVariant = orderedCandidates[0];
          let pickedPrimary = false;

          for (const candidate of orderedCandidates) {
            if (need <= 0) break;
            const avail = remainingAvailable.get(candidate.id) ?? 0;
            if (avail <= 0) continue;
            const take = Math.min(avail, need);
            remainingAvailable.set(candidate.id, avail - take);
            stockAllocations.push({ variantId: candidate.id, quantity: take });
            if (!pickedPrimary) {
              primaryVariant = candidate;
              pickedPrimary = true;
            }
            need -= take;
          }

          const unitPrice =
            params.orderType === 'WHOLESALE'
              ? Math.min(...pVariants.map((v) => v.wholesalePrice))
              : Math.min(...pVariants.map((v) => v.retailPrice));
          const lineTotal = unitPrice * qty;
          subtotal += lineTotal;

          preparedItems.push({
            variantId: primaryVariant.id,
            productTitle: product.title || 'LM Footwear',
            sku: primaryVariant.sku,
            size: params.orderType === 'WHOLESALE' ? '' : desiredSize,
            color: primaryVariant.color,
            quantity: qty,
            unitPrice,
            lineTotal,
          });
        } else {
          if (!Number.isInteger(reqVariantId) || reqVariantId <= 0) {
            throw new Error('Valid variantId or productId is required.');
          }
          const variant = variantMap.get(reqVariantId);
          if (!variant) {
            throw new Error(`Variant #${reqVariantId} not found.`);
          }
          const product = productMap.get(variant.productId);
          const pVariants = variantsByProduct.get(variant.productId) || [variant];
          const productShopSizes = shopSizesByProduct.get(variant.productId) || [];
          const desiredShopSize = String(reqItem.size || variant.size || '')
            .trim()
            .toUpperCase();

          if (isWebsiteRetailOrder && productShopSizes.length > 0) {
            const totalProductAvailable = pVariants.reduce(
              (sum, v) => sum + (remainingAvailable.get(v.id) ?? 0),
              0
            );
            const sizeEntry = productShopSizes.find(
              (s) => s.size.toUpperCase() === desiredShopSize
            );
            const shopSizeAvail = Math.min(sizeEntry?.qty ?? 0, totalProductAvailable);
            if (!sizeEntry || shopSizeAvail < qty) {
              throw new Error(
                `Insufficient website shop stock for ${product?.title || variant.sku} (Size ${desiredShopSize}). Available in Shop: ${shopSizeAvail}`
              );
            }
            sizeEntry.qty = Math.max(0, sizeEntry.qty - qty);
            shopSizesChanged.add(variant.productId);

            const orderedCandidates = [...pVariants].sort((a, b) => {
              const aMatch = a.size.trim().toUpperCase() === desiredShopSize ? 0 : 1;
              const bMatch = b.size.trim().toUpperCase() === desiredShopSize ? 0 : 1;
              if (aMatch !== bMatch) return aMatch - bMatch;
              const aUnsized = isUnsized(a.size) ? 0 : 1;
              const bUnsized = isUnsized(b.size) ? 0 : 1;
              if (aUnsized !== bUnsized) return aUnsized - bUnsized;
              return a.id - b.id;
            });

            let need = qty;
            let primaryVariant = orderedCandidates[0];
            let pickedPrimary = false;
            for (const candidate of orderedCandidates) {
              if (need <= 0) break;
              const avail = remainingAvailable.get(candidate.id) ?? 0;
              if (avail <= 0) continue;
              const take = Math.min(avail, need);
              remainingAvailable.set(candidate.id, avail - take);
              stockAllocations.push({ variantId: candidate.id, quantity: take });
              if (!pickedPrimary) {
                primaryVariant = candidate;
                pickedPrimary = true;
              }
              need -= take;
            }

            const unitPrice = primaryVariant.retailPrice;
            const lineTotal = unitPrice * qty;
            subtotal += lineTotal;

            preparedItems.push({
              variantId: primaryVariant.id,
              productTitle: product?.title || 'LM Footwear',
              sku: primaryVariant.sku,
              size: desiredShopSize,
              color: primaryVariant.color,
              quantity: qty,
              unitPrice,
              lineTotal,
            });
          } else {
            const available = remainingAvailable.get(variant.id) ?? 0;

            if (isWebsiteRetailOrder) {
              const shopAvailable = remainingShopAvailable.get(variant.id) ?? 0;
              if (shopAvailable < qty) {
                throw new Error(
                  `Insufficient website shop stock for ${product?.title || variant.sku} (Size ${variant.size}). Available in Shop: ${shopAvailable}`
                );
              }
              remainingShopAvailable.set(variant.id, shopAvailable - qty);
            } else if (available < qty) {
              throw new Error(
                `Insufficient stock for ${product?.title || variant.sku} (Size ${variant.size}). Available: ${available}`
              );
            }

            remainingAvailable.set(variant.id, Math.max(0, available - qty));
            stockAllocations.push({ variantId: variant.id, quantity: qty });

            const unitPrice =
              params.orderType === 'WHOLESALE'
                ? variant.wholesalePrice
                : variant.retailPrice;
            const lineTotal = unitPrice * qty;
            subtotal += lineTotal;

            preparedItems.push({
              variantId: variant.id,
              productTitle: product?.title || 'LM Footwear',
              sku: variant.sku,
              size:
                params.orderType === 'WHOLESALE'
                  ? ''
                  : reqItem.size !== undefined
                    ? String(reqItem.size).trim()
                    : variant.size,
              color: variant.color,
              quantity: qty,
              unitPrice,
              lineTotal,
            });
          }
        }
      }

      if (params.orderType === 'WHOLESALE' && !params.createdByAdminUid) {
        const totalUnits = preparedItems.reduce((s, i) => s + i.quantity, 0);
        if (totalUnits < 6) {
          throw new Error('Wholesale orders require a minimum of 6 total pairs.');
        }
      }

      const discountAmount = Math.max(
        0,
        Math.min(subtotal, Math.trunc(params.discountAmount || 0))
      );
      const shippingFee =
        params.shippingFeeOverride !== undefined
          ? params.shippingFeeOverride
          : params.orderType === 'WHOLESALE'
          ? 0
          : subtotal >= 5000
          ? 0
          : 120;
      const beforeLess = Math.max(0, subtotal - discountAmount + shippingFee);
      const lessAmount = Math.max(
        0,
        Math.min(beforeLess, Math.trunc(params.lessAmount || 0))
      );
      const totalAmount = Math.max(0, beforeLess - lessAmount);

      const rawPaidInput =
        params.paidAmount !== undefined
          ? Math.max(0, Math.trunc(Number(params.paidAmount) || 0))
          : targetStatus === 'COMPLETED'
          ? totalAmount
          : 0;

      // Compute buyer's previous unpaid due (for WHOLESALE orders) before inserting the new order
      let previousDue = 0;
      let priorUnpaidOrders: Array<typeof orders.$inferSelect> = [];
      if (params.orderType === 'WHOLESALE' && !isWebsiteWholesalePending) {
        const [buyerRow] = await tx
          .select()
          .from(users)
          .where(eq(users.id, params.buyerUserId))
          .limit(1);

        if (buyerRow && buyerRow.role === 'WHOLESALER') {
          const allPrior = await tx
            .select()
            .from(orders)
            .where(
              and(
                eq(orders.orderType, 'WHOLESALE'),
                eq(orders.userId, buyerRow.id)
              )
            )
            .orderBy(asc(orders.createdAt), asc(orders.id));
          priorUnpaidOrders = allPrior.filter(
            (o) =>
              o.status !== 'PENDING' &&
              o.status !== 'CANCELLED' &&
              o.status !== 'RETURNED' &&
              (o.dueAmount || 0) > 0
          );
          previousDue = priorUnpaidOrders.reduce(
            (sum, o) => sum + Math.max(0, o.dueAmount || 0),
            0
          );
        } else {
          const normName = (params.customerName || '').trim().toLowerCase();
          const normPhone = (params.customerPhone || '').trim().toLowerCase();
          const isAnonymousWalkIn =
            (!normName || normName === 'walk-in wholesale buyer') &&
            (!normPhone || normPhone === 'n/a');
          if (!isAnonymousWalkIn) {
            const candidateWholesale = await tx
              .select()
              .from(orders)
              .where(eq(orders.orderType, 'WHOLESALE'))
              .orderBy(asc(orders.createdAt), asc(orders.id));
            const allUsers = await tx.select().from(users);
            const wholesalerUserIds = new Set(
              allUsers.filter((u) => u.role === 'WHOLESALER').map((u) => u.id)
            );
            priorUnpaidOrders = candidateWholesale.filter((o) => {
              if (
                o.status === 'PENDING' ||
                o.status === 'CANCELLED' ||
                o.status === 'RETURNED' ||
                (o.dueAmount || 0) <= 0
              ) {
                return false;
              }
              if (wholesalerUserIds.has(o.userId)) return false;
              const oName = (o.customerName || 'Walk-in Wholesale Buyer').trim().toLowerCase();
              const oPhone = (o.customerPhone || 'N/A').trim().toLowerCase();
              return oName === normName && oPhone === normPhone;
            });
            previousDue = priorUnpaidOrders.reduce(
              (sum, o) => sum + Math.max(0, o.dueAmount || 0),
              0
            );
          }
        }
      }

      const paidAmount = Math.max(0, Math.min(totalAmount, rawPaidInput));
      const dueAmount = Math.max(0, totalAmount - paidAmount);
      const paymentStatus =
        paidAmount >= totalAmount && totalAmount > 0
          ? 'PAID'
          : paidAmount > 0
          ? 'PARTIAL_PAID'
          : 'UNPAID';
      const courierCharge = Math.max(0, Math.trunc(params.courierCharge || 0));

      // Apply any payment beyond the current bill toward prior unpaid wholesale orders (FIFO)
      let appliedToPrevious = 0;
      if (
        params.orderType === 'WHOLESALE' &&
        !isWebsiteWholesalePending &&
        rawPaidInput > totalAmount &&
        previousDue > 0
      ) {
        let excessRemaining = Math.min(previousDue, rawPaidInput - totalAmount);
        for (const prior of priorUnpaidOrders) {
          if (excessRemaining <= 0) break;
          const priorDue = Math.max(0, prior.dueAmount || 0);
          if (priorDue <= 0) continue;
          const take = Math.min(priorDue, excessRemaining);
          const nextPaid = (prior.paidAmount || 0) + take;
          const nextDue = Math.max(0, (prior.totalAmount || 0) - nextPaid);
          const nextPayStatus = nextDue === 0 ? 'PAID' : 'PARTIAL_PAID';
          await tx
            .update(orders)
            .set({
              paidAmount: nextPaid,
              dueAmount: nextDue,
              paymentStatus: nextPayStatus,
            })
            .where(eq(orders.id, prior.id));
          appliedToPrevious += take;
          excessRemaining -= take;
        }
      }

      const cashPaidNow = paidAmount + appliedToPrevious;
      const totalPayableWithPrevious = totalAmount + previousDue;
      const totalDueWithPrevious = Math.max(0, totalPayableWithPrevious - cashPaidNow);

      const [createdOrder] = await tx
        .insert(orders)
        .values({
          orderNumber: orderNum,
          orderType: params.orderType,
          userId: params.buyerUserId,
          createdByAdminUid: params.createdByAdminUid || null,
          customerName: params.customerName,
          customerPhone: params.customerPhone,
          shippingAddress: params.shippingAddress,
          paymentMethod: params.paymentMethod || 'COD',
          paymentStatus,
          status: targetStatus,
          subtotal,
          discountAmount,
          lessAmount,
          shippingFee,
          courierCharge,
          totalAmount,
          paidAmount,
          dueAmount,
          note: params.note || '',
          completedAt: targetStatus === 'COMPLETED' ? new Date() : null,
        })
        .returning();

      await tx.insert(orderItems).values(
        preparedItems.map((item) => ({
          orderId: createdOrder.id,
          ...item,
        }))
      );

      // Pending website wholesale orders do NOT reserve or deduct product stock until Admin confirms.
      if (!isWebsiteWholesalePending) {
        // Aggregate per variantId so each variant gets one clean atomic update & movement record
        const mergedAllocations = new Map<number, number>();
        for (const alloc of stockAllocations) {
          mergedAllocations.set(
            alloc.variantId,
            (mergedAllocations.get(alloc.variantId) || 0) + alloc.quantity
          );
        }

        for (const [variantId, takeQty] of mergedAllocations.entries()) {
          if (targetStatus === 'COMPLETED' || targetStatus === 'CONFIRMED') {
            await tx
              .update(productVariants)
              .set({
                stockQty: sql`${productVariants.stockQty} - ${takeQty}`,
                ...(isWebsiteRetailOrder
                  ? { shopQty: sql`GREATEST(0, ${productVariants.shopQty} - ${takeQty})` }
                  : {
                      shopQty: sql`LEAST(${productVariants.shopQty}, GREATEST(0, (${productVariants.stockQty} - ${takeQty}) - ${productVariants.reservedQty} - ${productVariants.quotationQty}))`,
                    }),
              })
              .where(eq(productVariants.id, variantId));

            await tx.insert(stockMovements).values({
              variantId,
              type: 'OUT',
              quantity: -takeQty,
              reference: createdOrder.orderNumber,
              note: `${params.orderType} order ${targetStatus.toLowerCase()}`,
              createdByUid: params.createdByAdminUid || 'customer',
            });
          } else {
            await tx
              .update(productVariants)
              .set({
                reservedQty: sql`${productVariants.reservedQty} + ${takeQty}`,
                ...(isWebsiteRetailOrder
                  ? { shopQty: sql`GREATEST(0, ${productVariants.shopQty} - ${takeQty})` }
                  : {
                      shopQty: sql`LEAST(${productVariants.shopQty}, GREATEST(0, ${productVariants.stockQty} - (${productVariants.reservedQty} + ${takeQty}) - ${productVariants.quotationQty}))`,
                    }),
              })
              .where(eq(productVariants.id, variantId));

            await tx.insert(stockMovements).values({
              variantId,
              type: 'RESERVE',
              quantity: takeQty,
              reference: createdOrder.orderNumber,
              note: `${params.orderType} order stock reserved`,
              createdByUid: params.createdByAdminUid || 'customer',
            });
          }
        }

        // Sync products.shopSizesJson so Website Shop allocations stay accurate and never exceed remaining warehouse stock
        for (const prod of linkedProducts) {
          const list = shopSizesByProduct.get(prod.id) || [];
          if (list.length === 0) continue;
          const pVariants = variantsByProduct.get(prod.id) || [];
          const newTotalAvailable = pVariants.reduce(
            (sum, v) => sum + Math.max(0, remainingAvailable.get(v.id) ?? 0),
            0
          );
          const totalConfigured = list.reduce((sum, s) => sum + s.qty, 0);
          if (shopSizesChanged.has(prod.id) || totalConfigured > newTotalAvailable) {
            let budget = newTotalAvailable;
            const clampedList = list
              .map((entry) => {
                const keep = Math.max(0, Math.min(entry.qty, budget));
                budget = Math.max(0, budget - keep);
                return { size: entry.size, qty: keep };
              })
              .filter((entry) => entry.qty > 0);
            await tx
              .update(products)
              .set({ shopSizesJson: clampedList })
              .where(eq(products.id, prod.id));
          }
        }
      }

      let generatedMemo = null;
      if (targetStatus === 'COMPLETED') {
        const [shopCfg] = await tx.select().from(shopSettings).orderBy(asc(shopSettings.id)).limit(1);
        const sellerCfg = shopCfg || DEFAULT_SHOP_SETTINGS;
        const memoNumber = `MEMO-${new Date().getFullYear()}-${String(
          createdOrder.id
        ).padStart(5, '0')}`;
        const snapshot = {
          memoNumber,
          orderNumber: createdOrder.orderNumber,
          orderType: createdOrder.orderType,
          issuedAt: new Date().toISOString(),
          seller: {
            brand: sellerCfg.shopName || DEFAULT_SHOP_SETTINGS.shopName,
            proprietorName: sellerCfg.proprietorName || '',
            tagline: sellerCfg.tagline || DEFAULT_SHOP_SETTINGS.tagline,
            address: sellerCfg.address || DEFAULT_SHOP_SETTINGS.address,
            phone: sellerCfg.phone || DEFAULT_SHOP_SETTINGS.phone,
            email: sellerCfg.email || DEFAULT_SHOP_SETTINGS.email,
            logoUrl: sellerCfg.logoUrl || '',
            website: sellerCfg.website || '',
            footerNote: sellerCfg.memoFooterNote || DEFAULT_SHOP_SETTINGS.memoFooterNote,
          },
          buyer: {
            name: createdOrder.customerName,
            phone: createdOrder.customerPhone,
            address: createdOrder.shippingAddress,
          },
          paymentMethod: createdOrder.paymentMethod,
          createdByAdmin: Boolean(createdOrder.createdByAdminUid),
          items: preparedItems,
          subtotal,
          discountAmount,
          lessAmount,
          shippingFee,
          totalAmount,
          paidAmount,
          dueAmount,
          ...(previousDue > 0
            ? {
                previousDue,
                cashPaidNow,
                totalPayableWithPrevious,
                totalDueWithPrevious,
              }
            : {}),
          note: createdOrder.note,
        };

        const [memo] = await tx
          .insert(invoiceMemos)
          .values({
            memoNumber,
            orderId: createdOrder.id,
            snapshotJson: snapshot,
          })
          .returning();
        generatedMemo = memo;

        const ledgerCashCollected = paidAmount + appliedToPrevious;
        if (ledgerCashCollected > 0) {
          await tx.insert(ledgerEntries).values({
            invoiceNo: memoNumber,
            type: 'CREDIT',
            description:
              appliedToPrevious > 0
                ? `জুতা বিক্রি ও পূর্বের বকেয়া আদায় (পাইকারি: ${createdOrder.customerName})`
                : `জুতা বিক্রি (${params.orderType === 'WHOLESALE' ? 'পাইকারি' : 'খুচরা'}: ${createdOrder.customerName})`,
            debit: 0,
            credit: ledgerCashCollected,
            createdByUid: params.createdByAdminUid || 'system',
          });
        }
      }

      return { order: createdOrder, items: preparedItems, memo: generatedMemo };
    });
  } catch (error: any) {
    console.error('createOrderTransaction failed:', error);
    throw new Error(error?.message || 'Failed to place order.', { cause: error });
  }
}

async function runOrderStatusTransitionInTx(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  orderId: number,
  nextStatus: 'PENDING' | 'CONFIRMED' | 'SHIPPED' | 'COMPLETED' | 'CANCELLED',
  adminUid: string,
  courierCharge?: number
) {
  const [existing] = await tx
    .select()
    .from(orders)
    .where(eq(orders.id, orderId));

  if (!existing) {
    throw new Error('Order not found.');
  }

  if (existing.status === nextStatus) {
    return { order: existing, memo: null };
  }

  if (
    existing.status === 'CANCELLED' ||
    existing.status === 'RETURNED' ||
    existing.status === 'PARTIAL_RETURN'
  ) {
    throw new Error('Cancelled or returned orders cannot change status here.');
  }

  const items = await tx
    .select()
    .from(orderItems)
    .where(eq(orderItems.orderId, orderId));

  const wasReserved = existing.status === 'PENDING';
  const wasDeducted = ['CONFIRMED', 'SHIPPED', 'COMPLETED'].includes(existing.status);
  const willDeduct = ['CONFIRMED', 'SHIPPED', 'COMPLETED'].includes(nextStatus);

  const existingMovements = await tx
    .select()
    .from(stockMovements)
    .where(eq(stockMovements.reference, existing.orderNumber));

  if (wasReserved && willDeduct) {
    const reserveMoves = existingMovements.filter((m) => m.type === 'RESERVE');
    if (reserveMoves.length > 0) {
      for (const m of reserveMoves) {
        const qty = Math.abs(m.quantity);
        await tx
          .update(productVariants)
          .set({
            stockQty: sql`GREATEST(0, ${productVariants.stockQty} - ${qty})`,
            reservedQty: sql`GREATEST(0, ${productVariants.reservedQty} - ${qty})`,
          })
          .where(eq(productVariants.id, m.variantId));

        await tx.insert(stockMovements).values({
          variantId: m.variantId,
          type: 'OUT',
          quantity: -qty,
          reference: existing.orderNumber,
          note: `Order moved from ${existing.status} to ${nextStatus}`,
          createdByUid: adminUid,
        });
      }
    } else {
      // Website wholesale pending order: stock was NOT reserved when created, so validate & deduct now!
      const itemVariantIds = [...new Set(items.map((i) => i.variantId))];
      const itemVariants = itemVariantIds.length
        ? await tx
            .select()
            .from(productVariants)
            .where(inArray(productVariants.id, itemVariantIds))
        : [];
      const relatedProductIds = [...new Set(itemVariants.map((v) => v.productId))];
      const allProdVariants = relatedProductIds.length
        ? await tx
            .select()
            .from(productVariants)
            .where(
              and(
                inArray(productVariants.productId, relatedProductIds),
                eq(productVariants.isActive, true)
              )
            )
            .orderBy(asc(productVariants.id))
        : [];

      const variantById = new Map<number, (typeof allProdVariants)[number]>();
      for (const v of itemVariants) variantById.set(v.id, v);
      for (const v of allProdVariants) variantById.set(v.id, v);

      const variantsByProduct = new Map<number, Array<(typeof allProdVariants)[number]>>();
      for (const v of allProdVariants) {
        const list = variantsByProduct.get(v.productId) || [];
        list.push(v);
        variantsByProduct.set(v.productId, list);
      }

      const remainingAvail = new Map<number, number>();
      for (const v of variantById.values()) {
        remainingAvail.set(
          v.id,
          Math.max(0, v.stockQty - v.reservedQty - (v.quotationQty ?? 0))
        );
      }

      const isUnsized = (sz?: string | null) => {
        const clean = String(sz || '').trim().toUpperCase();
        return clean === '' || clean === '—' || clean === 'CARTON' || clean === 'ASSORTED';
      };

      const deductByVariant = new Map<number, number>();

      for (const item of items) {
        const baseVar = variantById.get(item.variantId);
        if (!baseVar) {
          throw new Error(`Product variant for ${item.productTitle} was not found.`);
        }
        const candidates =
          existing.orderType === 'WHOLESALE'
            ? [...(variantsByProduct.get(baseVar.productId) || [baseVar])].sort((a, b) => {
                if (a.id === item.variantId) return -1;
                if (b.id === item.variantId) return 1;
                const aUn = isUnsized(a.size) ? 0 : 1;
                const bUn = isUnsized(b.size) ? 0 : 1;
                if (aUn !== bUn) return aUn - bUn;
                return a.id - b.id;
              })
            : [baseVar];

        const totalAvail = candidates.reduce(
          (sum, v) => sum + (remainingAvail.get(v.id) ?? 0),
          0
        );
        if (totalAvail < item.quantity) {
          throw new Error(
            `Insufficient stock for ${item.productTitle}. Available: ${totalAvail}, Requested: ${item.quantity}`
          );
        }

        let need = item.quantity;
        for (const c of candidates) {
          if (need <= 0) break;
          const avail = remainingAvail.get(c.id) ?? 0;
          if (avail <= 0) continue;
          const take = Math.min(avail, need);
          remainingAvail.set(c.id, avail - take);
          deductByVariant.set(c.id, (deductByVariant.get(c.id) || 0) + take);
          need -= take;
        }
      }

      for (const [variantId, takeQty] of deductByVariant.entries()) {
        await tx
          .update(productVariants)
          .set({
            stockQty: sql`GREATEST(0, ${productVariants.stockQty} - ${takeQty})`,
            shopQty: sql`LEAST(${productVariants.shopQty}, GREATEST(0, (${productVariants.stockQty} - ${takeQty}) - ${productVariants.reservedQty} - ${productVariants.quotationQty}))`,
          })
          .where(eq(productVariants.id, variantId));

        await tx.insert(stockMovements).values({
          variantId,
          type: 'OUT',
          quantity: -takeQty,
          reference: existing.orderNumber,
          note: `Order confirmed (${existing.status} -> ${nextStatus})`,
          createdByUid: adminUid,
        });
      }

      if (relatedProductIds.length > 0) {
        const linkedProducts = await tx
          .select()
          .from(products)
          .where(inArray(products.id, relatedProductIds));
        for (const prod of linkedProducts) {
          const list = Array.isArray(prod.shopSizesJson) ? prod.shopSizesJson : [];
          if (list.length === 0) continue;
          const pVars = variantsByProduct.get(prod.id) || [];
          const newTotalAvail = pVars.reduce(
            (sum, v) => sum + Math.max(0, remainingAvail.get(v.id) ?? 0),
            0
          );
          const totalConfigured = list.reduce((s, e) => s + Number(e?.qty || 0), 0);
          if (totalConfigured > newTotalAvail) {
            let budget = newTotalAvail;
            const clamped = list
              .map((entry) => {
                const keep = Math.max(0, Math.min(Math.trunc(Number(entry?.qty || 0)), budget));
                budget = Math.max(0, budget - keep);
                return { size: String(entry?.size || '').trim().toUpperCase(), qty: keep };
              })
              .filter((e) => e.size && e.qty > 0);
            await tx
              .update(products)
              .set({ shopSizesJson: clamped })
              .where(eq(products.id, prod.id));
          }
        }
      }
    }
  } else if (nextStatus === 'CANCELLED') {
    const isWebsiteRetailOrder =
      existing.orderType === 'RETAIL' && !existing.createdByAdminUid;
    const sourceMoves = existingMovements.filter(
      (m) => m.type === (wasReserved ? 'RESERVE' : 'OUT')
    );

    // Only restore stock/reservedQty if stock was actually deducted or reserved previously
    if (wasDeducted || sourceMoves.length > 0) {
      const toRestore =
        sourceMoves.length > 0
          ? sourceMoves.map((m) => ({
              variantId: m.variantId,
              quantity: Math.abs(m.quantity),
            }))
          : items.map((i) => ({ variantId: i.variantId, quantity: i.quantity }));

      for (const row of toRestore) {
        const [vRow] = await tx
          .select({ productId: productVariants.productId, size: productVariants.size })
          .from(productVariants)
          .where(eq(productVariants.id, row.variantId))
          .limit(1);
        const prodRow = vRow
          ? (
              await tx
                .select({ shopSizesJson: products.shopSizesJson })
                .from(products)
                .where(eq(products.id, vRow.productId))
                .limit(1)
            )[0]
          : null;
        const isUnsizedSize = (sz?: string | null) => {
          const clean = String(sz || '').trim().toUpperCase();
          return clean === '' || clean === '—' || clean === 'CARTON' || clean === 'ASSORTED';
        };
        const usesShopSizesJson =
          Array.isArray(prodRow?.shopSizesJson) && prodRow.shopSizesJson.length > 0;
        const restoreVariantShopQty =
          isWebsiteRetailOrder && !usesShopSizesJson && !isUnsizedSize(vRow?.size);

        if (wasReserved) {
          await tx
            .update(productVariants)
            .set({
              reservedQty: sql`GREATEST(0, ${productVariants.reservedQty} - ${row.quantity})`,
              ...(restoreVariantShopQty
                ? { shopQty: sql`${productVariants.shopQty} + ${row.quantity}` }
                : {}),
            })
            .where(eq(productVariants.id, row.variantId));
        } else if (wasDeducted) {
          await tx
            .update(productVariants)
            .set({
              stockQty: sql`${productVariants.stockQty} + ${row.quantity}`,
              ...(restoreVariantShopQty
                ? { shopQty: sql`${productVariants.shopQty} + ${row.quantity}` }
                : {}),
            })
            .where(eq(productVariants.id, row.variantId));
        }

        await tx.insert(stockMovements).values({
          variantId: row.variantId,
          type: 'RELEASE',
          quantity: row.quantity,
          reference: existing.orderNumber,
          note: `Order cancelled from ${existing.status}`,
          createdByUid: adminUid,
        });
      }

      // Restore shopSizesJson entries if a website retail order used product-level shopSizesJson
      if (isWebsiteRetailOrder && items.length > 0) {
        const isUnsizedLabel = (sz?: string | null) => {
          const clean = String(sz || '').trim().toUpperCase();
          return clean === '' || clean === '—' || clean === 'CARTON' || clean === 'ASSORTED';
        };
        for (const it of items) {
          const [vInfo] = await tx
            .select({ productId: productVariants.productId, size: productVariants.size })
            .from(productVariants)
            .where(eq(productVariants.id, it.variantId))
            .limit(1);
          if (!vInfo) continue;
          if (!isUnsizedLabel(vInfo.size)) continue;
          if (!it.size || isUnsizedLabel(it.size)) continue;
          const [pInfo] = await tx
            .select({ shopSizesJson: products.shopSizesJson })
            .from(products)
            .where(eq(products.id, vInfo.productId))
            .limit(1);
          if (!pInfo) continue;
          const curList = Array.isArray(pInfo.shopSizesJson) ? [...pInfo.shopSizesJson] : [];
          const szKey = it.size.trim().toUpperCase();
          const existingIdx = curList.findIndex((s) => s.size.toUpperCase() === szKey);
          if (existingIdx >= 0) {
            curList[existingIdx] = {
              size: szKey,
              qty: curList[existingIdx].qty + it.quantity,
            };
          } else {
            curList.push({ size: szKey, qty: it.quantity });
          }
          await tx
            .update(products)
            .set({ shopSizesJson: curList })
            .where(eq(products.id, vInfo.productId));
        }
      }
    }
  }

  const nextPaid =
    nextStatus === 'COMPLETED' && existing.paidAmount === 0 && existing.dueAmount === 0
      ? existing.totalAmount
      : existing.paidAmount;
  const nextDue =
    nextStatus === 'COMPLETED'
      ? Math.max(0, existing.totalAmount - nextPaid)
      : existing.dueAmount;
  const nextPaymentStatus =
    nextPaid >= existing.totalAmount && existing.totalAmount > 0
      ? 'PAID'
      : nextPaid > 0
      ? 'PARTIAL_PAID'
      : existing.paymentStatus || 'UNPAID';
  const nextCourierCharge =
    courierCharge !== undefined
      ? Math.max(0, Math.trunc(courierCharge))
      : existing.courierCharge;

  const [updated] = await tx
    .update(orders)
    .set({
      status: nextStatus,
      courierCharge: nextCourierCharge,
      ...(nextStatus === 'COMPLETED'
        ? {
            completedAt: new Date(),
            paidAmount: nextPaid,
            dueAmount: nextDue,
            paymentStatus: nextPaymentStatus,
          }
        : {}),
    })
    .where(eq(orders.id, orderId))
    .returning();

  let memo = null;
  if (nextStatus === 'COMPLETED') {
    const existingMemo = await tx
      .select()
      .from(invoiceMemos)
      .where(eq(invoiceMemos.orderId, orderId));

    if (existingMemo.length > 0) {
      memo = existingMemo[0];
    } else {
      const [shopCfg] = await tx.select().from(shopSettings).orderBy(asc(shopSettings.id)).limit(1);
      const sellerCfg = shopCfg || DEFAULT_SHOP_SETTINGS;
      const memoNumber = `MEMO-${new Date().getFullYear()}-${String(
        existing.id
      ).padStart(5, '0')}`;
      const snapshot = {
        memoNumber,
        orderNumber: existing.orderNumber,
        orderType: existing.orderType,
        issuedAt: new Date().toISOString(),
        seller: {
          brand: sellerCfg.shopName || DEFAULT_SHOP_SETTINGS.shopName,
          proprietorName: sellerCfg.proprietorName || '',
          tagline: sellerCfg.tagline || DEFAULT_SHOP_SETTINGS.tagline,
          address: sellerCfg.address || DEFAULT_SHOP_SETTINGS.address,
          phone: sellerCfg.phone || DEFAULT_SHOP_SETTINGS.phone,
          email: sellerCfg.email || DEFAULT_SHOP_SETTINGS.email,
          logoUrl: sellerCfg.logoUrl || '',
          website: sellerCfg.website || '',
          footerNote: sellerCfg.memoFooterNote || DEFAULT_SHOP_SETTINGS.memoFooterNote,
        },
        buyer: {
          name: existing.customerName,
          phone: existing.customerPhone,
          address: existing.shippingAddress,
        },
        paymentMethod: existing.paymentMethod,
        createdByAdmin: Boolean(existing.createdByAdminUid),
        items,
        subtotal: existing.subtotal,
        discountAmount: existing.discountAmount,
        lessAmount: existing.lessAmount,
        shippingFee: existing.shippingFee,
        totalAmount: existing.totalAmount,
        paidAmount: nextPaid,
        dueAmount: nextDue,
        note: existing.note,
      };

      const [createdMemo] = await tx
        .insert(invoiceMemos)
        .values({
          memoNumber,
          orderId: existing.id,
          snapshotJson: snapshot,
        })
        .returning();
      memo = createdMemo;

      if (nextPaid > 0) {
        await tx.insert(ledgerEntries).values({
          invoiceNo: memoNumber,
          type: 'CREDIT',
          description: `জুতা বিক্রি (${existing.orderType === 'WHOLESALE' ? 'পাইকারি' : 'খুচরা'}: ${existing.customerName})`,
          debit: 0,
          credit: nextPaid,
          createdByUid: adminUid,
        });
      }
    }
  }

  return { order: updated, memo };
}

export async function updateOrderStatusTransaction(
  orderId: number,
  nextStatus: 'PENDING' | 'CONFIRMED' | 'SHIPPED' | 'COMPLETED' | 'CANCELLED',
  adminUid: string,
  courierCharge?: number
) {
  try {
    return await db.transaction(async (tx) => {
      return await runOrderStatusTransitionInTx(tx, orderId, nextStatus, adminUid, courierCharge);
    });
  } catch (error: any) {
    console.error('updateOrderStatusTransaction failed:', error);
    throw new Error(error?.message || 'Failed to update order status.', {
      cause: error,
    });
  }
}

export async function updateAdminOrderTransaction(params: {
  orderId: number;
  customerName?: string;
  customerPhone?: string;
  shippingAddress?: string;
  paymentMethod?: string;
  discountAmount?: number;
  lessAmount?: number;
  shippingFee?: number;
  paidAmount?: number;
  note?: string;
  items: Array<{
    productId?: number;
    variantId?: number;
    quantity: number;
    unitPrice?: number;
    size?: string;
  }>;
  confirmAfterSave?: boolean;
  adminUid: string;
}) {
  try {
    return await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(orders)
        .where(eq(orders.id, params.orderId));

      if (!existing) {
        throw new Error('Order not found.');
      }

      if (existing.status !== 'PENDING') {
        throw new Error('শুধুমাত্র অপেক্ষমাণ (PENDING) অর্ডারের পণ্য ও তথ্য এডিট করা যাবে।');
      }

      const existingMoves = await tx
        .select()
        .from(stockMovements)
        .where(eq(stockMovements.reference, existing.orderNumber));
      if (existingMoves.some((m) => m.type === 'RESERVE' || m.type === 'OUT')) {
        throw new Error('এই অর্ডারের স্টক ইতোমধ্যে বুক/সমন্বয় করা হয়েছে, তাই এডিট করা যাবে না।');
      }

      if (!Array.isArray(params.items) || params.items.length === 0) {
        throw new Error('অর্ডারে কমপক্ষে একটি পণ্য থাকতে হবে।');
      }

      const reqVariantIds = [
        ...new Set(
          params.items
            .map((i) => Number(i.variantId))
            .filter((id) => Number.isInteger(id) && id > 0)
        ),
      ];
      const reqProductIds = [
        ...new Set(
          params.items
            .map((i) => Number(i.productId))
            .filter((id) => Number.isInteger(id) && id > 0)
        ),
      ];

      const explicitVariants = reqVariantIds.length
        ? await tx
            .select()
            .from(productVariants)
            .where(inArray(productVariants.id, reqVariantIds))
        : [];
      const allRelatedProdIds = [
        ...new Set([...reqProductIds, ...explicitVariants.map((v) => v.productId)]),
      ];
      const allProdVariants = allRelatedProdIds.length
        ? await tx
            .select()
            .from(productVariants)
            .where(
              and(
                inArray(productVariants.productId, allRelatedProdIds),
                eq(productVariants.isActive, true)
              )
            )
            .orderBy(asc(productVariants.id))
        : [];
      const linkedProducts = allRelatedProdIds.length
        ? await tx
            .select()
            .from(products)
            .where(inArray(products.id, allRelatedProdIds))
        : [];

      const variantMap = new Map<number, (typeof allProdVariants)[number]>();
      for (const v of explicitVariants) variantMap.set(v.id, v);
      for (const v of allProdVariants) variantMap.set(v.id, v);

      const variantsByProd = new Map<number, Array<(typeof allProdVariants)[number]>>();
      for (const v of allProdVariants) {
        const list = variantsByProd.get(v.productId) || [];
        list.push(v);
        variantsByProd.set(v.productId, list);
      }
      const productMap = new Map(linkedProducts.map((p) => [p.id, p]));

      const preparedItems: Array<{
        variantId: number;
        productTitle: string;
        sku: string;
        size: string;
        color: string;
        quantity: number;
        unitPrice: number;
        lineTotal: number;
      }> = [];
      let subtotal = 0;

      for (const reqItem of params.items) {
        const qty = Math.trunc(Number(reqItem.quantity || 0));
        if (!Number.isFinite(qty) || qty <= 0) {
          throw new Error('পণের পরিমাণ ০-এর বেশি হতে হবে।');
        }
        const vId = Number(reqItem.variantId);
        const pId = Number(reqItem.productId);

        let pickedVariant =
          Number.isInteger(vId) && vId > 0 ? variantMap.get(vId) : undefined;
        if (!pickedVariant && Number.isInteger(pId) && pId > 0) {
          pickedVariant = (variantsByProd.get(pId) || [])[0];
        }
        if (!pickedVariant) {
          throw new Error('নির্বাচিত পণ্যটি ইনভেন্টরিতে পাওয়া যায়নি।');
        }
        const prod = productMap.get(pickedVariant.productId);
        const pVars = variantsByProd.get(pickedVariant.productId) || [pickedVariant];
        const defaultPrice =
          existing.orderType === 'WHOLESALE'
            ? Math.min(...pVars.map((v) => v.wholesalePrice))
            : pickedVariant.retailPrice;
        const unitPrice =
          reqItem.unitPrice !== undefined &&
          reqItem.unitPrice !== null &&
          Number.isFinite(Number(reqItem.unitPrice)) &&
          Number(reqItem.unitPrice) >= 0
            ? Math.round(Number(reqItem.unitPrice))
            : defaultPrice;
        const lineTotal = unitPrice * qty;
        subtotal += lineTotal;

        preparedItems.push({
          variantId: pickedVariant.id,
          productTitle: prod?.title || 'LM Footwear',
          sku: pickedVariant.sku,
          size:
            existing.orderType === 'WHOLESALE'
              ? ''
              : reqItem.size !== undefined
              ? String(reqItem.size).trim()
              : pickedVariant.size,
          color: pickedVariant.color,
          quantity: qty,
          unitPrice,
          lineTotal,
        });
      }

      const discountAmount = Math.max(
        0,
        Math.min(
          subtotal,
          Math.trunc(
            params.discountAmount !== undefined
              ? params.discountAmount
              : existing.discountAmount || 0
          )
        )
      );
      const shippingFee = Math.max(
        0,
        Math.trunc(
          params.shippingFee !== undefined ? params.shippingFee : existing.shippingFee || 0
        )
      );
      const beforeLess = Math.max(0, subtotal - discountAmount + shippingFee);
      const lessAmount = Math.max(
        0,
        Math.min(
          beforeLess,
          Math.trunc(
            params.lessAmount !== undefined ? params.lessAmount : existing.lessAmount || 0
          )
        )
      );
      const totalAmount = Math.max(0, beforeLess - lessAmount);
      const paidAmount = Math.max(
        0,
        Math.min(
          totalAmount,
          Math.trunc(
            params.paidAmount !== undefined ? params.paidAmount : existing.paidAmount || 0
          )
        )
      );
      const dueAmount = Math.max(0, totalAmount - paidAmount);
      const paymentStatus =
        paidAmount >= totalAmount && totalAmount > 0
          ? 'PAID'
          : paidAmount > 0
          ? 'PARTIAL_PAID'
          : 'UNPAID';

      await tx.delete(orderItems).where(eq(orderItems.orderId, existing.id));
      const insertedItems = await tx
        .insert(orderItems)
        .values(
          preparedItems.map((it) => ({
            orderId: existing.id,
            ...it,
          }))
        )
        .returning();

      const [updatedOrder] = await tx
        .update(orders)
        .set({
          customerName:
            params.customerName !== undefined && params.customerName.trim()
              ? params.customerName.trim()
              : existing.customerName,
          customerPhone:
            params.customerPhone !== undefined && params.customerPhone.trim()
              ? params.customerPhone.trim()
              : existing.customerPhone,
          shippingAddress:
            params.shippingAddress !== undefined && params.shippingAddress.trim()
              ? params.shippingAddress.trim()
              : existing.shippingAddress,
          paymentMethod:
            params.paymentMethod !== undefined && params.paymentMethod.trim()
              ? params.paymentMethod.trim()
              : existing.paymentMethod,
          note: params.note !== undefined ? params.note : existing.note,
          subtotal,
          discountAmount,
          lessAmount,
          shippingFee,
          totalAmount,
          paidAmount,
          dueAmount,
          paymentStatus,
        })
        .where(eq(orders.id, existing.id))
        .returning();

      if (params.confirmAfterSave) {
        const confirmed = await runOrderStatusTransitionInTx(
          tx,
          existing.id,
          'COMPLETED',
          params.adminUid
        );
        return {
          order: confirmed.order,
          items: insertedItems,
          memo: confirmed.memo,
        };
      }

      return { order: updatedOrder, items: insertedItems, memo: null };
    });
  } catch (error: any) {
    console.error('updateAdminOrderTransaction failed:', error);
    throw new Error(error?.message || 'Failed to update order.', { cause: error });
  }
}

export async function collectOrderDueTransaction(
  orderId: number,
  amount: number,
  method: string,
  adminUid: string
) {
  try {
    return await db.transaction(async (tx) => {
      const [existing] = await tx.select().from(orders).where(eq(orders.id, orderId));
      if (!existing) throw new Error('Order not found.');
      if (amount <= 0 || amount > existing.dueAmount) {
        throw new Error(`Invalid payment amount. Remaining due: ৳ ${existing.dueAmount}`);
      }

      const nextPaid = existing.paidAmount + amount;
      const nextDue = existing.dueAmount - amount;
      const nextPaymentStatus =
        existing.refundedAmount > 0
          ? existing.paymentStatus
          : nextDue === 0
          ? 'PAID'
          : 'PARTIAL_PAID';

      const [updated] = await tx
        .update(orders)
        .set({
          paidAmount: nextPaid,
          dueAmount: nextDue,
          paymentStatus: nextPaymentStatus,
        })
        .where(eq(orders.id, orderId))
        .returning();

      const [memo] = await tx
        .select()
        .from(invoiceMemos)
        .where(eq(invoiceMemos.orderId, orderId));

      await tx.insert(ledgerEntries).values({
        invoiceNo: memo?.memoNumber || existing.orderNumber,
        type: 'CREDIT',
        description: `বকেয়া আদায়: ${existing.customerName} (${method})`,
        debit: 0,
        credit: amount,
        createdByUid: adminUid,
      });

      return updated;
    });
  } catch (error: any) {
    console.error('collectOrderDueTransaction failed:', error);
    throw new Error(error?.message || 'Failed to collect due.', { cause: error });
  }
}

export async function collectWholesalerBulkDueTransaction(params: {
  userId?: number | null;
  customerName?: string;
  customerPhone?: string;
  amount: number;
  method: string;
  note?: string;
  adminUid: string;
}) {
  try {
    return await db.transaction(async (tx) => {
      const payAmount = Math.round(Number(params.amount || 0));
      if (!Number.isFinite(payAmount) || payAmount <= 0) {
        throw new Error('Valid positive payment amount is required.');
      }

      const methodLabel = String(params.method || 'Cash').trim() || 'Cash';
      const cleanNote = String(params.note || '').trim();

      const allWsOrders = await tx
        .select()
        .from(orders)
        .where(eq(orders.orderType, 'WHOLESALE'))
        .orderBy(asc(orders.createdAt), asc(orders.id));

      let buyerLabel = String(params.customerName || '').trim() || 'Wholesale Partner';
      let matchedOrders: typeof allWsOrders = [];

      if (params.userId && Number(params.userId) > 0) {
        const targetUserId = Math.trunc(Number(params.userId));
        const [uRow] = await tx
          .select()
          .from(users)
          .where(eq(users.id, targetUserId))
          .limit(1);
        if (!uRow) {
          throw new Error('Wholesaler account not found.');
        }
        buyerLabel = (uRow.companyName || uRow.name || buyerLabel).trim();
        matchedOrders = allWsOrders.filter(
          (o) =>
            o.userId === targetUserId &&
            o.status !== 'PENDING' &&
            o.status !== 'CANCELLED' &&
            o.status !== 'RETURNED' &&
            o.dueAmount > 0
        );
      } else {
        const normName = String(params.customerName || '').trim().toLowerCase();
        const normPhone = String(params.customerPhone || 'N/A').trim().toLowerCase();
        if (!normName) {
          throw new Error('Wholesaler name is required for walk-in due collection.');
        }

        const approvedUserRows = await tx
          .select({ id: users.id })
          .from(users)
          .where(and(eq(users.role, 'WHOLESALER'), eq(users.wholesalerStatus, 'APPROVED')));
        const approvedUserIds = new Set(approvedUserRows.map((u) => u.id));

        matchedOrders = allWsOrders.filter((o) => {
          if (approvedUserIds.has(o.userId)) return false;
          if (
            o.status === 'PENDING' ||
            o.status === 'CANCELLED' ||
            o.status === 'RETURNED' ||
            o.dueAmount <= 0
          ) {
            return false;
          }
          const oName = (o.customerName || 'Walk-in Wholesale Buyer').trim().toLowerCase();
          const oPhone = (o.customerPhone || 'N/A').trim().toLowerCase();
          return oName === normName && (normPhone === 'n/a' || normPhone === '' || oPhone === normPhone);
        });
      }

      const totalRemainingDue = matchedOrders.reduce((s, o) => s + (o.dueAmount || 0), 0);
      if (totalRemainingDue <= 0) {
        throw new Error('এই হোলসেলারের কোনো বকেয়া অবশিষ্ট নেই।');
      }
      if (payAmount > totalRemainingDue) {
        throw new Error(`আদায়কৃত টাকা মোট বকেয়ার (৳ ${totalRemainingDue}) চেয়ে বেশি হতে পারবে না।`);
      }

      const matchedOrderIds = matchedOrders.map((o) => o.id);
      const memoRows =
        matchedOrderIds.length > 0
          ? await tx
              .select({ orderId: invoiceMemos.orderId, memoNumber: invoiceMemos.memoNumber })
              .from(invoiceMemos)
              .where(inArray(invoiceMemos.orderId, matchedOrderIds))
          : [];
      const memoMap = new Map(memoRows.map((m) => [m.orderId, m.memoNumber]));

      let remainingToAllocate = payAmount;
      const settledRefs: string[] = [];

      for (const ord of matchedOrders) {
        if (remainingToAllocate <= 0) break;
        const deduct = Math.min(remainingToAllocate, ord.dueAmount);
        if (deduct <= 0) continue;

        const nextPaid = ord.paidAmount + deduct;
        const nextDue = ord.dueAmount - deduct;
        const nextPaymentStatus =
          ord.refundedAmount > 0
            ? ord.paymentStatus
            : nextDue === 0
            ? 'PAID'
            : 'PARTIAL_PAID';

        await tx
          .update(orders)
          .set({
            paidAmount: nextPaid,
            dueAmount: nextDue,
            paymentStatus: nextPaymentStatus,
          })
          .where(eq(orders.id, ord.id));

        settledRefs.push(memoMap.get(ord.id) || ord.orderNumber);
        remainingToAllocate -= deduct;
      }

      const receiptNo = `DUE-WS-${Date.now().toString().slice(-6)}-${Math.floor(
        10 + Math.random() * 90
      )}`;
      const refsText = settledRefs.length > 0 ? ` [${settledRefs.join(', ')}]` : '';
      const noteText = cleanNote ? ` — ${cleanNote}` : '';

      const [ledgerRow] = await tx
        .insert(ledgerEntries)
        .values({
          invoiceNo: receiptNo,
          type: 'CREDIT',
          description: `বকেয়া আদায়: ${buyerLabel} (${methodLabel})${refsText}${noteText}`,
          debit: 0,
          credit: payAmount,
          createdByUid: params.adminUid,
        })
        .returning();

      return {
        receiptNo,
        collectedAmount: payAmount,
        remainingDue: totalRemainingDue - payAmount,
        settledRefs,
        ledgerEntry: ledgerRow,
      };
    });
  } catch (error: any) {
    console.error('collectWholesalerBulkDueTransaction failed:', error);
    throw new Error(error?.message || 'Failed to collect wholesaler bulk due.', {
      cause: error,
    });
  }
}

export async function processOrderReturnTransaction(params: {
  orderId: number;
  items: Array<{
    orderItemId: number;
    quantity: number;
    condition: 'RESELLABLE' | 'DAMAGED';
  }>;
  returnCourierFee?: number;
  refundAmount?: number;
  note?: string;
  adminUid: string;
}) {
  try {
    return await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(orders)
        .where(eq(orders.id, params.orderId));

      if (!existing) {
        throw new Error('Order not found.');
      }

      if (!['CONFIRMED', 'SHIPPED', 'COMPLETED', 'PARTIAL_RETURN'].includes(existing.status)) {
        throw new Error(
          `Cannot process return for an order in ${existing.status} status.`
        );
      }

      if (!Array.isArray(params.items) || params.items.length === 0) {
        throw new Error('Select at least one product quantity to return.');
      }

      const items = await tx
        .select()
        .from(orderItems)
        .where(eq(orderItems.orderId, params.orderId));

      if (!items.length) {
        throw new Error('Order has no items.');
      }

      const priorReturns = await tx
        .select()
        .from(orderReturns)
        .where(eq(orderReturns.orderId, params.orderId));

      const alreadyReturnedByItem = new Map<number, number>();
      for (const ret of priorReturns) {
        alreadyReturnedByItem.set(
          ret.orderItemId,
          (alreadyReturnedByItem.get(ret.orderItemId) || 0) + ret.quantity
        );
      }

      const itemById = new Map(items.map((it) => [it.id, it]));
      const variantIds = [...new Set(items.map((it) => it.variantId))];
      const variants = await tx
        .select()
        .from(productVariants)
        .where(inArray(productVariants.id, variantIds));
      const variantById = new Map(variants.map((v) => [v.id, v]));

      const batchQtyByItem = new Map<number, number>();
      const cleanedLines: Array<{
        orderItem: (typeof items)[number];
        variant: (typeof variants)[number] | undefined;
        quantity: number;
        condition: 'RESELLABLE' | 'DAMAGED';
        unitCost: number;
      }> = [];

      for (const reqLine of params.items) {
        const qty = Math.trunc(Number(reqLine.quantity || 0));
        if (qty <= 0) continue;
        const orderItem = itemById.get(Number(reqLine.orderItemId));
        if (!orderItem) {
          throw new Error(`Order item #${reqLine.orderItemId} does not belong to this order.`);
        }
        const nextBatchQty = (batchQtyByItem.get(orderItem.id) || 0) + qty;
        const already = alreadyReturnedByItem.get(orderItem.id) || 0;
        if (already + nextBatchQty > orderItem.quantity) {
          throw new Error(
            `Return quantity exceeds ordered quantity for ${orderItem.productTitle} (Size ${orderItem.size}). Remaining returnable: ${Math.max(
              0,
              orderItem.quantity - already
            )}`
          );
        }
        batchQtyByItem.set(orderItem.id, nextBatchQty);
        const variant = variantById.get(orderItem.variantId);
        const condition = reqLine.condition === 'DAMAGED' ? 'DAMAGED' : 'RESELLABLE';
        cleanedLines.push({
          orderItem,
          variant,
          quantity: qty,
          condition,
          unitCost: variant?.costPrice ?? 0,
        });
      }

      if (cleanedLines.length === 0) {
        throw new Error('Return quantity must be greater than zero.');
      }

      const cleanCourierFee = Math.max(0, Math.trunc(Number(params.returnCourierFee || 0)));
      const cleanRefundAmount = Math.max(0, Math.trunc(Number(params.refundAmount || 0)));
      const cleanNote = (params.note || '').trim();

      const maxRefundable = Math.max(0, existing.paidAmount - existing.refundedAmount);
      if (cleanRefundAmount > maxRefundable) {
        throw new Error(
          `Refund amount (৳ ${cleanRefundAmount}) cannot exceed remaining paid amount (৳ ${maxRefundable}).`
        );
      }

      let totalDamagedCost = 0;
      const damagedLabels: string[] = [];
      const createdReturns = [];

      for (let i = 0; i < cleanedLines.length; i++) {
        const line = cleanedLines[i];
        const { orderItem, quantity, condition, unitCost } = line;

        if (condition === 'RESELLABLE') {
          const isWebsiteRetailOrder =
            existing.orderType === 'RETAIL' && !existing.createdByAdminUid;
          await tx
            .update(productVariants)
            .set({
              stockQty: sql`${productVariants.stockQty} + ${quantity}`,
              ...(isWebsiteRetailOrder
                ? { shopQty: sql`${productVariants.shopQty} + ${quantity}` }
                : {}),
            })
            .where(eq(productVariants.id, orderItem.variantId));

          await tx.insert(stockMovements).values({
            variantId: orderItem.variantId,
            type: 'RETURN_IN',
            quantity,
            reference: existing.orderNumber,
            note: `ভালো রিটার্ন (${orderItem.size})${cleanNote ? ` — ${cleanNote}` : ''}`,
            createdByUid: params.adminUid,
          });
        } else {
          await tx
            .update(productVariants)
            .set({
              damagedQty: sql`${productVariants.damagedQty} + ${quantity}`,
            })
            .where(eq(productVariants.id, orderItem.variantId));

          await tx.insert(stockMovements).values({
            variantId: orderItem.variantId,
            type: 'DAMAGE_RETURN',
            quantity,
            reference: existing.orderNumber,
            note: `ড্যামেজ রিটার্ন (${orderItem.size} · Damaged Bin)${cleanNote ? ` — ${cleanNote}` : ''}`,
            createdByUid: params.adminUid,
          });

          const lineDamageLoss = unitCost * quantity;
          totalDamagedCost += lineDamageLoss;
          damagedLabels.push(`${orderItem.productTitle} (${orderItem.size}) ×${quantity}`);
        }

        const [retRow] = await tx
          .insert(orderReturns)
          .values({
            orderId: existing.id,
            orderItemId: orderItem.id,
            variantId: orderItem.variantId,
            productTitle: orderItem.productTitle,
            sku: orderItem.sku,
            size: orderItem.size,
            quantity,
            condition,
            unitPrice: orderItem.unitPrice,
            unitCost,
            returnCourierFee: i === 0 ? cleanCourierFee : 0,
            refundAmount: i === 0 ? cleanRefundAmount : 0,
            note: cleanNote,
            createdByUid: params.adminUid,
          })
          .returning();

        createdReturns.push(retRow);
      }

      const [existingMemo] = await tx
        .select()
        .from(invoiceMemos)
        .where(eq(invoiceMemos.orderId, existing.id));

      if (cleanCourierFee > 0) {
        await tx.insert(shopExpenses).values({
          category: 'কুরিয়ার রিটার্ন চার্জ (Courier Return Loss)',
          amount: cleanCourierFee,
          note: `রিটার্ন কুরিয়ার লস (${existing.orderNumber})${cleanNote ? ` — ${cleanNote}` : ''}`,
          createdByUid: params.adminUid,
        });

        await tx.insert(ledgerEntries).values({
          invoiceNo: existing.orderNumber,
          type: 'DEBIT',
          description: `কুরিয়ার রিটার্ন চার্জ (${existing.orderNumber} · ${existing.customerName})`,
          debit: cleanCourierFee,
          credit: 0,
          createdByUid: params.adminUid,
        });
      }

      if (totalDamagedCost > 0) {
        await tx.insert(shopExpenses).values({
          category: 'ড্যামেজ প্রোডাক্ট লস (Damage Loss)',
          amount: totalDamagedCost,
          note: `ড্যামেজ রিটার্ন লস (${existing.orderNumber}: ${damagedLabels.join(', ')})`,
          createdByUid: params.adminUid,
        });
      }

      if (cleanRefundAmount > 0) {
        await tx.insert(ledgerEntries).values({
          invoiceNo: existingMemo?.memoNumber || existing.orderNumber,
          type: 'DEBIT',
          description: `কাস্টমার রিটার্ন রিফান্ড (${existing.customerName} · ${existing.orderNumber})`,
          debit: cleanRefundAmount,
          credit: 0,
          createdByUid: params.adminUid,
        });
      }

      const allItemsFullyReturned = items.every(
        (it) =>
          (alreadyReturnedByItem.get(it.id) || 0) + (batchQtyByItem.get(it.id) || 0) >=
          it.quantity
      );

      const allOrderReturns = [...priorReturns, ...createdReturns];
      const totalReturnedQty = allOrderReturns.reduce((s, r) => s + r.quantity, 0);
      const grossOrderItemsValue = items.reduce((s, it) => s + it.lineTotal, 0);
      const netMerchandiseRatio =
        grossOrderItemsValue > 0
          ? Math.max(
              0,
              grossOrderItemsValue - existing.discountAmount - existing.lessAmount
            ) / grossOrderItemsValue
          : 1;
      const totalReturnedGrossValue = allOrderReturns.reduce(
        (s, r) => s + r.quantity * r.unitPrice,
        0
      );
      const totalReturnedNetValue = allItemsFullyReturned
        ? existing.totalAmount
        : Math.min(
            existing.totalAmount,
            Math.round(totalReturnedGrossValue * netMerchandiseRatio)
          );
      const retainedOrderValue = allItemsFullyReturned
        ? 0
        : Math.max(0, existing.totalAmount - totalReturnedNetValue);

      const nextStatus = allItemsFullyReturned ? 'RETURNED' : 'PARTIAL_RETURN';
      const nextRefundedAmount = existing.refundedAmount + cleanRefundAmount;
      const nextCourierReturnFee = existing.returnCourierFee + cleanCourierFee;
      const netPaidKept = Math.max(0, existing.paidAmount - nextRefundedAmount);
      const nextDueAmount = allItemsFullyReturned
        ? 0
        : Math.max(0, retainedOrderValue - netPaidKept);

      let nextPaymentStatus: string;
      if (nextRefundedAmount > 0) {
        nextPaymentStatus =
          allItemsFullyReturned || nextRefundedAmount >= existing.paidAmount
            ? 'REFUNDED'
            : 'PARTIAL_REFUND';
      } else if (allItemsFullyReturned) {
        nextPaymentStatus = 'UNPAID';
      } else {
        nextPaymentStatus =
          netPaidKept >= retainedOrderValue && retainedOrderValue > 0
            ? 'PAID'
            : netPaidKept > 0
            ? 'PARTIAL_PAID'
            : 'UNPAID';
      }

      const [updatedOrder] = await tx
        .update(orders)
        .set({
          status: nextStatus,
          paymentStatus: nextPaymentStatus,
          refundedAmount: nextRefundedAmount,
          returnCourierFee: nextCourierReturnFee,
          dueAmount: nextDueAmount,
        })
        .where(eq(orders.id, existing.id))
        .returning();

      let updatedMemo = existingMemo || null;
      if (existingMemo) {
        const prevSnapshot = (existingMemo.snapshotJson || {}) as Record<string, any>;
        const nextSnapshot = {
          ...prevSnapshot,
          returnSummary: {
            status: nextStatus,
            totalReturnedQty,
            returnedAmount: totalReturnedNetValue,
            refundedAmount: nextRefundedAmount,
            netTotalAmount: retainedOrderValue,
            updatedAt: new Date().toISOString(),
          },
        };
        const [memoRow] = await tx
          .update(invoiceMemos)
          .set({ snapshotJson: nextSnapshot })
          .where(eq(invoiceMemos.id, existingMemo.id))
          .returning();
        updatedMemo = memoRow;
      }

      return {
        order: updatedOrder,
        returns: createdReturns,
        memo: updatedMemo,
        damagedCostLoss: totalDamagedCost,
      };
    });
  } catch (error: any) {
    console.error('processOrderReturnTransaction failed:', error);
    throw new Error(error?.message || 'Failed to process order return.', {
      cause: error,
    });
  }
}

export async function listOrdersForUser(userId: number) {
  try {
    const userOrders = await db
      .select()
      .from(orders)
      .where(eq(orders.userId, userId))
      .orderBy(desc(orders.createdAt), desc(orders.id));

    if (!userOrders.length) return [];

    const orderIds = userOrders.map((o) => o.id);
    const [items, memos, returnsList] = await Promise.all([
      db.select().from(orderItems).where(inArray(orderItems.orderId, orderIds)),
      db.select().from(invoiceMemos).where(inArray(invoiceMemos.orderId, orderIds)),
      db
        .select()
        .from(orderReturns)
        .where(inArray(orderReturns.orderId, orderIds))
        .orderBy(desc(orderReturns.createdAt), desc(orderReturns.id)),
    ]);

    const itemMap = new Map<number, typeof items>();
    for (const item of items) {
      const list = itemMap.get(item.orderId) || [];
      list.push(item);
      itemMap.set(item.orderId, list);
    }

    const returnMap = new Map<number, typeof returnsList>();
    for (const ret of returnsList) {
      const list = returnMap.get(ret.orderId) || [];
      list.push(ret);
      returnMap.set(ret.orderId, list);
    }

    const memoMap = new Map(memos.map((m) => [m.orderId, m]));

    return userOrders.map((o) => ({
      ...o,
      items: itemMap.get(o.id) || [],
      returns: returnMap.get(o.id) || [],
      memo: memoMap.get(o.id) || null,
    }));
  } catch (error) {
    console.error('listOrdersForUser failed:', error);
    throw new Error('Failed to load orders.', { cause: error });
  }
}

export async function listAllOrdersAdmin() {
  try {
    const allOrders = await db
      .select()
      .from(orders)
      .orderBy(desc(orders.createdAt), desc(orders.id));
    if (!allOrders.length) return [];

    const orderIds = allOrders.map((o) => o.id);
    const [items, memos, returnsList, variantCosts] = await Promise.all([
      db.select().from(orderItems).where(inArray(orderItems.orderId, orderIds)),
      db.select().from(invoiceMemos).where(inArray(invoiceMemos.orderId, orderIds)),
      db
        .select()
        .from(orderReturns)
        .where(inArray(orderReturns.orderId, orderIds))
        .orderBy(desc(orderReturns.createdAt), desc(orderReturns.id)),
      db
        .select({
          id: productVariants.id,
          costPrice: productVariants.costPrice,
        })
        .from(productVariants),
    ]);

    const costByVariantId = new Map<number, number>(
      variantCosts.map((v) => [v.id, Number(v.costPrice) || 0])
    );

    const itemMap = new Map<number, Array<(typeof items)[number] & { unitCost: number }>>();
    for (const item of items) {
      const list = itemMap.get(item.orderId) || [];
      list.push({
        ...item,
        unitCost: costByVariantId.get(item.variantId) ?? 0,
      });
      itemMap.set(item.orderId, list);
    }

    const returnMap = new Map<number, typeof returnsList>();
    for (const ret of returnsList) {
      const list = returnMap.get(ret.orderId) || [];
      list.push(ret);
      returnMap.set(ret.orderId, list);
    }

    const memoMap = new Map(memos.map((m) => [m.orderId, m]));

    return allOrders.map((o) => ({
      ...o,
      items: itemMap.get(o.id) || [],
      returns: returnMap.get(o.id) || [],
      memo: memoMap.get(o.id) || null,
    }));
  } catch (error) {
    console.error('listAllOrdersAdmin failed:', error);
    throw new Error('Failed to load admin orders.', { cause: error });
  }
}

export async function listInventoryAdmin() {
  try {
    const allProducts = await db
      .select()
      .from(products)
      .where(eq(products.isActive, true))
      .orderBy(desc(products.createdAt), desc(products.id));
    const allVariants = await db
      .select()
      .from(productVariants)
      .where(eq(productVariants.isActive, true))
      .orderBy(desc(productVariants.id));
    const movements = await db
      .select()
      .from(stockMovements)
      .orderBy(desc(stockMovements.createdAt), desc(stockMovements.id))
      .limit(150);

    const activeOrders = await db
      .select({ id: orders.id, orderNumber: orders.orderNumber, status: orders.status })
      .from(orders);
    const validOrderNums: string[] = [];
    const validOrderIds: number[] = [];
    for (const o of activeOrders) {
      if (o.status !== 'PENDING' && o.status !== 'CANCELLED') {
        validOrderNums.push(o.orderNumber);
        validOrderIds.push(o.id);
      }
    }

    const [outMovements, allReturns] = await Promise.all([
      validOrderNums.length > 0
        ? db
            .select({
              variantId: stockMovements.variantId,
              quantity: stockMovements.quantity,
            })
            .from(stockMovements)
            .where(
              and(
                eq(stockMovements.type, 'OUT'),
                inArray(stockMovements.reference, validOrderNums)
              )
            )
        : Promise.resolve([]),
      validOrderIds.length > 0
        ? db
            .select({
              variantId: orderReturns.variantId,
              quantity: orderReturns.quantity,
            })
            .from(orderReturns)
            .where(inArray(orderReturns.orderId, validOrderIds))
        : Promise.resolve([]),
    ]);

    const soldQtyMap = new Map<number, number>();
    for (const m of outMovements) {
      soldQtyMap.set(
        m.variantId,
        (soldQtyMap.get(m.variantId) || 0) + Math.abs(m.quantity)
      );
    }
    for (const r of allReturns) {
      soldQtyMap.set(
        r.variantId,
        Math.max(0, (soldQtyMap.get(r.variantId) || 0) - Math.max(0, r.quantity))
      );
    }

    const prodMap = new Map(allProducts.map((p) => [p.id, p]));

    const rows = allVariants
      .filter((v) => prodMap.has(v.productId))
      .map((v) => {
        const p = prodMap.get(v.productId)!;
        const availableQty = Math.max(
          0,
          v.stockQty - v.reservedQty - (v.quotationQty ?? 0)
        );
        const rawShopQty = Math.max(0, v.shopQty ?? 0);
        const shopAvailableQty = Math.max(0, Math.min(availableQty, rawShopQty));
        const soldQty = soldQtyMap.get(v.id) || 0;
        return {
          ...v,
          productTitle: p.title || 'Unknown',
          gender: p.gender || 'MEN',
          category: p.category || 'Formal',
          imageUrl: p.imageUrl || '',
          supplierId: p.supplierId ?? null,
          supplierName: p.supplierName || '',
          productCreatedAt: p.createdAt ? p.createdAt.toISOString() : undefined,
          availableQty,
          shopQty: rawShopQty,
          shopAvailableQty,
          soldQty,
          isLowStock: availableQty <= v.lowStockAlert,
        };
      })
      .sort((a, b) => {
        const ta = a.productCreatedAt ? new Date(a.productCreatedAt).getTime() : 0;
        const tb = b.productCreatedAt ? new Date(b.productCreatedAt).getTime() : 0;
        if (tb !== ta) return tb - ta;
        return b.id - a.id;
      });

    return { rows, movements };
  } catch (error) {
    console.error('listInventoryAdmin failed:', error);
    throw new Error('Failed to load inventory data.', { cause: error });
  }
}

export async function adjustVariantStock(params: {
  variantId: number;
  delta: number;
  type: 'IN' | 'ADJUSTMENT';
  note: string;
  adminUid: string;
}) {
  try {
    return await db.transaction(async (tx) => {
      const [variant] = await tx
        .select()
        .from(productVariants)
        .where(eq(productVariants.id, params.variantId));

      if (!variant) {
        throw new Error('Variant not found.');
      }

      const nextQty = variant.stockQty + params.delta;
      const lockedQty = variant.reservedQty + (variant.quotationQty ?? 0);
      if (nextQty < lockedQty) {
        throw new Error(
          `Cannot reduce stock below reserved + quotation quantity (${lockedQty}).`
        );
      }

      const [updated] = await tx
        .update(productVariants)
        .set({ stockQty: nextQty })
        .where(eq(productVariants.id, params.variantId))
        .returning();

      await tx.insert(stockMovements).values({
        variantId: params.variantId,
        type: params.type,
        quantity: params.delta,
        reference: params.type === 'IN' ? 'STOCK-IN' : 'MANUAL-ADJ',
        note: params.note || 'Stock updated by admin',
        createdByUid: params.adminUid,
      });

      if (params.type === 'IN' && params.delta > 0) {
        const [prod] = await tx
          .select()
          .from(products)
          .where(eq(products.id, variant.productId));
        if (prod?.supplierId) {
          const unitCost = variant.costPrice || 0;
          await tx.insert(supplierPurchases).values({
            supplierId: prod.supplierId,
            productId: prod.id,
            variantId: variant.id,
            productTitle: prod.title,
            sku: variant.sku,
            size: variant.size,
            quantity: params.delta,
            unitCost,
            totalCost: unitCost * params.delta,
            paidAmount: 0,
            note: params.note || 'Stock restock',
            createdByUid: params.adminUid,
          });
        }
      }

      return updated;
    });
  } catch (error: any) {
    console.error('adjustVariantStock failed:', error);
    throw new Error(error?.message || 'Failed to adjust stock.', { cause: error });
  }
}

export async function deleteInventoryVariantAdmin(params: {
  variantId: number;
  adminUid: string;
}) {
  try {
    const id = Math.trunc(Number(params.variantId));
    if (!Number.isFinite(id) || id <= 0) {
      throw new Error('Invalid product variant ID.');
    }

    return await db.transaction(async (tx) => {
      const [variant] = await tx
        .select()
        .from(productVariants)
        .where(eq(productVariants.id, id));

      if (!variant || !variant.isActive) {
        throw new Error('Product variant not found.');
      }

      if (
        (variant.stockQty ?? 0) > 0 ||
        (variant.reservedQty ?? 0) > 0 ||
        (variant.quotationQty ?? 0) > 0
      ) {
        throw new Error(
          'স্টকে পণ্য থাকা অবস্থায় ডিলিট করা যাবে না। স্টক ০ হলে তবেই ডিলিট করা যাবে।'
        );
      }

      const [orderRef] = await tx
        .select({ id: orderItems.id })
        .from(orderItems)
        .where(eq(orderItems.variantId, id))
        .limit(1);

      const [returnRef] = await tx
        .select({ id: orderReturns.id })
        .from(orderReturns)
        .where(eq(orderReturns.variantId, id))
        .limit(1);

      if (!orderRef && !returnRef) {
        await tx.delete(productVariants).where(eq(productVariants.id, id));

        const remaining = await tx
          .select({ id: productVariants.id })
          .from(productVariants)
          .where(eq(productVariants.productId, variant.productId))
          .limit(1);

        if (remaining.length === 0) {
          await tx.delete(products).where(eq(products.id, variant.productId));
        }
        return { deleted: true, archived: false, sku: variant.sku };
      }

      // Preserve order/return history by archiving instead of hard-deleting FK row
      await tx
        .update(productVariants)
        .set({
          isActive: false,
          stockQty: 0,
          reservedQty: 0,
          shopQty: 0,
          damagedQty: 0,
        })
        .where(eq(productVariants.id, id));

      if (variant.stockQty > 0) {
        await tx.insert(stockMovements).values({
          variantId: id,
          type: 'ADJUSTMENT',
          quantity: -variant.stockQty,
          reference: variant.sku,
          note: 'Variant removed from inventory list',
          createdByUid: params.adminUid,
        });
      }

      const remainingActive = await tx
        .select({ id: productVariants.id })
        .from(productVariants)
        .where(
          and(
            eq(productVariants.productId, variant.productId),
            eq(productVariants.isActive, true)
          )
        )
        .limit(1);

      if (remainingActive.length === 0) {
        await tx
          .update(products)
          .set({ isActive: false })
          .where(eq(products.id, variant.productId));
      }

      return { deleted: true, archived: true, sku: variant.sku };
    });
  } catch (error: any) {
    console.error('deleteInventoryVariantAdmin failed:', error);
    throw new Error(error?.message || 'Failed to delete product variant.', {
      cause: error,
    });
  }
}

export async function createProductWithVariants(params: {
  title: string;
  description: string;
  gender: string;
  category: string;
  imageUrl: string;
  color: string;
  costPrice: number;
  retailPrice: number;
  wholesalePrice: number;
  minWholesaleQty: number;
  supplierName?: string;
  supplierId?: number | null;
  supplierPaidAmount?: number;
  sizes: Array<{ size: string; stockQty: number }>;
  adminUid: string;
}) {
  try {
    return await db.transaction(async (tx) => {
      const slugBase = params.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');
      const slug = `${slugBase || 'shoe'}-${Date.now().toString().slice(-4)}`;

      let resolvedSupplierId: number | null = params.supplierId ?? null;
      let resolvedSupplierName = (params.supplierName || '').trim();

      if (resolvedSupplierName) {
        const allSuppliers = await tx.select().from(suppliers);
        const matched = allSuppliers.find(
          (s) =>
            (resolvedSupplierId && s.id === resolvedSupplierId) ||
            s.name.trim().toLowerCase() === resolvedSupplierName.toLowerCase()
        );
        if (matched) {
          resolvedSupplierId = matched.id;
          resolvedSupplierName = matched.name;
        } else {
          const [createdSupplier] = await tx
            .insert(suppliers)
            .values({
              name: resolvedSupplierName,
              createdByUid: params.adminUid,
            })
            .returning();
          resolvedSupplierId = createdSupplier.id;
          resolvedSupplierName = createdSupplier.name;
        }
      }

      const [product] = await tx
        .insert(products)
        .values({
          title: params.title.trim(),
          slug,
          description: sanitizeRichTextHtml(params.description),
          gender: params.gender,
          category: params.category,
          brand: 'LM SHOES',
          supplierId: resolvedSupplierId,
          supplierName: resolvedSupplierName,
          imageUrl: params.imageUrl,
          isFeatured: true,
          isActive: true,
        })
        .returning();

      const skuPrefix = `LM-${params.category.slice(0, 3).toUpperCase()}-${Date.now()
        .toString()
        .slice(-4)}`;

      const cleanCost = Math.max(0, Math.trunc(params.costPrice || 0));
      const nowDate = new Date();
      const dateStr = nowDate.toISOString().slice(0, 10).replace(/-/g, '');
      const memoNo = resolvedSupplierId
        ? `PUR-${dateStr}-${Date.now().toString().slice(-4)}`
        : '';

      for (const s of params.sizes) {
        const sku = `${skuPrefix}-${s.size.toUpperCase()}`;
        const [variant] = await tx
          .insert(productVariants)
          .values({
            productId: product.id,
            sku,
            size: s.size,
            color: params.color,
            costPrice: cleanCost,
            retailPrice: params.retailPrice,
            wholesalePrice: params.wholesalePrice,
            minWholesaleQty: params.minWholesaleQty,
            stockQty: Math.max(0, s.stockQty),
            reservedQty: 0,
            lowStockAlert: 10,
          })
          .returning();

        if (s.stockQty > 0) {
          await tx.insert(stockMovements).values({
            variantId: variant.id,
            type: 'IN',
            quantity: s.stockQty,
            reference: 'NEW-PRODUCT',
            note: `Initial stock for ${product.title} (${s.size})`,
            createdByUid: params.adminUid,
          });

          if (resolvedSupplierId) {
            await tx.insert(supplierPurchases).values({
              supplierId: resolvedSupplierId,
              productId: product.id,
              variantId: variant.id,
              memoNo,
              productTitle: product.title,
              sku,
              size: s.size,
              quantity: s.stockQty,
              returnedQty: 0,
              unitCost: cleanCost,
              totalCost: cleanCost * s.stockQty,
              paidAmount: 0,
              note: `Initial purchase (${s.size})`,
              createdByUid: params.adminUid,
            });
          }
        }
      }

      if (resolvedSupplierId && (params.supplierPaidAmount || 0) > 0) {
        const cleanPaid = Math.max(0, Math.trunc(params.supplierPaidAmount || 0));
        if (cleanPaid > 0) {
          await tx.insert(supplierPayments).values({
            supplierId: resolvedSupplierId,
            memoNo,
            amount: cleanPaid,
            paymentMethod: 'CASH',
            note: `পণ্য ক্রয়কালীন পরিশোধ: ${product.title}`,
            createdByUid: params.adminUid,
          });
          await tx.insert(ledgerEntries).values({
            invoiceNo: memoNo || `SUP-${resolvedSupplierId}-${Date.now().toString().slice(-4)}`,
            type: 'DEBIT',
            description: `সাপ্লায়ার পরিশোধ (${resolvedSupplierName}) — ${product.title}`,
            debit: cleanPaid,
            credit: 0,
            createdByUid: params.adminUid,
          });
        }
      }

      return product;
    });
  } catch (error: any) {
    console.error('createProductWithVariants failed:', error);
    throw new Error(error?.message || 'Failed to create product.', { cause: error });
  }
}

export async function listWholesalersAndUsersAdmin() {
  try {
    const rows = await db.select().from(users).orderBy(desc(users.createdAt));
    return rows.map((row) => sanitizePublicUser(row));
  } catch (error) {
    console.error('listWholesalersAndUsersAdmin failed:', error);
    throw new Error('Failed to load users.', { cause: error });
  }
}

export type AssignableDashboardRole = 'ADMIN' | 'STORE_MANAGER' | 'SALESMAN';

export async function grantDashboardRoleByEmail(
  email: string,
  role: AssignableDashboardRole,
  name?: string
) {
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail) {
    throw new Error('Email is required.');
  }

  const existing = await db
    .select()
    .from(users)
    .where(sql`lower(${users.email}) = ${normalizedEmail}`);

  if (existing.length > 0) {
    const target = existing[0];
    const nextName =
      target.name && target.name.trim()
        ? target.name
        : name?.trim() || normalizedEmail.split('@')[0] || 'LM Staff';
    const [updated] = await db
      .update(users)
      .set({
        role,
        email: normalizedEmail,
        name: nextName,
      })
      .where(eq(users.id, target.id))
      .returning();
    return {
      user: sanitizePublicUser(updated),
      createdPending: target.uid.startsWith('pending-admin:'),
    };
  }

  const displayName = name?.trim() || normalizedEmail.split('@')[0] || 'LM Staff';
  const [created] = await db
    .insert(users)
    .values({
      uid: `pending-admin:${crypto.randomUUID()}`,
      email: normalizedEmail,
      name: displayName,
      role,
    })
    .returning();

  return {
    user: sanitizePublicUser(created),
    createdPending: true,
  };
}

export async function grantAdminAccessByEmail(email: string, name?: string) {
  return grantDashboardRoleByEmail(email, 'ADMIN', name);
}

export async function updateUserAdminRoleAdmin(
  userId: number,
  role: AssignableDashboardRole | 'CUSTOMER',
  actingAdminId: number
) {
  const rows = await db.select().from(users).where(eq(users.id, userId));
  const target = rows[0];
  if (!target) {
    throw new Error('User not found.');
  }

  if (role !== 'ADMIN' && target.id === actingAdminId) {
    throw new Error('নিজের অ্যাডমিন অ্যাক্সেস পরিবর্তন বা সরানো যাবে না।');
  }

  if (role !== 'ADMIN' && target.role === 'ADMIN') {
    const adminCountRows = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(users)
      .where(eq(users.role, 'ADMIN'));
    if ((adminCountRows[0]?.count ?? 0) <= 1) {
      throw new Error('সিস্টেমে অন্তত একজন Admin থাকা বাধ্যতামূলক।');
    }
  }

  if (role === 'CUSTOMER') {
    if (target.uid.startsWith('pending-admin:') && !target.passwordHash) {
      await db.delete(users).where(eq(users.id, target.id));
      return { removedPending: true, user: sanitizePublicUser({ ...target, role: 'CUSTOMER' }) };
    }

    const fallbackRole = target.wholesalerStatus === 'APPROVED' ? 'WHOLESALER' : 'CUSTOMER';
    const [updated] = await db
      .update(users)
      .set({ role: fallbackRole })
      .where(eq(users.id, target.id))
      .returning();
    return { removedPending: false, user: sanitizePublicUser(updated) };
  }

  const [updated] = await db
    .update(users)
    .set({ role })
    .where(eq(users.id, target.id))
    .returning();
  return { removedPending: false, user: sanitizePublicUser(updated) };
}

export async function updateWholesalerStatusAdmin(
  userId: number,
  status: 'APPROVED' | 'REJECTED',
  discountPercent: number
) {
  try {
    const [updated] = await db
      .update(users)
      .set({
        wholesalerStatus: status,
        role: status === 'APPROVED' ? 'WHOLESALER' : 'CUSTOMER',
        discountPercent: Math.max(0, Math.min(50, discountPercent)),
      })
      .where(eq(users.id, userId))
      .returning();
    return updated ? sanitizePublicUser(updated) : undefined;
  } catch (error) {
    console.error('updateWholesalerStatusAdmin failed:', error);
    throw new Error('Failed to update wholesaler status.', { cause: error });
  }
}

export async function createWholesalerPartnerAdmin(data: {
  name: string;
  email: string;
  phone: string;
  companyName: string;
  tradeLicense: string;
  address: string;
  discountPercent: number;
}) {
  try {
    const uid = `b2b-partner-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const [created] = await db
      .insert(users)
      .values({
        uid,
        name: data.name.trim(),
        email: data.email.trim().toLowerCase(),
        phone: data.phone.trim(),
        role: 'WHOLESALER',
        wholesalerStatus: 'APPROVED',
        companyName: data.companyName.trim(),
        tradeLicense: data.tradeLicense.trim(),
        address: data.address.trim(),
        discountPercent: Math.max(0, Math.min(50, data.discountPercent)),
      })
      .returning();
    return created ? sanitizePublicUser(created) : undefined;
  } catch (error) {
    console.error('createWholesalerPartnerAdmin failed:', error);
    throw new Error('Failed to register wholesale partner.', { cause: error });
  }
}

export async function getMemoByOrderId(orderId: number) {
  try {
    const [order] = await db.select().from(orders).where(eq(orders.id, orderId));
    const [memo] = await db
      .select()
      .from(invoiceMemos)
      .where(eq(invoiceMemos.orderId, orderId));
    return { order, memo };
  } catch (error) {
    console.error('getMemoByOrderId failed:', error);
    throw new Error('Failed to fetch memo.', { cause: error });
  }
}

export async function listShopExpensesAdmin() {
  try {
    return await db
      .select()
      .from(shopExpenses)
      .orderBy(desc(shopExpenses.createdAt), desc(shopExpenses.id));
  } catch (error) {
    console.error('listShopExpensesAdmin failed:', error);
    throw new Error('Failed to load shop expenses.', { cause: error });
  }
}

export async function createShopExpenseAdmin(params: {
  category: string;
  amount: number;
  note: string;
  adminUid: string;
}) {
  try {
    return await db.transaction(async (tx) => {
      const [expense] = await tx
        .insert(shopExpenses)
        .values({
          category: params.category.trim(),
          amount: Math.max(1, Math.trunc(params.amount)),
          note: params.note.trim(),
          createdByUid: params.adminUid,
        })
        .returning();

      await tx.insert(ledgerEntries).values({
        invoiceNo: '',
        type: 'DEBIT',
        description: `দোকান খরচ: ${expense.category}${expense.note ? ` (${expense.note})` : ''}`,
        debit: expense.amount,
        credit: 0,
        createdByUid: params.adminUid,
      });

      return expense;
    });
  } catch (error) {
    console.error('createShopExpenseAdmin failed:', error);
    throw new Error('Failed to save shop expense.', { cause: error });
  }
}

export async function listLedgerEntriesAdmin() {
  try {
    const rows = await db
      .select()
      .from(ledgerEntries)
      .orderBy(asc(ledgerEntries.createdAt), asc(ledgerEntries.id));

    let runningBalance = 0;
    const withBalance = rows.map((r) => {
      runningBalance += r.credit - r.debit;
      return {
        ...r,
        runningBalance,
      };
    });

    const totalDebit = rows.reduce((s, r) => s + r.debit, 0);
    const totalCredit = rows.reduce((s, r) => s + r.credit, 0);

    return {
      entries: withBalance.reverse(),
      totalDebit,
      totalCredit,
      currentBalance: totalCredit - totalDebit,
    };
  } catch (error) {
    console.error('listLedgerEntriesAdmin failed:', error);
    throw new Error('Failed to load general ledger.', { cause: error });
  }
}

export async function createManualLedgerEntryAdmin(params: {
  type: 'CREDIT' | 'DEBIT';
  amount: number;
  description: string;
  invoiceNo?: string;
  adminUid: string;
}) {
  try {
    const cleanAmount = Math.max(1, Math.trunc(params.amount));
    const [entry] = await db
      .insert(ledgerEntries)
      .values({
        invoiceNo: (params.invoiceNo || '').trim(),
        type: params.type,
        description: params.description.trim(),
        debit: params.type === 'DEBIT' ? cleanAmount : 0,
        credit: params.type === 'CREDIT' ? cleanAmount : 0,
        createdByUid: params.adminUid,
      })
      .returning();
    return entry;
  } catch (error) {
    console.error('createManualLedgerEntryAdmin failed:', error);
    throw new Error('Failed to add ledger entry.', { cause: error });
  }
}

export async function getAdminOverviewStats() {
  try {
    const [
      allProducts,
      allVariants,
      allOrders,
      allExpenses,
      allItems,
      allMemos,
      allReturns,
    ] = await Promise.all([
      db.select().from(products).where(eq(products.isActive, true)),
      db.select().from(productVariants),
      db.select().from(orders),
      db.select().from(shopExpenses),
      db.select().from(orderItems),
      db.select().from(invoiceMemos),
      db.select().from(orderReturns),
    ]);

    const activeVariants = allVariants.filter((v) => v.isActive);
    const costByVariantId = new Map<number, number>(
      allVariants.map((v) => [v.id, Number(v.costPrice) || 0])
    );

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfWeek = new Date(startOfToday);
    startOfWeek.setDate(startOfWeek.getDate() - 7);
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const itemsByOrder = new Map<number, typeof allItems>();
    for (const it of allItems) {
      const list = itemsByOrder.get(it.orderId) || [];
      list.push(it);
      itemsByOrder.set(it.orderId, list);
    }

    const returnsByOrder = new Map<number, typeof allReturns>();
    const returnedQtyByItem = new Map<number, number>();
    for (const ret of allReturns) {
      const list = returnsByOrder.get(ret.orderId) || [];
      list.push(ret);
      returnsByOrder.set(ret.orderId, list);
      returnedQtyByItem.set(
        ret.orderItemId,
        (returnedQtyByItem.get(ret.orderItemId) || 0) + ret.quantity
      );
    }

    const netOrderSales = (o: (typeof allOrders)[number]) => {
      if (o.status === 'COMPLETED') return o.totalAmount;
      if (o.status === 'PARTIAL_RETURN') {
        const orderLines = itemsByOrder.get(o.id) || [];
        const orderRets = returnsByOrder.get(o.id) || [];
        const grossItems = orderLines.reduce((s, it) => s + it.lineTotal, 0);
        const netRatio =
          grossItems > 0
            ? Math.max(0, grossItems - o.discountAmount - o.lessAmount) / grossItems
            : 1;
        const returnedGross = orderRets.reduce(
          (s, r) => s + r.quantity * r.unitPrice,
          0
        );
        const returnedNet = Math.min(
          o.totalAmount,
          Math.round(returnedGross * netRatio)
        );
        return Math.max(0, o.totalAmount - returnedNet);
      }
      return 0;
    };

    const activeSalesOrders = allOrders.filter(
      (o) => o.status === 'COMPLETED' || o.status === 'PARTIAL_RETURN'
    );
    const activeSalesOrderIds = new Set(activeSalesOrders.map((o) => o.id));

    const totalSales = activeSalesOrders.reduce((s, o) => s + netOrderSales(o), 0);
    const todaySales = activeSalesOrders
      .filter((o) => o.createdAt && new Date(o.createdAt) >= startOfToday)
      .reduce((s, o) => s + netOrderSales(o), 0);
    const weekSales = activeSalesOrders
      .filter((o) => o.createdAt && new Date(o.createdAt) >= startOfWeek)
      .reduce((s, o) => s + netOrderSales(o), 0);
    const monthSales = activeSalesOrders
      .filter((o) => o.createdAt && new Date(o.createdAt) >= startOfMonth)
      .reduce((s, o) => s + netOrderSales(o), 0);

    const totalExpenses = allExpenses.reduce((s, e) => s + e.amount, 0);
    const todayExpenses = allExpenses
      .filter((e) => e.createdAt && new Date(e.createdAt) >= startOfToday)
      .reduce((s, e) => s + e.amount, 0);
    const weekExpenses = allExpenses
      .filter((e) => e.createdAt && new Date(e.createdAt) >= startOfWeek)
      .reduce((s, e) => s + e.amount, 0);
    const monthExpenses = allExpenses
      .filter((e) => e.createdAt && new Date(e.createdAt) >= startOfMonth)
      .reduce((s, e) => s + e.amount, 0);

    let totalPairsSold = 0;
    let totalCostOfGoods = 0;
    for (const item of allItems) {
      if (!activeSalesOrderIds.has(item.orderId)) continue;
      const netQty = Math.max(0, item.quantity - (returnedQtyByItem.get(item.id) || 0));
      totalPairsSold += netQty;
      totalCostOfGoods += netQty * (costByVariantId.get(item.variantId) ?? 0);
    }

    const grossProfit = totalSales - totalCostOfGoods;
    const netProfit = grossProfit - totalExpenses;
    const marginRate =
      totalSales > 0 ? Math.round((netProfit / totalSales) * 100) : 0;

    const totalStockPairs = activeVariants.reduce((s, v) => s + v.stockQty, 0);
    const totalDamagedPairs = activeVariants.reduce(
      (s, v) => s + (v.damagedQty || 0),
      0
    );
    const lowStockCount = activeVariants.filter(
      (v) =>
        Math.max(0, v.stockQty - v.reservedQty - (v.quotationQty ?? 0)) <=
        v.lowStockAlert
    ).length;

    const totalCashCollection = allOrders
      .filter((o) => o.status !== 'CANCELLED' && o.status !== 'PENDING')
      .reduce((s, o) => s + Math.max(0, o.paidAmount - (o.refundedAmount || 0)), 0);

    const totalReturnedPairs = allReturns.reduce((s, r) => s + r.quantity, 0);
    const totalRefundedAmount = allReturns.reduce((s, r) => s + r.refundAmount, 0);
    const totalReturnCourierLoss = allReturns.reduce(
      (s, r) => s + r.returnCourierFee,
      0
    );

    return {
      totalModels: allProducts.length,
      totalStockPairs,
      totalDamagedPairs,
      totalSales,
      todaySales,
      weekSales,
      monthSales,
      totalExpenses,
      todayExpenses,
      weekExpenses,
      monthExpenses,
      totalCostOfGoods,
      grossProfit,
      netProfit,
      marginRate,
      lowStockCount,
      totalInvoices: allMemos.length,
      totalPairsSold,
      totalCashCollection,
      totalReturnedPairs,
      totalRefundedAmount,
      totalReturnCourierLoss,
    };
  } catch (error) {
    console.error('getAdminOverviewStats failed:', error);
    throw new Error('Failed to load dashboard overview.', { cause: error });
  }
}

export async function listStaffMembersAdmin() {
  try {
    return await db
      .select()
      .from(staffMembers)
      .orderBy(desc(staffMembers.createdAt), desc(staffMembers.id));
  } catch (error) {
    console.error('listStaffMembersAdmin failed:', error);
    throw new Error('Failed to load staff members.', { cause: error });
  }
}

export async function createStaffMemberAdmin(params: {
  name: string;
  phone: string;
  email?: string;
  designation: string;
  salary: number;
  nidNumber?: string;
  address?: string;
  adminUid: string;
}) {
  try {
    const [created] = await db
      .insert(staffMembers)
      .values({
        name: params.name.trim(),
        phone: params.phone.trim(),
        email: (params.email || '').trim(),
        designation: params.designation.trim() || 'সেলসম্যান',
        salary: Math.max(0, Math.trunc(params.salary || 0)),
        nidNumber: (params.nidNumber || '').trim(),
        address: (params.address || '').trim(),
        status: 'ACTIVE',
        createdByUid: params.adminUid,
      })
      .returning();
    return created;
  } catch (error) {
    console.error('createStaffMemberAdmin failed:', error);
    throw new Error('Failed to add staff member.', { cause: error });
  }
}

export async function updateStaffMemberStatusAdmin(
  staffId: number,
  status: 'ACTIVE' | 'INACTIVE'
) {
  try {
    const [updated] = await db
      .update(staffMembers)
      .set({ status })
      .where(eq(staffMembers.id, staffId))
      .returning();
    if (!updated) {
      throw new Error('Staff member not found.');
    }
    return updated;
  } catch (error) {
    console.error('updateStaffMemberStatusAdmin failed:', error);
    throw new Error('Failed to update staff status.', { cause: error });
  }
}

export async function deleteStaffMemberAdmin(staffId: number) {
  try {
    const [deleted] = await db
      .delete(staffMembers)
      .where(eq(staffMembers.id, staffId))
      .returning();
    if (!deleted) {
      throw new Error('Staff member not found.');
    }
    return deleted;
  } catch (error) {
    console.error('deleteStaffMemberAdmin failed:', error);
    throw new Error('Failed to delete staff member.', { cause: error });
  }
}

export async function listSuppliersAdmin() {
  try {
    return await db
      .select()
      .from(suppliers)
      .orderBy(desc(suppliers.createdAt), desc(suppliers.id));
  } catch (error) {
    console.error('listSuppliersAdmin failed:', error);
    throw new Error('Failed to load suppliers.', { cause: error });
  }
}

export async function createSupplierAdmin(params: {
  name: string;
  phone?: string;
  companyName?: string;
  address?: string;
  note?: string;
  adminUid: string;
}) {
  try {
    const [created] = await db
      .insert(suppliers)
      .values({
        name: params.name.trim(),
        phone: (params.phone || '').trim(),
        companyName: (params.companyName || '').trim(),
        address: (params.address || '').trim(),
        note: (params.note || '').trim(),
        createdByUid: params.adminUid,
      })
      .returning();
    return created;
  } catch (error) {
    console.error('createSupplierAdmin failed:', error);
    throw new Error('Failed to add supplier.', { cause: error });
  }
}

export async function deleteSupplierAdmin(supplierId: number) {
  try {
    const [deleted] = await db
      .delete(suppliers)
      .where(eq(suppliers.id, supplierId))
      .returning();
    if (!deleted) {
      throw new Error('Supplier not found.');
    }
    return deleted;
  } catch (error) {
    console.error('deleteSupplierAdmin failed:', error);
    throw new Error('Failed to delete supplier.', { cause: error });
  }
}

function buildSupplierPurchaseMemoObj(params: {
  idSeed: number;
  memoNo: string;
  issuedAt: string;
  sellerCfg: Partial<typeof shopSettings.$inferSelect> | typeof DEFAULT_SHOP_SETTINGS;
  supplier: { name: string; phone: string; address: string; companyName?: string };
  paymentMethod: string;
  items: Array<{
    productTitle: string;
    sku: string;
    size: string;
    color?: string;
    quantity: number;
    returnedQty: number;
    unitCost: number;
    totalCost: number;
  }>;
  returnedQty: number;
  returnedAmount: number;
  paidAmount?: number;
  previousDue?: number;
  note?: string;
}) {
  const subtotal = params.items.reduce((s, it) => s + it.totalCost, 0);
  const netTotal = Math.max(0, subtotal - params.returnedAmount);
  const previousDue = Math.max(0, Math.trunc(params.previousDue || 0));
  const cashPaid = Math.max(0, Math.trunc(params.paidAmount || 0));
  const dueAmount = Math.max(0, netTotal - cashPaid);
  const totalPayableWithPrevious = netTotal + previousDue;
  const totalDueWithPrevious = Math.max(0, totalPayableWithPrevious - cashPaid);
  return {
    id: params.idSeed,
    memoNumber: params.memoNo,
    orderId: params.idSeed,
    generatedAt: params.issuedAt,
    snapshotJson: {
      memoNumber: params.memoNo,
      orderNumber: params.memoNo,
      orderType: 'PURCHASE',
      issuedAt: params.issuedAt,
      seller: {
        brand: params.sellerCfg.shopName || DEFAULT_SHOP_SETTINGS.shopName,
        proprietorName: params.sellerCfg.proprietorName || '',
        tagline: params.sellerCfg.tagline || DEFAULT_SHOP_SETTINGS.tagline,
        address: params.sellerCfg.address || DEFAULT_SHOP_SETTINGS.address,
        phone: params.sellerCfg.phone || DEFAULT_SHOP_SETTINGS.phone,
        email: params.sellerCfg.email || DEFAULT_SHOP_SETTINGS.email,
        logoUrl: params.sellerCfg.logoUrl || '',
        website: params.sellerCfg.website || '',
        footerNote:
          params.sellerCfg.memoFooterNote || DEFAULT_SHOP_SETTINGS.memoFooterNote,
      },
      buyer: {
        name: params.supplier.companyName
          ? `${params.supplier.name} (${params.supplier.companyName})`
          : params.supplier.name,
        phone: params.supplier.phone || '—',
        address: params.supplier.address || '—',
      },
      paymentMethod: params.paymentMethod || 'CASH',
      createdByAdmin: true,
      items: params.items.map((it) => ({
        productTitle: it.productTitle,
        sku: it.sku,
        size: !it.size || it.size.toUpperCase() === 'CARTON' ? '—' : it.size,
        color: it.color || '—',
        quantity: it.quantity,
        unitPrice: it.unitCost,
        lineTotal: it.totalCost,
      })),
      subtotal,
      discountAmount: 0,
      lessAmount: 0,
      shippingFee: 0,
      totalAmount: netTotal,
      paidAmount: cashPaid,
      dueAmount,
      ...(previousDue > 0
        ? {
            previousDue,
            cashPaidNow: cashPaid,
            totalPayableWithPrevious,
            totalDueWithPrevious,
          }
        : {}),
      note: params.note || '',
      ...(params.returnedQty > 0
        ? {
            returnSummary: {
              status:
                netTotal <= 0 ? 'RETURNED' : 'PARTIAL_RETURN',
              totalReturnedQty: params.returnedQty,
              returnedAmount: params.returnedAmount,
              refundedAmount: params.returnedAmount,
              netTotalAmount: netTotal,
              updatedAt: params.issuedAt,
            },
          }
        : {}),
    },
  };
}

export async function listSupplierSummariesAdmin() {
  try {
    const [
      allSuppliers,
      allProducts,
      allVariants,
      allInMovements,
      allPurchases,
      allPayments,
      allPurchaseReturns,
      shopCfgRows,
    ] = await Promise.all([
      db.select().from(suppliers).orderBy(desc(suppliers.createdAt), desc(suppliers.id)),
      db.select().from(products),
      db.select().from(productVariants),
      db
        .select()
        .from(stockMovements)
        .where(eq(stockMovements.type, 'IN'))
        .orderBy(desc(stockMovements.createdAt), desc(stockMovements.id)),
      db
        .select()
        .from(supplierPurchases)
        .orderBy(desc(supplierPurchases.purchasedAt), desc(supplierPurchases.id)),
      db
        .select()
        .from(supplierPayments)
        .orderBy(desc(supplierPayments.paidAt), desc(supplierPayments.id)),
      db
        .select()
        .from(supplierPurchaseReturns)
        .orderBy(desc(supplierPurchaseReturns.createdAt), desc(supplierPurchaseReturns.id)),
      db.select().from(shopSettings).orderBy(asc(shopSettings.id)).limit(1),
    ]);

    const sellerCfg = shopCfgRows[0] || DEFAULT_SHOP_SETTINGS;
    const supplierByLowerName = new Map(
      allSuppliers.map((s) => [s.name.trim().toLowerCase(), s])
    );
    const productById = new Map(allProducts.map((p) => [p.id, p]));
    const variantById = new Map(allVariants.map((v) => [v.id, v]));
    const variantsByProductId = new Map<number, typeof allVariants>();
    for (const v of allVariants) {
      const list = variantsByProductId.get(v.productId) || [];
      list.push(v);
      variantsByProductId.set(v.productId, list);
    }

    const inMovementsByVariant = new Map<number, typeof allInMovements>();
    for (const m of allInMovements) {
      if (m.quantity <= 0) continue;
      const list = inMovementsByVariant.get(m.variantId) || [];
      list.push(m);
      inMovementsByVariant.set(m.variantId, list);
    }

    const purchasesBySupplier = new Map<number, typeof allPurchases>();
    for (const p of allPurchases) {
      const list = purchasesBySupplier.get(p.supplierId) || [];
      list.push(p);
      purchasesBySupplier.set(p.supplierId, list);
    }

    const paymentsBySupplier = new Map<number, typeof allPayments>();
    for (const pay of allPayments) {
      const list = paymentsBySupplier.get(pay.supplierId) || [];
      list.push(pay);
      paymentsBySupplier.set(pay.supplierId, list);
    }

    const returnsBySupplier = new Map<number, typeof allPurchaseReturns>();
    for (const ret of allPurchaseReturns) {
      const list = returnsBySupplier.get(ret.supplierId) || [];
      list.push(ret);
      returnsBySupplier.set(ret.supplierId, list);
    }

    const productsBySupplier = new Map<number, typeof allProducts>();
    for (const prod of allProducts) {
      let sid = prod.supplierId;
      if (!sid && prod.supplierName.trim()) {
        sid = supplierByLowerName.get(prod.supplierName.trim().toLowerCase())?.id ?? null;
      }
      if (!sid) continue;
      const list = productsBySupplier.get(sid) || [];
      list.push(prod);
      productsBySupplier.set(sid, list);
    }

    return allSuppliers.map((sup) => {
      const explicitPurchases = purchasesBySupplier.get(sup.id) || [];
      const supProducts = productsBySupplier.get(sup.id) || [];
      const supPayments = paymentsBySupplier.get(sup.id) || [];
      const supReturns = returnsBySupplier.get(sup.id) || [];

      const purchaseRecords: Array<{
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
      }> = explicitPurchases.map((ep) => {
        const retQty = Math.max(0, Math.min(ep.quantity, ep.returnedQty || 0));
        const netQty = Math.max(0, ep.quantity - retQty);
        const variant = ep.variantId ? variantById.get(ep.variantId) : undefined;
        const availableStock = variant
          ? Math.max(
              0,
              variant.stockQty - variant.reservedQty - (variant.quotationQty ?? 0)
            )
          : 0;
        return {
          id: ep.id,
          supplierId: ep.supplierId,
          productId: ep.productId ?? null,
          variantId: ep.variantId ?? null,
          memoNo: ep.memoNo || '',
          productTitle: ep.productTitle,
          sku: ep.sku,
          size: ep.size.trim().toUpperCase() === 'CARTON' ? '' : ep.size,
          quantity: ep.quantity,
          returnedQty: retQty,
          netQty,
          unitCost: ep.unitCost,
          totalCost: ep.totalCost,
          netCost: netQty * ep.unitCost,
          availableStock,
          paidAmount: ep.paidAmount,
          note: ep.note,
          purchasedAt: ep.purchasedAt
            ? ep.purchasedAt.toISOString()
            : new Date().toISOString(),
          source: 'PURCHASE',
        };
      });

      const earliestPurchaseByVariant = new Map<number, number>();
      for (const ep of explicitPurchases) {
        if (!ep.variantId || !ep.purchasedAt) continue;
        const ts = ep.purchasedAt.getTime();
        const prev = earliestPurchaseByVariant.get(ep.variantId);
        if (prev === undefined || ts < prev) {
          earliestPurchaseByVariant.set(ep.variantId, ts);
        }
      }

      for (const prod of supProducts) {
        const variants = variantsByProductId.get(prod.id) || [];
        for (const v of variants) {
          const earliestExplicit = earliestPurchaseByVariant.get(v.id);
          const movements = inMovementsByVariant.get(v.id) || [];
          const legacyMovements =
            earliestExplicit !== undefined
              ? movements.filter(
                  (m) => (m.createdAt?.getTime() || 0) < earliestExplicit - 5000
                )
              : movements;

          const availableStock = Math.max(
            0,
            v.stockQty - v.reservedQty - (v.quotationQty ?? 0)
          );
          const cleanSize = v.size.trim().toUpperCase() === 'CARTON' ? '' : v.size;

          if (legacyMovements.length > 0) {
            for (const m of legacyMovements) {
              const unitCost = v.costPrice || 0;
              purchaseRecords.push({
                id: -m.id,
                supplierId: sup.id,
                productId: prod.id,
                variantId: v.id,
                memoNo: '',
                productTitle: prod.title,
                sku: v.sku,
                size: cleanSize,
                quantity: m.quantity,
                returnedQty: 0,
                netQty: m.quantity,
                unitCost,
                totalCost: unitCost * m.quantity,
                netCost: unitCost * m.quantity,
                availableStock,
                paidAmount: 0,
                note: m.note || m.reference,
                purchasedAt: m.createdAt
                  ? m.createdAt.toISOString()
                  : prod.createdAt
                  ? prod.createdAt.toISOString()
                  : new Date().toISOString(),
                source: 'STOCK_MOVEMENT',
              });
            }
          } else if (earliestExplicit === undefined && v.stockQty > 0) {
            const unitCost = v.costPrice || 0;
            purchaseRecords.push({
              id: -(100000 + v.id),
              supplierId: sup.id,
              productId: prod.id,
              variantId: v.id,
              memoNo: '',
              productTitle: prod.title,
              sku: v.sku,
              size: cleanSize,
              quantity: v.stockQty,
              returnedQty: 0,
              netQty: v.stockQty,
              unitCost,
              totalCost: unitCost * v.stockQty,
              netCost: unitCost * v.stockQty,
              availableStock,
              paidAmount: 0,
              note: 'Opening Stock',
              purchasedAt: prod.createdAt
                ? prod.createdAt.toISOString()
                : new Date().toISOString(),
              source: 'INVENTORY',
            });
          }
        }
      }

      purchaseRecords.sort(
        (a, b) =>
          new Date(b.purchasedAt).getTime() - new Date(a.purchasedAt).getTime()
      );

      // Group purchases into day/memo batches
      const paymentByMemo = new Map<string, { amount: number; method: string }>();
      for (const pay of supPayments) {
        if (!pay.memoNo) continue;
        const prev = paymentByMemo.get(pay.memoNo) || {
          amount: 0,
          method: pay.paymentMethod || 'CASH',
        };
        paymentByMemo.set(pay.memoNo, {
          amount: prev.amount + pay.amount,
          method: pay.paymentMethod || prev.method,
        });
      }

      const batchMap = new Map<
        string,
        {
          batchKey: string;
          memoNo: string;
          dateKey: string;
          purchasedAt: string;
          items: typeof purchaseRecords;
        }
      >();

      for (const rec of purchaseRecords) {
        const dt = new Date(rec.purchasedAt);
        const dateKey = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(
          2,
          '0'
        )}-${String(dt.getDate()).padStart(2, '0')}`;
        const batchKey = rec.memoNo
          ? rec.memoNo
          : `DAY-${sup.id}-${dateKey}`;
        const existing = batchMap.get(batchKey);
        if (existing) {
          existing.items.push(rec);
          if (new Date(rec.purchasedAt).getTime() > new Date(existing.purchasedAt).getTime()) {
            existing.purchasedAt = rec.purchasedAt;
          }
        } else {
          batchMap.set(batchKey, {
            batchKey,
            memoNo: rec.memoNo || `PUR-${dateKey.replace(/-/g, '')}-${sup.id}`,
            dateKey,
            purchasedAt: rec.purchasedAt,
            items: [rec],
          });
        }
      }

      const chronologicalBatches = Array.from(batchMap.values()).sort(
        (a, b) =>
          new Date(a.purchasedAt).getTime() - new Date(b.purchasedAt).getTime()
      );
      const batchMemoSet = new Set(chronologicalBatches.map((b) => b.memoNo));
      const adHocPaymentsChrono = supPayments
        .filter((pay) => !pay.memoNo || !batchMemoSet.has(pay.memoNo))
        .sort(
          (a, b) =>
            (a.paidAt ? a.paidAt.getTime() : 0) - (b.paidAt ? b.paidAt.getTime() : 0)
        );
      let adHocIdx = 0;
      let runningBalance = 0;

      const purchaseBatches = chronologicalBatches
        .map((b, idx) => {
          const batchTime = new Date(b.purchasedAt).getTime();
          while (
            adHocIdx < adHocPaymentsChrono.length &&
            (adHocPaymentsChrono[adHocIdx].paidAt
              ? adHocPaymentsChrono[adHocIdx].paidAt!.getTime()
              : 0) <= batchTime
          ) {
            runningBalance -= adHocPaymentsChrono[adHocIdx].amount;
            adHocIdx += 1;
          }

          const previousDueForBatch = Math.max(0, runningBalance);
          const totalQty = b.items.reduce((s, r) => s + r.quantity, 0);
          const returnedQty = b.items.reduce((s, r) => s + r.returnedQty, 0);
          const netQty = b.items.reduce((s, r) => s + r.netQty, 0);
          const totalCost = b.items.reduce((s, r) => s + r.totalCost, 0);
          const returnedAmount = b.items.reduce(
            (s, r) => s + r.returnedQty * r.unitCost,
            0
          );
          const netCost = Math.max(0, totalCost - returnedAmount);
          const payInfo = paymentByMemo.get(b.memoNo);
          const inlinePaid = b.items.reduce((s, r) => s + r.paidAmount, 0);
          const paidAmount = (payInfo?.amount || 0) + inlinePaid;

          runningBalance = runningBalance + netCost - paidAmount;

          const memo = buildSupplierPurchaseMemoObj({
            idSeed: Math.abs(b.items[0]?.id || idx + 1),
            memoNo: b.memoNo,
            issuedAt: b.purchasedAt,
            sellerCfg,
            supplier: {
              name: sup.name,
              phone: sup.phone,
              address: sup.address,
              companyName: sup.companyName,
            },
            paymentMethod: payInfo?.method || 'CASH',
            items: b.items.map((it) => ({
              productTitle: it.productTitle,
              sku: it.sku,
              size: it.size,
              quantity: it.quantity,
              returnedQty: it.returnedQty,
              unitCost: it.unitCost,
              totalCost: it.totalCost,
            })),
            returnedQty,
            returnedAmount,
            paidAmount,
            previousDue: previousDueForBatch,
            note: b.items[0]?.note || '',
          });

          return {
            batchKey: b.batchKey,
            memoNo: b.memoNo,
            dateKey: b.dateKey,
            purchasedAt: b.purchasedAt,
            totalQty,
            returnedQty,
            netQty,
            totalCost,
            returnedAmount,
            netCost,
            paidAmount,
            items: b.items,
            memo,
          };
        })
        .sort(
          (a, b) =>
            new Date(b.purchasedAt).getTime() - new Date(a.purchasedAt).getTime()
        );

      const returnedStock = purchaseRecords.reduce((s, r) => s + r.returnedQty, 0);
      const returnedAmount = purchaseRecords.reduce(
        (s, r) => s + r.returnedQty * r.unitCost,
        0
      );
      const totalStock = purchaseRecords.reduce((s, r) => s + r.netQty, 0);
      const totalPrice = purchaseRecords.reduce((s, r) => s + r.netCost, 0);
      const paidFromPurchases = purchaseRecords.reduce((s, r) => s + r.paidAmount, 0);
      const paidFromPayments = supPayments.reduce((s, p) => s + p.amount, 0);
      const paidAmount = paidFromPurchases + paidFromPayments;
      const dueAmount = Math.max(0, totalPrice - paidAmount);

      const distinctProductIds = new Set<number>();
      supProducts.forEach((p) => distinctProductIds.add(p.id));
      purchaseRecords.forEach((r) => {
        if (r.productId && productById.has(r.productId)) distinctProductIds.add(r.productId);
      });

      return {
        id: sup.id,
        name: sup.name,
        phone: sup.phone,
        companyName: sup.companyName,
        address: sup.address,
        note: sup.note,
        createdByUid: sup.createdByUid,
        createdAt: sup.createdAt ? sup.createdAt.toISOString() : new Date().toISOString(),
        totalStock,
        totalPrice,
        returnedStock,
        returnedAmount,
        paidAmount,
        dueAmount,
        productCount: distinctProductIds.size,
        lastPurchasedAt: purchaseRecords[0]?.purchasedAt || null,
        purchases: purchaseRecords,
        purchaseBatches,
        purchaseReturns: supReturns.map((r) => ({
          id: r.id,
          supplierId: r.supplierId,
          purchaseId: r.purchaseId,
          variantId: r.variantId ?? null,
          memoNo: r.memoNo,
          productTitle: r.productTitle,
          sku: r.sku,
          size: r.size,
          quantity: r.quantity,
          unitCost: r.unitCost,
          returnAmount: r.returnAmount,
          note: r.note,
          createdByUid: r.createdByUid,
          createdAt: r.createdAt
            ? r.createdAt.toISOString()
            : new Date().toISOString(),
        })),
        payments: supPayments.map((pay) => ({
          id: pay.id,
          supplierId: pay.supplierId,
          memoNo: pay.memoNo || '',
          amount: pay.amount,
          paymentMethod: pay.paymentMethod,
          note: pay.note,
          createdByUid: pay.createdByUid,
          paidAt: pay.paidAt ? pay.paidAt.toISOString() : new Date().toISOString(),
        })),
      };
    }).sort((a, b) => {
      const aLatest = Math.max(
        a.lastPurchasedAt ? new Date(a.lastPurchasedAt).getTime() : 0,
        a.payments[0]?.paidAt ? new Date(a.payments[0].paidAt).getTime() : 0,
        a.createdAt ? new Date(a.createdAt).getTime() : 0
      );
      const bLatest = Math.max(
        b.lastPurchasedAt ? new Date(b.lastPurchasedAt).getTime() : 0,
        b.payments[0]?.paidAt ? new Date(b.payments[0].paidAt).getTime() : 0,
        b.createdAt ? new Date(b.createdAt).getTime() : 0
      );
      if (bLatest !== aLatest) return bLatest - aLatest;
      return b.id - a.id;
    });
  } catch (error) {
    console.error('listSupplierSummariesAdmin failed:', error);
    throw new Error('Failed to load supplier summary.', { cause: error });
  }
}

export async function recordSupplierPaymentAdmin(params: {
  supplierId: number;
  amount: number;
  paymentMethod: string;
  note?: string;
  adminUid: string;
}) {
  try {
    return await db.transaction(async (tx) => {
      const [sup] = await tx
        .select()
        .from(suppliers)
        .where(eq(suppliers.id, params.supplierId));
      if (!sup) {
        throw new Error('Supplier not found.');
      }

      const cleanAmount = Math.max(0, Math.trunc(params.amount || 0));
      if (cleanAmount <= 0) {
        throw new Error('Payment amount must be greater than zero.');
      }

      const [payment] = await tx
        .insert(supplierPayments)
        .values({
          supplierId: params.supplierId,
          amount: cleanAmount,
          paymentMethod: params.paymentMethod || 'CASH',
          note: (params.note || '').trim() || 'Supplier due payment',
          createdByUid: params.adminUid,
        })
        .returning();

      await tx.insert(ledgerEntries).values({
        invoiceNo: `SUP-${sup.id}-${Date.now().toString().slice(-4)}`,
        type: 'DEBIT',
        description: `সাপ্লায়ার বকেয়া পরিশোধ: ${sup.name} (${params.paymentMethod || 'CASH'})`,
        debit: cleanAmount,
        credit: 0,
        createdByUid: params.adminUid,
      });

      return payment;
    });
  } catch (error: any) {
    console.error('recordSupplierPaymentAdmin failed:', error);
    throw new Error(error?.message || 'Failed to record supplier payment.', { cause: error });
  }
}

export async function updateShopAllocationsAdmin(params: {
  updates?: Array<{ variantId: number; shopQty: number }>;
  productId?: number;
  shopSizes?: Array<{ size: string; qty: number }>;
  adminUid: string;
}) {
  try {
    return await db.transaction(async (tx) => {
      if (params.productId && Array.isArray(params.shopSizes)) {
        const productId = Number(params.productId);
        if (!Number.isInteger(productId) || productId <= 0) {
          throw new Error('Invalid product ID.');
        }
        const activeVariants = await tx
          .select()
          .from(productVariants)
          .where(
            and(
              eq(productVariants.productId, productId),
              eq(productVariants.isActive, true)
            )
          );
        const totalAvailable = activeVariants.reduce(
          (sum, v) =>
            sum + Math.max(0, v.stockQty - v.reservedQty - (v.quotationQty ?? 0)),
          0
        );
        const seen = new Set<string>();
        const cleanSizes: Array<{ size: string; qty: number }> = [];
        for (const s of params.shopSizes) {
          const sz = String(s?.size || '').trim().toUpperCase().slice(0, 20);
          const q = Math.trunc(Number(s?.qty || 0));
          if (!sz || sz === 'CARTON' || q <= 0) continue;
          if (seen.has(sz)) {
            throw new Error(`সাইজ "${sz}" একাধিকবার দেওয়া হয়েছে।`);
          }
          seen.add(sz);
          cleanSizes.push({ size: sz, qty: q });
        }
        const totalRequested = cleanSizes.reduce((s, r) => s + r.qty, 0);
        if (totalRequested > totalAvailable) {
          throw new Error(
            `মোট নির্বাচিত পরিমাণ (${totalRequested} জোড়া) উপলব্ধ গুদাম স্টক (${totalAvailable} জোড়া)-এর বেশি হতে পারবে না।`
          );
        }
        await tx
          .update(products)
          .set({ shopSizesJson: cleanSizes })
          .where(eq(products.id, productId));
        return { updatedCount: cleanSizes.length, productId };
      }

      const cleanMap = new Map<number, number>();
      for (const item of params.updates || []) {
        const variantId = Number(item.variantId);
        const shopQty = Math.trunc(Number(item.shopQty || 0));
        if (!Number.isInteger(variantId) || variantId <= 0) {
          throw new Error('Invalid product size variant ID.');
        }
        if (shopQty < 0) {
          throw new Error('Website shop quantity cannot be negative.');
        }
        cleanMap.set(variantId, shopQty);
      }

      const variantIds = Array.from(cleanMap.keys());
      if (variantIds.length === 0) {
        return { updatedCount: 0 };
      }

      const existingVariants = await tx
        .select()
        .from(productVariants)
        .where(inArray(productVariants.id, variantIds));

      const variantById = new Map(existingVariants.map((v) => [v.id, v]));

      for (const [variantId, shopQty] of cleanMap.entries()) {
        const variant = variantById.get(variantId);
        if (!variant) {
          throw new Error(`Variant #${variantId} not found.`);
        }
        const available = Math.max(
          0,
          variant.stockQty - variant.reservedQty - (variant.quotationQty ?? 0)
        );
        if (shopQty > available) {
          throw new Error(
            `সাইজ ${variant.size} (${variant.sku})-এর জন্য শপ স্টক (${shopQty}) আসল উপলব্ধ স্টক (${available})-এর বেশি দেওয়া যাবে না।`
          );
        }

        await tx
          .update(productVariants)
          .set({ shopQty })
          .where(eq(productVariants.id, variantId));
      }

      return { updatedCount: cleanMap.size };
    });
  } catch (error: any) {
    console.error('updateShopAllocationsAdmin failed:', error);
    throw new Error(error?.message || 'Failed to update shop allocations.', {
      cause: error,
    });
  }
}

function formatShopSettingsRow(row: typeof shopSettings.$inferSelect) {
  return {
    id: row.id,
    shopName: row.shopName,
    proprietorName: row.proprietorName,
    tagline: row.tagline,
    phone: row.phone,
    email: row.email,
    address: row.address,
    logoUrl: row.logoUrl,
    website: row.website,
    memoFooterNote: row.memoFooterNote,
    invoiceConfig: sanitizeInvoiceConfig(row.invoiceConfigJson),
    businessCardConfig: sanitizeBusinessCardConfig(row.businessCardConfigJson),
    pageVisibility: sanitizePageVisibility(row.pageVisibilityJson),
    updatedAt: row.updatedAt,
  };
}

export async function getShopSettings() {
  try {
    const existing = await db
      .select()
      .from(shopSettings)
      .orderBy(asc(shopSettings.id))
      .limit(1);

    if (existing.length > 0) {
      return formatShopSettingsRow(existing[0]);
    }

    const [created] = await db
      .insert(shopSettings)
      .values({
        shopName: DEFAULT_SHOP_SETTINGS.shopName,
        proprietorName: DEFAULT_SHOP_SETTINGS.proprietorName,
        tagline: DEFAULT_SHOP_SETTINGS.tagline,
        phone: DEFAULT_SHOP_SETTINGS.phone,
        email: DEFAULT_SHOP_SETTINGS.email,
        address: DEFAULT_SHOP_SETTINGS.address,
        logoUrl: DEFAULT_SHOP_SETTINGS.logoUrl,
        website: DEFAULT_SHOP_SETTINGS.website,
        memoFooterNote: DEFAULT_SHOP_SETTINGS.memoFooterNote,
        invoiceConfigJson: DEFAULT_INVOICE_CONFIG,
        businessCardConfigJson: DEFAULT_BUSINESS_CARD_CONFIG,
        pageVisibilityJson: DEFAULT_PAGE_VISIBILITY,
        updatedByUid: 'system',
      })
      .returning();

    return formatShopSettingsRow(created);
  } catch (error: any) {
    console.error('getShopSettings failed:', error);
    return { id: 0, ...DEFAULT_SHOP_SETTINGS };
  }
}

export async function updateShopSettingsAdmin(params: {
  shopName: string;
  proprietorName?: string;
  tagline?: string;
  phone?: string;
  email?: string;
  address?: string;
  logoUrl?: string;
  website?: string;
  memoFooterNote?: string;
  invoiceConfig?: unknown;
  businessCardConfig?: unknown;
  pageVisibility?: unknown;
  adminUid: string;
}) {
  try {
    const cleanShopName = String(params.shopName || '').trim();
    if (!cleanShopName) {
      throw new Error('দোকানের নাম (Shop Name) অবশ্যই দিতে হবে।');
    }

    const cleanLogoUrl = sanitizeLogoUrl(params.logoUrl || '');
    const existing = await db
      .select()
      .from(shopSettings)
      .orderBy(asc(shopSettings.id))
      .limit(1);

    const nextInvoiceConfig =
      params.invoiceConfig !== undefined
        ? sanitizeInvoiceConfig(params.invoiceConfig)
        : existing.length > 0
          ? sanitizeInvoiceConfig(existing[0].invoiceConfigJson)
          : DEFAULT_INVOICE_CONFIG;

    const nextBusinessCardConfig =
      params.businessCardConfig !== undefined
        ? sanitizeBusinessCardConfig(params.businessCardConfig)
        : existing.length > 0
          ? sanitizeBusinessCardConfig(existing[0].businessCardConfigJson)
          : DEFAULT_BUSINESS_CARD_CONFIG;

    const nextPageVisibility =
      params.pageVisibility !== undefined
        ? sanitizePageVisibility(params.pageVisibility)
        : existing.length > 0
          ? sanitizePageVisibility(existing[0].pageVisibilityJson)
          : DEFAULT_PAGE_VISIBILITY;

    const payload = {
      shopName: cleanShopName,
      proprietorName: String(params.proprietorName || '').trim(),
      tagline: String(params.tagline || '').trim(),
      phone: String(params.phone || '').trim(),
      email: String(params.email || '').trim(),
      address: String(params.address || '').trim(),
      logoUrl: cleanLogoUrl,
      website: String(params.website || '').trim(),
      memoFooterNote: String(params.memoFooterNote || '').trim(),
      invoiceConfigJson: nextInvoiceConfig,
      businessCardConfigJson: nextBusinessCardConfig,
      pageVisibilityJson: nextPageVisibility,
      updatedByUid: params.adminUid,
      updatedAt: new Date(),
    };

    if (existing.length > 0) {
      const [updated] = await db
        .update(shopSettings)
        .set(payload)
        .where(eq(shopSettings.id, existing[0].id))
        .returning();
      return formatShopSettingsRow(updated);
    }

    const [created] = await db.insert(shopSettings).values(payload).returning();
    return formatShopSettingsRow(created);
  } catch (error: any) {
    console.error('updateShopSettingsAdmin failed:', error);
    throw new Error(error?.message || 'Failed to update shop settings.', {
      cause: error,
    });
  }
}

export async function updatePageVisibilityAdmin(params: {
  pageVisibility: unknown;
  adminUid: string;
}) {
  try {
    const incoming = (
      params.pageVisibility && typeof params.pageVisibility === 'object'
        ? params.pageVisibility
        : {}
    ) as Record<string, unknown>;

    const existing = await db
      .select()
      .from(shopSettings)
      .orderBy(asc(shopSettings.id))
      .limit(1);

    const baseVisibility =
      existing.length > 0
        ? sanitizePageVisibility(existing[0].pageVisibilityJson)
        : DEFAULT_PAGE_VISIBILITY;

    const mergedVisibility = sanitizePageVisibility({
      ...baseVisibility,
      ...(typeof incoming.addProduct === 'boolean'
        ? { addProduct: incoming.addProduct }
        : {}),
      ...(typeof incoming.wholesalePortal === 'boolean'
        ? { wholesalePortal: incoming.wholesalePortal }
        : {}),
      ...(typeof incoming.wholesaleOrder === 'boolean'
        ? { wholesaleOrder: incoming.wholesaleOrder }
        : {}),
      ...(Array.isArray(incoming.sidebarOrder)
        ? { sidebarOrder: sanitizeSidebarOrder(incoming.sidebarOrder) }
        : {}),
    });

    if (existing.length > 0) {
      const [updated] = await db
        .update(shopSettings)
        .set({
          pageVisibilityJson: mergedVisibility,
          updatedByUid: params.adminUid,
          updatedAt: new Date(),
        })
        .where(eq(shopSettings.id, existing[0].id))
        .returning();
      return formatShopSettingsRow(updated);
    }

    const [created] = await db
      .insert(shopSettings)
      .values({
        shopName: DEFAULT_SHOP_SETTINGS.shopName,
        proprietorName: DEFAULT_SHOP_SETTINGS.proprietorName,
        tagline: DEFAULT_SHOP_SETTINGS.tagline,
        phone: DEFAULT_SHOP_SETTINGS.phone,
        email: DEFAULT_SHOP_SETTINGS.email,
        address: DEFAULT_SHOP_SETTINGS.address,
        logoUrl: DEFAULT_SHOP_SETTINGS.logoUrl,
        website: DEFAULT_SHOP_SETTINGS.website,
        memoFooterNote: DEFAULT_SHOP_SETTINGS.memoFooterNote,
        invoiceConfigJson: DEFAULT_INVOICE_CONFIG,
        businessCardConfigJson: DEFAULT_BUSINESS_CARD_CONFIG,
        pageVisibilityJson: mergedVisibility,
        updatedByUid: params.adminUid,
      })
      .returning();
    return formatShopSettingsRow(created);
  } catch (error: any) {
    console.error('updatePageVisibilityAdmin failed:', error);
    throw new Error(error?.message || 'Failed to update page visibility.', {
      cause: error,
    });
  }
}

export async function updateInvoiceConfigAdmin(params: {
  invoiceConfig: unknown;
  adminUid: string;
}) {
  try {
    const cleanConfig = sanitizeInvoiceConfig(params.invoiceConfig);
    const existing = await db
      .select()
      .from(shopSettings)
      .orderBy(asc(shopSettings.id))
      .limit(1);

    if (existing.length > 0) {
      const [updated] = await db
        .update(shopSettings)
        .set({
          invoiceConfigJson: cleanConfig,
          updatedByUid: params.adminUid,
          updatedAt: new Date(),
        })
        .where(eq(shopSettings.id, existing[0].id))
        .returning();
      return formatShopSettingsRow(updated);
    }

    const [created] = await db
      .insert(shopSettings)
      .values({
        shopName: DEFAULT_SHOP_SETTINGS.shopName,
        proprietorName: DEFAULT_SHOP_SETTINGS.proprietorName,
        tagline: DEFAULT_SHOP_SETTINGS.tagline,
        phone: DEFAULT_SHOP_SETTINGS.phone,
        email: DEFAULT_SHOP_SETTINGS.email,
        address: DEFAULT_SHOP_SETTINGS.address,
        logoUrl: DEFAULT_SHOP_SETTINGS.logoUrl,
        website: DEFAULT_SHOP_SETTINGS.website,
        memoFooterNote: DEFAULT_SHOP_SETTINGS.memoFooterNote,
        invoiceConfigJson: cleanConfig,
        businessCardConfigJson: DEFAULT_BUSINESS_CARD_CONFIG,
        pageVisibilityJson: DEFAULT_PAGE_VISIBILITY,
        updatedByUid: params.adminUid,
      })
      .returning();
    return formatShopSettingsRow(created);
  } catch (error: any) {
    console.error('updateInvoiceConfigAdmin failed:', error);
    throw new Error(error?.message || 'Failed to update invoice studio settings.', {
      cause: error,
    });
  }
}

export async function updateBusinessCardConfigAdmin(params: {
  businessCardConfig: unknown;
  adminUid: string;
}) {
  try {
    const cleanConfig = sanitizeBusinessCardConfig(params.businessCardConfig);
    const existing = await db
      .select()
      .from(shopSettings)
      .orderBy(asc(shopSettings.id))
      .limit(1);

    if (existing.length > 0) {
      const [updated] = await db
        .update(shopSettings)
        .set({
          businessCardConfigJson: cleanConfig,
          updatedByUid: params.adminUid,
          updatedAt: new Date(),
        })
        .where(eq(shopSettings.id, existing[0].id))
        .returning();
      return formatShopSettingsRow(updated);
    }

    const [created] = await db
      .insert(shopSettings)
      .values({
        shopName: DEFAULT_SHOP_SETTINGS.shopName,
        proprietorName: DEFAULT_SHOP_SETTINGS.proprietorName,
        tagline: DEFAULT_SHOP_SETTINGS.tagline,
        phone: DEFAULT_SHOP_SETTINGS.phone,
        email: DEFAULT_SHOP_SETTINGS.email,
        address: DEFAULT_SHOP_SETTINGS.address,
        logoUrl: DEFAULT_SHOP_SETTINGS.logoUrl,
        website: DEFAULT_SHOP_SETTINGS.website,
        memoFooterNote: DEFAULT_SHOP_SETTINGS.memoFooterNote,
        invoiceConfigJson: DEFAULT_INVOICE_CONFIG,
        businessCardConfigJson: cleanConfig,
        pageVisibilityJson: DEFAULT_PAGE_VISIBILITY,
        updatedByUid: params.adminUid,
      })
      .returning();
    return formatShopSettingsRow(created);
  } catch (error: any) {
    console.error('updateBusinessCardConfigAdmin failed:', error);
    throw new Error(
      error?.message || 'Failed to update business card studio settings.',
      {
        cause: error,
      }
    );
  }
}

const DEFAULT_SHOE_IMAGE_URL =
  '/src/assets/images/shoe_oxford_black_1795959576222.jpg';

function sanitizeSafeImageUrl(raw?: string | null): string {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return DEFAULT_SHOE_IMAGE_URL;
  if (trimmed.startsWith('/')) return trimmed.slice(0, 1000);
  if (
    /^data:image\/(png|jpeg|jpg|webp|avif);base64,[A-Za-z0-9+/=]+$/i.test(
      trimmed
    )
  ) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString().slice(0, 1000);
    }
  } catch {
    // fallback to default
  }
  return DEFAULT_SHOE_IMAGE_URL;
}

export async function createSupplierBulkPurchaseAdmin(params: {
  supplierId?: number | null;
  supplierName: string;
  paidAmount?: number;
  paymentMethod?: string;
  note?: string;
  adminUid: string;
  items: Array<{
    existingProductId?: number | null;
    title: string;
    category?: string;
    gender?: string;
    color?: string;
    imageUrl?: string;
    quantity: number;
    costPrice: number;
    retailPrice: number;
    wholesalePrice: number;
    minWholesaleQty?: number;
  }>;
}) {
  try {
    return await db.transaction(async (tx) => {
      if (!Array.isArray(params.items) || params.items.length === 0) {
        throw new Error('অন্তত একটি প্রোডাক্ট যোগ করুন।');
      }
      if (params.items.length > 50) {
        throw new Error('একসাথে সর্বোচ্চ ৫০টি মডেল যোগ করা যাবে।');
      }

      let resolvedSupplierId: number | null =
        params.supplierId && Number.isInteger(Number(params.supplierId)) && Number(params.supplierId) > 0
          ? Number(params.supplierId)
          : null;
      let resolvedSupplierName = String(params.supplierName || '').trim();
      let resolvedSupplierPhone = '';
      let resolvedSupplierAddress = '';
      let resolvedSupplierCompany = '';

      if (!resolvedSupplierId && !resolvedSupplierName) {
        throw new Error('সাপ্লায়ারের নাম নির্বাচন বা লিখুন।');
      }

      const allSuppliers = await tx.select().from(suppliers);
      const matchedSupplier = allSuppliers.find(
        (s) =>
          (resolvedSupplierId && s.id === resolvedSupplierId) ||
          (resolvedSupplierName &&
            s.name.trim().toLowerCase() === resolvedSupplierName.toLowerCase())
      );

      let previousDue = 0;
      if (matchedSupplier) {
        resolvedSupplierId = matchedSupplier.id;
        resolvedSupplierName = matchedSupplier.name;
        resolvedSupplierPhone = matchedSupplier.phone || '';
        resolvedSupplierAddress = matchedSupplier.address || '';
        resolvedSupplierCompany = matchedSupplier.companyName || '';

        const [supPurchasesRows, supPaymentsRows] = await Promise.all([
          tx
            .select()
            .from(supplierPurchases)
            .where(eq(supplierPurchases.supplierId, matchedSupplier.id)),
          tx
            .select()
            .from(supplierPayments)
            .where(eq(supplierPayments.supplierId, matchedSupplier.id)),
        ]);

        const totalNetPurchases = supPurchasesRows.reduce((sum, ep) => {
          const retQty = Math.max(0, Math.min(ep.quantity, ep.returnedQty || 0));
          const netQty = Math.max(0, ep.quantity - retQty);
          return sum + netQty * ep.unitCost;
        }, 0);
        const totalInlinePaid = supPurchasesRows.reduce(
          (sum, ep) => sum + (ep.paidAmount || 0),
          0
        );
        const totalPayments = supPaymentsRows.reduce((sum, p) => sum + p.amount, 0);
        previousDue = Math.max(0, totalNetPurchases - totalInlinePaid - totalPayments);
      } else {
        if (!resolvedSupplierName) {
          throw new Error('নির্বাচিত সাপ্লায়ার খুঁজে পাওয়া যায়নি।');
        }
        const [createdSupplier] = await tx
          .insert(suppliers)
          .values({
            name: resolvedSupplierName.slice(0, 120),
            createdByUid: params.adminUid,
          })
          .returning();
        resolvedSupplierId = createdSupplier.id;
        resolvedSupplierName = createdSupplier.name;
      }

      const cleanNote = String(params.note || '').trim().slice(0, 300);
      const nowDate = new Date();
      const timestampTag = Date.now().toString().slice(-5);
      const dateStr = nowDate.toISOString().slice(0, 10).replace(/-/g, '');
      const memoNo = `PUR-${dateStr}-${timestampTag.slice(-4)}`;

      let totalQty = 0;
      let totalCost = 0;
      const createdProducts: Array<{
        productId: number;
        variantId: number;
        title: string;
        sku: string;
        quantity: number;
      }> = [];
      const memoItems: Array<{
        productTitle: string;
        sku: string;
        size: string;
        color: string;
        quantity: number;
        returnedQty: number;
        unitCost: number;
        totalCost: number;
      }> = [];

      for (let idx = 0; idx < params.items.length; idx++) {
        const raw = params.items[idx];
        const qty = Math.trunc(Number(raw.quantity || 0));
        const costPrice = Math.max(0, Math.trunc(Number(raw.costPrice || 0)));
        const retailPrice = Math.max(0, Math.trunc(Number(raw.retailPrice || 0)));
        const wholesalePrice = Math.max(0, Math.trunc(Number(raw.wholesalePrice || 0)));
        const minWholesaleQty = Math.max(
          1,
          Math.trunc(Number(raw.minWholesaleQty || 6))
        );
        const category = String(raw.category || 'SNEAKERS').trim().slice(0, 60) || 'SNEAKERS';
        const gender = String(raw.gender || 'MEN').trim().toUpperCase().slice(0, 20) || 'MEN';
        const color = String(raw.color || 'Assorted').trim().slice(0, 50) || 'Assorted';
        const cleanTitle = String(raw.title || '').trim().slice(0, 160);
        const safeImage = sanitizeSafeImageUrl(raw.imageUrl);

        if (!Number.isFinite(qty) || qty <= 0) {
          throw new Error(`লাইন #${idx + 1}: পরিমাণ ০-এর বেশি হতে হবে।`);
        }

        let targetProduct: typeof products.$inferSelect | null = null;
        const existingProdId =
          raw.existingProductId &&
          Number.isInteger(Number(raw.existingProductId)) &&
          Number(raw.existingProductId) > 0
            ? Number(raw.existingProductId)
            : null;

        if (existingProdId) {
          const [found] = await tx
            .select()
            .from(products)
            .where(eq(products.id, existingProdId))
            .limit(1);
          if (!found) {
            throw new Error(`লাইন #${idx + 1}: নির্বাচিত প্রোডাক্ট খুঁজে পাওয়া যায়নি।`);
          }
          targetProduct = found;
          if (!found.isActive || !found.supplierId) {
            const [updatedProd] = await tx
              .update(products)
              .set({
                isActive: true,
                ...(found.supplierId
                  ? {}
                  : {
                      supplierId: resolvedSupplierId,
                      supplierName: resolvedSupplierName,
                    }),
              })
              .where(eq(products.id, found.id))
              .returning();
            targetProduct = updatedProd;
          }
        } else {
          if (!cleanTitle) {
            throw new Error(`লাইন #${idx + 1}: প্রোডাক্টের নাম লিখুন।`);
          }
          const matchedByName = await tx
            .select()
            .from(products)
            .where(sql`lower(trim(${products.title})) = ${cleanTitle.toLowerCase()}`)
            .orderBy(desc(products.isActive), asc(products.id))
            .limit(1);

          if (matchedByName.length > 0) {
            const foundByName = matchedByName[0];
            targetProduct = foundByName;
            if (!foundByName.isActive || !foundByName.supplierId) {
              const [updatedProd] = await tx
                .update(products)
                .set({
                  isActive: true,
                  ...(foundByName.supplierId
                    ? {}
                    : {
                        supplierId: resolvedSupplierId,
                        supplierName: resolvedSupplierName,
                      }),
                })
                .where(eq(products.id, foundByName.id))
                .returning();
              targetProduct = updatedProd;
            }
          } else {
            const slugBase = cleanTitle
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, '-')
              .replace(/(^-|-$)/g, '');
            const slug = `${slugBase || 'shoe'}-${timestampTag}-${idx + 1}`;
            const [insertedProd] = await tx
              .insert(products)
              .values({
                title: cleanTitle,
                slug,
                description: 'Wholesale & retail footwear from LM SHOES.',
                gender,
                category,
                brand: 'LM SHOES',
                supplierId: resolvedSupplierId,
                supplierName: resolvedSupplierName,
                imageUrl: safeImage,
                isFeatured: true,
                isActive: true,
              })
              .returning();
            targetProduct = insertedProd;
          }
        }

        // Find or create un-sized main variant on targetProduct
        const existingVariants = await tx
          .select()
          .from(productVariants)
          .where(eq(productVariants.productId, targetProduct.id));

        const unsizedVariant = existingVariants.find((v) => {
          const sz = v.size.trim().toUpperCase();
          return sz === '' || sz === '—' || sz === 'CARTON' || sz === 'ASSORTED';
        });

        let targetVariant: typeof productVariants.$inferSelect;
        if (unsizedVariant) {
          const [updatedVar] = await tx
            .update(productVariants)
            .set({
              size: '',
              stockQty: unsizedVariant.stockQty + qty,
              isActive: true,
              ...(costPrice > 0 ? { costPrice } : {}),
              ...(retailPrice > 0 ? { retailPrice } : {}),
              ...(wholesalePrice > 0 ? { wholesalePrice } : {}),
              ...(raw.color && raw.color.trim() ? { color } : {}),
            })
            .where(eq(productVariants.id, unsizedVariant.id))
            .returning();
          targetVariant = updatedVar;
        } else {
          const catPrefix = category.replace(/[^A-Za-z0-9]/g, '').slice(0, 3).toUpperCase() || 'SHO';
          const sku = `LM-${catPrefix}-${timestampTag}${idx + 1}`;
          const [insertedVar] = await tx
            .insert(productVariants)
            .values({
              productId: targetProduct.id,
              sku,
              size: '',
              color,
              costPrice,
              retailPrice,
              wholesalePrice,
              minWholesaleQty,
              stockQty: qty,
              reservedQty: 0,
              shopQty: 0,
              damagedQty: 0,
              lowStockAlert: 10,
              isActive: true,
            })
            .returning();
          targetVariant = insertedVar;
        }

        const lineCost = costPrice * qty;
        totalQty += qty;
        totalCost += lineCost;

        await tx.insert(stockMovements).values({
          variantId: targetVariant.id,
          type: 'IN',
          quantity: qty,
          reference: memoNo,
          note:
            cleanNote ||
            `সাপ্লায়ার ক্রয় (${resolvedSupplierName}) — ${targetProduct.title}`,
          createdByUid: params.adminUid,
        });

        await tx.insert(supplierPurchases).values({
          supplierId: resolvedSupplierId,
          productId: targetProduct.id,
          variantId: targetVariant.id,
          memoNo,
          productTitle: targetProduct.title,
          sku: targetVariant.sku,
          size: '',
          quantity: qty,
          returnedQty: 0,
          unitCost: costPrice,
          totalCost: lineCost,
          paidAmount: 0,
          note: cleanNote || 'সাপ্লায়ার পণ্য ক্রয়',
          createdByUid: params.adminUid,
          purchasedAt: nowDate,
        });

        createdProducts.push({
          productId: targetProduct.id,
          variantId: targetVariant.id,
          title: targetProduct.title,
          sku: targetVariant.sku,
          quantity: qty,
        });

        memoItems.push({
          productTitle: targetProduct.title,
          sku: targetVariant.sku,
          size: '',
          color: targetVariant.color || color,
          quantity: qty,
          returnedQty: 0,
          unitCost: costPrice,
          totalCost: lineCost,
        });
      }

      const cleanPaid = Math.max(0, Math.trunc(Number(params.paidAmount || 0)));
      const cleanMethod =
        String(params.paymentMethod || 'CASH').trim().toUpperCase().slice(0, 30) ||
        'CASH';
      if (cleanPaid > 0) {
        await tx.insert(supplierPayments).values({
          supplierId: resolvedSupplierId,
          memoNo,
          amount: cleanPaid,
          paymentMethod: cleanMethod,
          note:
            cleanNote ||
            `পণ্য ক্রয়কালীন পরিশোধ (${createdProducts.length} টি মডেল, ${totalQty} জোড়া)`,
          createdByUid: params.adminUid,
        });

        await tx.insert(ledgerEntries).values({
          invoiceNo: memoNo,
          type: 'DEBIT',
          description: `সাপ্লায়ার পরিশোধ (${resolvedSupplierName}) — ${createdProducts.length} টি মডেল (${totalQty} জোড়া)`,
          debit: cleanPaid,
          credit: 0,
          createdByUid: params.adminUid,
        });
      }

      const [shopCfg] = await tx
        .select()
        .from(shopSettings)
        .orderBy(asc(shopSettings.id))
        .limit(1);

      const memo = buildSupplierPurchaseMemoObj({
        idSeed: createdProducts[0]?.variantId || Date.now(),
        memoNo,
        issuedAt: nowDate.toISOString(),
        sellerCfg: shopCfg || DEFAULT_SHOP_SETTINGS,
        supplier: {
          name: resolvedSupplierName,
          phone: resolvedSupplierPhone,
          address: resolvedSupplierAddress,
          companyName: resolvedSupplierCompany,
        },
        paymentMethod: cleanMethod,
        items: memoItems,
        returnedQty: 0,
        returnedAmount: 0,
        paidAmount: cleanPaid,
        previousDue,
        note: cleanNote,
      });

      return {
        supplierId: resolvedSupplierId,
        supplierName: resolvedSupplierName,
        memoNo,
        itemCount: createdProducts.length,
        totalQty,
        totalCost,
        previousDue,
        paidAmount: cleanPaid,
        dueAmount: Math.max(0, totalCost + previousDue - cleanPaid),
        items: createdProducts,
        memo,
      };
    });
  } catch (error: any) {
    console.error('createSupplierBulkPurchaseAdmin failed:', error);
    throw new Error(error?.message || 'Failed to record supplier bulk purchase.', {
      cause: error,
    });
  }
}

export async function returnSupplierPurchaseItemsAdmin(params: {
  supplierId: number;
  items: Array<{ purchaseId: number; quantity: number }>;
  note?: string;
  adminUid: string;
}) {
  try {
    return await db.transaction(async (tx) => {
      const supplierId = Number(params.supplierId);
      if (!Number.isInteger(supplierId) || supplierId <= 0) {
        throw new Error('Invalid supplier ID.');
      }

      const [sup] = await tx
        .select()
        .from(suppliers)
        .where(eq(suppliers.id, supplierId))
        .limit(1);
      if (!sup) {
        throw new Error('সাপ্লায়ার খুঁজে পাওয়া যায়নি।');
      }

      const cleanItems = (params.items || [])
        .map((it) => ({
          purchaseId: Number(it.purchaseId),
          quantity: Math.trunc(Number(it.quantity || 0)),
        }))
        .filter((it) => Number.isInteger(it.purchaseId) && it.purchaseId > 0 && it.quantity > 0);

      if (cleanItems.length === 0) {
        throw new Error('অন্তত একটি পণ্যের রিটার্ন পরিমাণ দিন।');
      }

      const cleanNote = String(params.note || '').trim().slice(0, 300);
      let returnedPairs = 0;
      let returnAmount = 0;

      for (const reqItem of cleanItems) {
        const [purchase] = await tx
          .select()
          .from(supplierPurchases)
          .where(
            and(
              eq(supplierPurchases.id, reqItem.purchaseId),
              eq(supplierPurchases.supplierId, supplierId)
            )
          )
          .limit(1);

        if (!purchase) {
          throw new Error(`ক্রয় এন্ট্রি #${reqItem.purchaseId} পাওয়া যায়নি।`);
        }

        const alreadyReturned = Math.max(0, purchase.returnedQty || 0);
        const maxByPurchase = Math.max(0, purchase.quantity - alreadyReturned);
        if (reqItem.quantity > maxByPurchase) {
          throw new Error(
            `${purchase.productTitle}-এর সর্বোচ্চ ${maxByPurchase} জোড়া রিটার্ন করা যাবে।`
          );
        }

        if (purchase.variantId) {
          const [variant] = await tx
            .select()
            .from(productVariants)
            .where(eq(productVariants.id, purchase.variantId))
            .limit(1);

          if (variant) {
            const available = Math.max(
              0,
              variant.stockQty - variant.reservedQty - (variant.quotationQty ?? 0)
            );
            if (reqItem.quantity > available) {
              throw new Error(
                `${purchase.productTitle}-এর বর্তমান গুদাম স্টক মাত্র ${available} জোড়া আছে। এর বেশি রিটার্ন করা যাবে না।`
              );
            }

            const nextStock = Math.max(0, variant.stockQty - reqItem.quantity);
            const nextAvailable = Math.max(
              0,
              nextStock - variant.reservedQty - (variant.quotationQty ?? 0)
            );
            await tx
              .update(productVariants)
              .set({
                stockQty: nextStock,
                shopQty: Math.min(variant.shopQty ?? 0, nextAvailable),
              })
              .where(eq(productVariants.id, variant.id));

            await tx.insert(stockMovements).values({
              variantId: variant.id,
              type: 'RETURN',
              quantity: -reqItem.quantity,
              reference: purchase.memoNo || 'SUPPLIER-RETURN',
              note:
                cleanNote ||
                `সাপ্লায়ার রিটার্ন (${sup.name}) — ${purchase.productTitle}`,
              createdByUid: params.adminUid,
            });
          }
        }

        const itemReturnAmount = Math.max(0, purchase.unitCost * reqItem.quantity);
        await tx
          .update(supplierPurchases)
          .set({
            returnedQty: alreadyReturned + reqItem.quantity,
          })
          .where(eq(supplierPurchases.id, purchase.id));

        await tx.insert(supplierPurchaseReturns).values({
          supplierId,
          purchaseId: purchase.id,
          variantId: purchase.variantId ?? null,
          memoNo: purchase.memoNo || '',
          productTitle: purchase.productTitle,
          sku: purchase.sku,
          size: purchase.size,
          quantity: reqItem.quantity,
          unitCost: purchase.unitCost,
          returnAmount: itemReturnAmount,
          note: cleanNote || 'সাপ্লায়ারকে পণ্য ফেরত',
          createdByUid: params.adminUid,
        });

        returnedPairs += reqItem.quantity;
        returnAmount += itemReturnAmount;
      }

      return {
        supplierId,
        returnedPairs,
        returnAmount,
      };
    });
  } catch (error: any) {
    console.error('returnSupplierPurchaseItemsAdmin failed:', error);
    throw new Error(error?.message || 'Failed to return purchased items to supplier.', {
      cause: error,
    });
  }
}

export async function splitShopStockSizesAdmin(params: {
  productId: number;
  imageUrl?: string;
  description?: string;
  retailPrice?: number;
  wholesalePrice?: number;
  sourceVariantId?: number | null;
  sizes: Array<{ size: string; quantity: number; shopQty?: number }>;
  adminUid: string;
}) {
  try {
    return await db.transaction(async (tx) => {
      const productId = Number(params.productId);
      if (!Number.isInteger(productId) || productId <= 0) {
        throw new Error('Invalid product ID.');
      }

      const [product] = await tx
        .select()
        .from(products)
        .where(eq(products.id, productId))
        .limit(1);
      if (!product) {
        throw new Error('প্রোডাক্টটি খুঁজে পাওয়া যায়নি।');
      }

      const existingVariants = await tx
        .select()
        .from(productVariants)
        .where(eq(productVariants.productId, productId))
        .orderBy(asc(productVariants.id));

      const updateProdPatch: Partial<typeof products.$inferInsert> = {};
      if (params.imageUrl !== undefined && String(params.imageUrl).trim()) {
        updateProdPatch.imageUrl = sanitizeSafeImageUrl(params.imageUrl);
      }
      if (params.description !== undefined) {
        const cleanDesc = sanitizeRichTextHtml(String(params.description || ''));
        updateProdPatch.description = stripHtmlTags(cleanDesc)
          ? cleanDesc
          : '';
      }
      if (Object.keys(updateProdPatch).length > 0) {
        await tx
          .update(products)
          .set(updateProdPatch)
          .where(eq(products.id, productId));
      }

      const cleanRetail =
        params.retailPrice !== undefined && Number.isFinite(Number(params.retailPrice))
          ? Math.max(0, Math.trunc(Number(params.retailPrice)))
          : null;
      const cleanWholesale =
        params.wholesalePrice !== undefined && Number.isFinite(Number(params.wholesalePrice))
          ? Math.max(0, Math.trunc(Number(params.wholesalePrice)))
          : null;

      if (cleanRetail !== null || cleanWholesale !== null) {
        for (const v of existingVariants) {
          if (!v.isActive) continue;
          await tx
            .update(productVariants)
            .set({
              ...(cleanRetail !== null && cleanRetail > 0 ? { retailPrice: cleanRetail } : {}),
              ...(cleanWholesale !== null && cleanWholesale > 0
                ? { wholesalePrice: cleanWholesale }
                : {}),
            })
            .where(eq(productVariants.id, v.id));
        }
      }

      // Normalize requested size selections (stored on products.shopSizesJson only — never split productVariants!)
      const normalizedSizes: Array<{
        size: string;
        qty: number;
      }> = [];
      const seenSizes = new Set<string>();
      for (const raw of params.sizes || []) {
        const sizeLabel = String(raw.size || '').trim().toUpperCase().slice(0, 20);
        const qty = Math.trunc(Number(raw.quantity ?? raw.shopQty ?? 0));
        if (!sizeLabel || qty <= 0) continue;
        if (sizeLabel === 'CARTON') {
          throw new Error('শপ পেজের জন্য নির্দিষ্ট সাইজ (যেমন: 40, 41, 42) দিন।');
        }
        if (seenSizes.has(sizeLabel)) {
          throw new Error(`সাইজ ${sizeLabel} একাধিকবার দেওয়া হয়েছে।`);
        }
        seenSizes.add(sizeLabel);
        normalizedSizes.push({
          size: sizeLabel,
          qty,
        });
      }

      const activeVariants = existingVariants.filter((v) => v.isActive);
      const totalWarehouseAvailable = activeVariants.reduce(
        (sum, v) =>
          sum + Math.max(0, v.stockQty - v.reservedQty - (v.quotationQty ?? 0)),
        0
      );
      const totalSelectedQty = normalizedSizes.reduce((s, r) => s + r.qty, 0);

      if (totalSelectedQty > totalWarehouseAvailable) {
        throw new Error(
          `মোট নির্বাচিত পরিমাণ (${totalSelectedQty} জোড়া) উপলব্ধ স্টক (${totalWarehouseAvailable} জোড়া)-এর বেশি হতে পারবে না।`
        );
      }

      await tx
        .update(products)
        .set({ shopSizesJson: normalizedSizes })
        .where(eq(products.id, productId));

      return {
        productId,
        movedQty: totalSelectedQty,
        createdOrUpdatedSizes: normalizedSizes.length,
      };
    });
  } catch (error: any) {
    console.error('splitShopStockSizesAdmin failed:', error);
    throw new Error(error?.message || 'Failed to assign shop sizes.', {
      cause: error,
    });
  }
}

// ================= SALE QUOTATIONS (কোটেশন ও বুকড স্টক) =================

function formatSaleQuotationRow(
  q: typeof saleQuotations.$inferSelect,
  items: Array<typeof saleQuotationItems.$inferSelect>
) {
  return {
    id: q.id,
    quotationNumber: q.quotationNumber,
    saleType: q.saleType,
    wholesalerUserId: q.wholesalerUserId ?? null,
    customerName: q.customerName,
    customerPhone: q.customerPhone,
    shippingAddress: q.shippingAddress,
    status: q.status,
    subtotal: q.subtotal,
    discountPercent: q.discountPercent,
    discountAmount: q.discountAmount,
    lessAmount: q.lessAmount,
    totalAmount: q.totalAmount,
    note: q.note,
    convertedOrderId: q.convertedOrderId ?? null,
    convertedOrderNumber: q.convertedOrderNumber || '',
    convertedAt: q.convertedAt ? q.convertedAt.toISOString() : null,
    createdByUid: q.createdByUid,
    createdAt: q.createdAt ? q.createdAt.toISOString() : new Date().toISOString(),
    updatedAt: q.updatedAt ? q.updatedAt.toISOString() : new Date().toISOString(),
    items: items.map((it) => ({
      id: it.id,
      quotationId: it.quotationId,
      productId: it.productId,
      productTitle: it.productTitle,
      sku: it.sku,
      color: it.color,
      quantity: it.quantity,
      unitPrice: it.unitPrice,
      lineTotal: it.lineTotal,
    })),
  };
}

async function allocateQuotationProductsInTx(
  tx: any,
  saleType: 'WHOLESALE' | 'RETAIL',
  rawItems: Array<{ productId: number; quantity: number }>,
  releaseByVariant: Map<number, number> = new Map()
) {
  const mergedReq = new Map<number, number>();
  for (const row of rawItems) {
    const pid = Math.trunc(Number(row.productId));
    const qty = Math.trunc(Number(row.quantity));
    if (!Number.isInteger(pid) || pid <= 0 || !Number.isFinite(qty) || qty <= 0) {
      throw new Error('প্রতিটি পণ্যের সঠিক আইডি ও পরিমাণ দিন।');
    }
    mergedReq.set(pid, (mergedReq.get(pid) || 0) + qty);
  }

  if (mergedReq.size === 0) {
    throw new Error('অন্তত একটি পণ্য যোগ করুন।');
  }

  const productIds = Array.from(mergedReq.keys());
  const prodRows = await tx
    .select()
    .from(products)
    .where(inArray(products.id, productIds));
  const productMap = new Map<number, typeof products.$inferSelect>(
    prodRows.map((p: any) => [p.id, p])
  );

  const variantRows = await tx
    .select()
    .from(productVariants)
    .where(
      and(
        inArray(productVariants.productId, productIds),
        eq(productVariants.isActive, true)
      )
    )
    .orderBy(asc(productVariants.id));

  const variantsByProduct = new Map<number, Array<typeof productVariants.$inferSelect>>();
  const remainingAvailable = new Map<number, number>();
  for (const v of variantRows) {
    const list = variantsByProduct.get(v.productId) || [];
    list.push(v);
    variantsByProduct.set(v.productId, list);

    const released = releaseByVariant.get(v.id) || 0;
    const avail = Math.max(
      0,
      v.stockQty - v.reservedQty - Math.max(0, (v.quotationQty ?? 0) - released)
    );
    remainingAvailable.set(v.id, avail);
  }

  const isUnsizedLabel = (sz?: string | null) => {
    const clean = String(sz || '').trim().toUpperCase();
    return clean === '' || clean === '—' || clean === 'CARTON' || clean === 'ASSORTED';
  };

  let subtotal = 0;
  const bookByVariant = new Map<number, number>();
  const preparedItems: Array<{
    productId: number;
    productTitle: string;
    sku: string;
    color: string;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
    allocationsJson: Array<{ variantId: number; quantity: number }>;
  }> = [];

  for (const [productId, qty] of mergedReq.entries()) {
    const prod = productMap.get(productId);
    const pVariants = variantsByProduct.get(productId) || [];
    if (!prod || pVariants.length === 0) {
      throw new Error(`পণ্য #${productId} পাওয়া যায়নি বা সক্রিয় স্টক নেই।`);
    }

    const totalProductAvailable = pVariants.reduce(
      (sum, v) => sum + (remainingAvailable.get(v.id) ?? 0),
      0
    );
    if (totalProductAvailable < qty) {
      throw new Error(
        `"${prod.title}"-এর পর্যাপ্ত স্টক নেই। উপলব্ধ আছে: ${totalProductAvailable} জোড়া।`
      );
    }

    const orderedCandidates = [...pVariants].sort((a, b) => {
      const aUnsized = isUnsizedLabel(a.size) ? 0 : 1;
      const bUnsized = isUnsizedLabel(b.size) ? 0 : 1;
      if (aUnsized !== bUnsized) return aUnsized - bUnsized;
      return a.id - b.id;
    });

    let need = qty;
    let primaryVariant = orderedCandidates[0];
    let pickedPrimary = false;
    const itemAllocations: Array<{ variantId: number; quantity: number }> = [];

    for (const candidate of orderedCandidates) {
      if (need <= 0) break;
      const avail = remainingAvailable.get(candidate.id) ?? 0;
      if (avail <= 0) continue;
      const take = Math.min(avail, need);
      remainingAvailable.set(candidate.id, avail - take);
      itemAllocations.push({ variantId: candidate.id, quantity: take });
      bookByVariant.set(candidate.id, (bookByVariant.get(candidate.id) || 0) + take);
      if (!pickedPrimary) {
        primaryVariant = candidate;
        pickedPrimary = true;
      }
      need -= take;
    }

    const unitPrice =
      saleType === 'RETAIL'
        ? Math.min(...pVariants.map((v) => v.retailPrice))
        : Math.min(...pVariants.map((v) => v.wholesalePrice));
    const lineTotal = unitPrice * qty;
    subtotal += lineTotal;

    preparedItems.push({
      productId: prod.id,
      productTitle: prod.title || 'LM Footwear',
      sku: primaryVariant.sku,
      color: primaryVariant.color || 'Assorted',
      quantity: qty,
      unitPrice,
      lineTotal,
      allocationsJson: itemAllocations,
    });
  }

  return {
    subtotal,
    preparedItems,
    bookByVariant,
    prodRows,
    variantsByProduct,
    remainingAvailable,
  };
}

async function clampShopSizesAfterQuotationChange(
  tx: any,
  prodRows: Array<typeof products.$inferSelect>,
  variantsByProduct: Map<number, Array<typeof productVariants.$inferSelect>>,
  remainingAvailable: Map<number, number>
) {
  for (const prod of prodRows) {
    const rawList = Array.isArray(prod.shopSizesJson) ? prod.shopSizesJson : [];
    if (rawList.length === 0) continue;
    const pVariants = variantsByProduct.get(prod.id) || [];
    const newTotalAvailable = pVariants.reduce(
      (sum, v) => sum + Math.max(0, remainingAvailable.get(v.id) ?? 0),
      0
    );
    const cleanList = rawList
      .map((entry) => ({
        size: String(entry?.size || '').trim().toUpperCase(),
        qty: Math.max(0, Math.trunc(Number(entry?.qty || 0))),
      }))
      .filter((entry) => entry.size && entry.qty > 0);
    const totalConfigured = cleanList.reduce((s, r) => s + r.qty, 0);
    if (totalConfigured > newTotalAvailable) {
      let budget = newTotalAvailable;
      const clampedList = cleanList
        .map((entry) => {
          const keep = Math.max(0, Math.min(entry.qty, budget));
          budget = Math.max(0, budget - keep);
          return { size: entry.size, qty: keep };
        })
        .filter((entry) => entry.qty > 0);
      await tx
        .update(products)
        .set({ shopSizesJson: clampedList })
        .where(eq(products.id, prod.id));
    }
  }
}

export async function listSaleQuotationsAdmin() {
  try {
    const [allQuotations, allItems] = await Promise.all([
      db
        .select()
        .from(saleQuotations)
        .orderBy(desc(saleQuotations.createdAt), desc(saleQuotations.id)),
      db.select().from(saleQuotationItems).orderBy(asc(saleQuotationItems.id)),
    ]);

    const itemsByQuotation = new Map<number, Array<typeof saleQuotationItems.$inferSelect>>();
    for (const item of allItems) {
      const list = itemsByQuotation.get(item.quotationId) || [];
      list.push(item);
      itemsByQuotation.set(item.quotationId, list);
    }

    return allQuotations.map((q) =>
      formatSaleQuotationRow(q, itemsByQuotation.get(q.id) || [])
    );
  } catch (error) {
    console.error('listSaleQuotationsAdmin failed:', error);
    throw new Error('Failed to load sale quotations.', { cause: error });
  }
}

export async function createSaleQuotationTransaction(params: {
  saleType?: 'WHOLESALE' | 'RETAIL';
  wholesalerUserId?: number | null;
  customerName?: string;
  customerPhone?: string;
  shippingAddress?: string;
  discountPercent?: number;
  lessAmount?: number;
  note?: string;
  adminUid: string;
  items: Array<{ productId: number; quantity: number }>;
}) {
  try {
    return await db.transaction(async (tx) => {
      const saleType: 'WHOLESALE' | 'RETAIL' =
        params.saleType === 'RETAIL' ? 'RETAIL' : 'WHOLESALE';

      let resolvedWholesalerId: number | null = null;
      let resolvedName = String(params.customerName || '').trim().slice(0, 160);
      let resolvedPhone = String(params.customerPhone || '').trim().slice(0, 60);
      let resolvedAddress = String(params.shippingAddress || '').trim().slice(0, 300);

      if (
        params.wholesalerUserId !== undefined &&
        params.wholesalerUserId !== null &&
        Number.isInteger(Number(params.wholesalerUserId)) &&
        Number(params.wholesalerUserId) > 0
      ) {
        const [partner] = await tx
          .select()
          .from(users)
          .where(eq(users.id, Number(params.wholesalerUserId)))
          .limit(1);
        if (!partner) {
          throw new Error('নির্বাচিত পার্টনার পাওয়া যায়নি।');
        }
        resolvedWholesalerId = partner.id;
        if (!resolvedName) resolvedName = partner.companyName || partner.name;
        if (!resolvedPhone) resolvedPhone = partner.phone || '';
        if (!resolvedAddress) resolvedAddress = partner.address || '';
      }

      if (!resolvedName) {
        throw new Error('ক্রেতা বা হোলসেলারের নাম লিখুন।');
      }

      const {
        subtotal,
        preparedItems,
        bookByVariant,
        prodRows,
        variantsByProduct,
        remainingAvailable,
      } = await allocateQuotationProductsInTx(tx, saleType, params.items);

      const discountPercent = Math.max(
        0,
        Math.min(50, Math.round(Number(params.discountPercent || 0)))
      );
      const discountAmount = Math.round((subtotal * discountPercent) / 100);
      const beforeLess = Math.max(0, subtotal - discountAmount);
      const lessAmount = Math.max(
        0,
        Math.min(beforeLess, Math.trunc(Number(params.lessAmount || 0)))
      );
      const totalAmount = Math.max(0, beforeLess - lessAmount);

      const quotationNumber = `QT-${new Date().getFullYear()}-${String(
        Math.floor(10000 + Math.random() * 89999)
      )}`;

      const [created] = await tx
        .insert(saleQuotations)
        .values({
          quotationNumber,
          saleType,
          wholesalerUserId: resolvedWholesalerId,
          customerName: resolvedName,
          customerPhone: resolvedPhone,
          shippingAddress: resolvedAddress,
          status: 'ACTIVE',
          subtotal,
          discountPercent,
          discountAmount,
          lessAmount,
          totalAmount,
          note: String(params.note || '').trim().slice(0, 300),
          createdByUid: params.adminUid,
        })
        .returning();

      const insertedItems = await tx
        .insert(saleQuotationItems)
        .values(
          preparedItems.map((it) => ({
            quotationId: created.id,
            ...it,
          }))
        )
        .returning();

      for (const [variantId, takeQty] of bookByVariant.entries()) {
        await tx
          .update(productVariants)
          .set({
            quotationQty: sql`${productVariants.quotationQty} + ${takeQty}`,
            shopQty: sql`LEAST(${productVariants.shopQty}, GREATEST(0, ${productVariants.stockQty} - ${productVariants.reservedQty} - (${productVariants.quotationQty} + ${takeQty})))`,
          })
          .where(eq(productVariants.id, variantId));

        await tx.insert(stockMovements).values({
          variantId,
          type: 'RESERVE',
          quantity: takeQty,
          reference: quotationNumber,
          note: `Quotation booked for ${resolvedName}`,
          createdByUid: params.adminUid,
        });
      }

      await clampShopSizesAfterQuotationChange(
        tx,
        prodRows,
        variantsByProduct,
        remainingAvailable
      );

      return formatSaleQuotationRow(created, insertedItems);
    });
  } catch (error: any) {
    console.error('createSaleQuotationTransaction failed:', error);
    throw new Error(error?.message || 'Failed to create quotation.', {
      cause: error,
    });
  }
}

export async function updateSaleQuotationTransaction(
  quotationId: number,
  params: {
    saleType?: 'WHOLESALE' | 'RETAIL';
    wholesalerUserId?: number | null;
    customerName?: string;
    customerPhone?: string;
    shippingAddress?: string;
    discountPercent?: number;
    lessAmount?: number;
    note?: string;
    adminUid: string;
    items: Array<{ productId: number; quantity: number }>;
  }
) {
  try {
    return await db.transaction(async (tx) => {
      const id = Math.trunc(Number(quotationId));
      if (!Number.isInteger(id) || id <= 0) {
        throw new Error('Invalid quotation ID.');
      }

      const [existing] = await tx
        .select()
        .from(saleQuotations)
        .where(eq(saleQuotations.id, id))
        .limit(1);

      if (!existing) {
        throw new Error('কোটেশনটি খুঁজে পাওয়া যায়নি।');
      }
      if (existing.status !== 'ACTIVE') {
        throw new Error('শুধুমাত্র অ্যাক্টিভ কোটেশন এডিট করা যাবে।');
      }

      const oldItems = await tx
        .select()
        .from(saleQuotationItems)
        .where(eq(saleQuotationItems.quotationId, id));

      const releaseByVariant = new Map<number, number>();
      for (const oldItem of oldItems) {
        const allocs = Array.isArray(oldItem.allocationsJson)
          ? oldItem.allocationsJson
          : [];
        for (const a of allocs) {
          const vid = Number(a.variantId);
          const q = Math.max(0, Math.trunc(Number(a.quantity || 0)));
          if (vid > 0 && q > 0) {
            releaseByVariant.set(vid, (releaseByVariant.get(vid) || 0) + q);
          }
        }
      }

      const saleType: 'WHOLESALE' | 'RETAIL' =
        params.saleType === 'RETAIL' ? 'RETAIL' : 'WHOLESALE';

      let resolvedWholesalerId: number | null = null;
      let resolvedName = String(params.customerName || '').trim().slice(0, 160);
      let resolvedPhone = String(params.customerPhone || '').trim().slice(0, 60);
      let resolvedAddress = String(params.shippingAddress || '').trim().slice(0, 300);

      if (
        params.wholesalerUserId !== undefined &&
        params.wholesalerUserId !== null &&
        Number.isInteger(Number(params.wholesalerUserId)) &&
        Number(params.wholesalerUserId) > 0
      ) {
        const [partner] = await tx
          .select()
          .from(users)
          .where(eq(users.id, Number(params.wholesalerUserId)))
          .limit(1);
        if (!partner) {
          throw new Error('নির্বাচিত পার্টনার পাওয়া যায়নি।');
        }
        resolvedWholesalerId = partner.id;
        if (!resolvedName) resolvedName = partner.companyName || partner.name;
        if (!resolvedPhone) resolvedPhone = partner.phone || '';
        if (!resolvedAddress) resolvedAddress = partner.address || '';
      }

      if (!resolvedName) {
        throw new Error('ক্রেতা বা হোলসেলারের নাম লিখুন।');
      }

      const {
        subtotal,
        preparedItems,
        bookByVariant,
        prodRows,
        variantsByProduct,
        remainingAvailable,
      } = await allocateQuotationProductsInTx(
        tx,
        saleType,
        params.items,
        releaseByVariant
      );

      // Apply exact net delta to productVariants.quotationQty across old & new variants
      const touchedVariantIds = new Set<number>([
        ...releaseByVariant.keys(),
        ...bookByVariant.keys(),
      ]);

      for (const vid of touchedVariantIds) {
        const released = releaseByVariant.get(vid) || 0;
        const booked = bookByVariant.get(vid) || 0;
        const netDelta = booked - released;
        if (netDelta === 0) continue;

        if (netDelta > 0) {
          await tx
            .update(productVariants)
            .set({
              quotationQty: sql`${productVariants.quotationQty} + ${netDelta}`,
              shopQty: sql`LEAST(${productVariants.shopQty}, GREATEST(0, ${productVariants.stockQty} - ${productVariants.reservedQty} - (${productVariants.quotationQty} + ${netDelta})))`,
            })
            .where(eq(productVariants.id, vid));

          await tx.insert(stockMovements).values({
            variantId: vid,
            type: 'RESERVE',
            quantity: netDelta,
            reference: existing.quotationNumber,
            note: `Quotation updated (+${netDelta})`,
            createdByUid: params.adminUid,
          });
        } else {
          const releaseAmount = Math.abs(netDelta);
          await tx
            .update(productVariants)
            .set({
              quotationQty: sql`GREATEST(0, ${productVariants.quotationQty} - ${releaseAmount})`,
            })
            .where(eq(productVariants.id, vid));

          await tx.insert(stockMovements).values({
            variantId: vid,
            type: 'RELEASE',
            quantity: releaseAmount,
            reference: existing.quotationNumber,
            note: `Quotation updated (-${releaseAmount})`,
            createdByUid: params.adminUid,
          });
        }
      }

      await clampShopSizesAfterQuotationChange(
        tx,
        prodRows,
        variantsByProduct,
        remainingAvailable
      );

      const discountPercent = Math.max(
        0,
        Math.min(50, Math.round(Number(params.discountPercent || 0)))
      );
      const discountAmount = Math.round((subtotal * discountPercent) / 100);
      const beforeLess = Math.max(0, subtotal - discountAmount);
      const lessAmount = Math.max(
        0,
        Math.min(beforeLess, Math.trunc(Number(params.lessAmount || 0)))
      );
      const totalAmount = Math.max(0, beforeLess - lessAmount);

      const [updated] = await tx
        .update(saleQuotations)
        .set({
          saleType,
          wholesalerUserId: resolvedWholesalerId,
          customerName: resolvedName,
          customerPhone: resolvedPhone,
          shippingAddress: resolvedAddress,
          subtotal,
          discountPercent,
          discountAmount,
          lessAmount,
          totalAmount,
          note: String(params.note || '').trim().slice(0, 300),
          updatedAt: new Date(),
        })
        .where(eq(saleQuotations.id, id))
        .returning();

      await tx
        .delete(saleQuotationItems)
        .where(eq(saleQuotationItems.quotationId, id));

      const insertedItems = await tx
        .insert(saleQuotationItems)
        .values(
          preparedItems.map((it) => ({
            quotationId: id,
            ...it,
          }))
        )
        .returning();

      return formatSaleQuotationRow(updated, insertedItems);
    });
  } catch (error: any) {
    console.error('updateSaleQuotationTransaction failed:', error);
    throw new Error(error?.message || 'Failed to update quotation.', {
      cause: error,
    });
  }
}

export async function deleteSaleQuotationTransaction(
  quotationId: number,
  adminUid: string
) {
  try {
    return await db.transaction(async (tx) => {
      const id = Math.trunc(Number(quotationId));
      if (!Number.isInteger(id) || id <= 0) {
        throw new Error('Invalid quotation ID.');
      }

      const [existing] = await tx
        .select()
        .from(saleQuotations)
        .where(eq(saleQuotations.id, id))
        .limit(1);

      if (!existing) {
        throw new Error('কোটেশনটি খুঁজে পাওয়া যায়নি।');
      }
      if (existing.status === 'CONVERTED') {
        throw new Error('বিক্রি হয়ে যাওয়া কোটেশন ডিলিট করা যাবে না।');
      }

      const items = await tx
        .select()
        .from(saleQuotationItems)
        .where(eq(saleQuotationItems.quotationId, id));

      if (existing.status === 'ACTIVE') {
        const releaseByVariant = new Map<number, number>();
        for (const item of items) {
          const allocs = Array.isArray(item.allocationsJson)
            ? item.allocationsJson
            : [];
          for (const a of allocs) {
            const vid = Number(a.variantId);
            const q = Math.max(0, Math.trunc(Number(a.quantity || 0)));
            if (vid > 0 && q > 0) {
              releaseByVariant.set(vid, (releaseByVariant.get(vid) || 0) + q);
            }
          }
        }

        for (const [vid, releaseQty] of releaseByVariant.entries()) {
          await tx
            .update(productVariants)
            .set({
              quotationQty: sql`GREATEST(0, ${productVariants.quotationQty} - ${releaseQty})`,
            })
            .where(eq(productVariants.id, vid));

          await tx.insert(stockMovements).values({
            variantId: vid,
            type: 'RELEASE',
            quantity: releaseQty,
            reference: existing.quotationNumber,
            note: `Quotation cancelled/deleted`,
            createdByUid: adminUid,
          });
        }
      }

      await tx.delete(saleQuotations).where(eq(saleQuotations.id, id));
      return { deleted: true, quotationNumber: existing.quotationNumber };
    });
  } catch (error: any) {
    console.error('deleteSaleQuotationTransaction failed:', error);
    throw new Error(error?.message || 'Failed to delete quotation.', {
      cause: error,
    });
  }
}

export async function convertQuotationToSaleTransaction(params: {
  quotationId: number;
  paymentMethod?: string;
  paidAmount?: number;
  note?: string;
  adminUserId: number;
  adminUid: string;
}) {
  try {
    return await db.transaction(async (tx) => {
      const id = Math.trunc(Number(params.quotationId));
      if (!Number.isInteger(id) || id <= 0) {
        throw new Error('Invalid quotation ID.');
      }

      const [quotation] = await tx
        .select()
        .from(saleQuotations)
        .where(eq(saleQuotations.id, id))
        .limit(1);

      if (!quotation) {
        throw new Error('কোটেশনটি খুঁজে পাওয়া যায়নি।');
      }
      if (quotation.status === 'CONVERTED') {
        throw new Error('এই কোটেশনটি ইতিমধ্যে বিক্রিতে রূপান্তরিত হয়েছে।');
      }
      if (quotation.status !== 'ACTIVE') {
        throw new Error('শুধুমাত্র অ্যাক্টিভ কোটেশন থেকে বিক্রি সম্পন্ন করা যাবে।');
      }

      const qItems = await tx
        .select()
        .from(saleQuotationItems)
        .where(eq(saleQuotationItems.quotationId, id))
        .orderBy(asc(saleQuotationItems.id));

      if (qItems.length === 0) {
        throw new Error('কোটেশনে কোনো পণ্য নেই।');
      }

      const deductByVariant = new Map<number, number>();
      const itemPrimaryVariant = new Map<number, number>();

      for (const item of qItems) {
        const allocs = Array.isArray(item.allocationsJson)
          ? item.allocationsJson
          : [];
        if (allocs.length > 0) {
          itemPrimaryVariant.set(item.id, Number(allocs[0].variantId));
          for (const a of allocs) {
            const vid = Number(a.variantId);
            const q = Math.max(0, Math.trunc(Number(a.quantity || 0)));
            if (vid > 0 && q > 0) {
              deductByVariant.set(vid, (deductByVariant.get(vid) || 0) + q);
            }
          }
        } else {
          const [fallbackVar] = await tx
            .select()
            .from(productVariants)
            .where(
              and(
                eq(productVariants.productId, item.productId),
                eq(productVariants.isActive, true)
              )
            )
            .orderBy(asc(productVariants.id))
            .limit(1);
          if (!fallbackVar) {
            throw new Error(`"${item.productTitle}"-এর ভ্যারিয়েন্ট পাওয়া যায়নি।`);
          }
          itemPrimaryVariant.set(item.id, fallbackVar.id);
          deductByVariant.set(
            fallbackVar.id,
            (deductByVariant.get(fallbackVar.id) || 0) + item.quantity
          );
        }
      }

      const orderType: 'WHOLESALE' | 'RETAIL' =
        quotation.saleType === 'RETAIL' ? 'RETAIL' : 'WHOLESALE';
      const orderNum = `LM-${new Date().getFullYear()}-${String(
        Math.floor(10000 + Math.random() * 89999)
      )}`;

      const totalAmount = Math.max(0, quotation.totalAmount);
      const paidAmount =
        params.paidAmount !== undefined
          ? Math.max(0, Math.min(totalAmount, Math.trunc(Number(params.paidAmount))))
          : totalAmount;
      const dueAmount = Math.max(0, totalAmount - paidAmount);
      const paymentStatus =
        paidAmount >= totalAmount && totalAmount > 0
          ? 'PAID'
          : paidAmount > 0
          ? 'PARTIAL_PAID'
          : 'UNPAID';
      const paymentMethod = String(params.paymentMethod || 'COD').trim() || 'COD';
      const noteText =
        String(params.note || '').trim() ||
        quotation.note ||
        `Converted from Quotation ${quotation.quotationNumber}`;

      const [createdOrder] = await tx
        .insert(orders)
        .values({
          orderNumber: orderNum,
          orderType,
          userId: quotation.wholesalerUserId || params.adminUserId,
          createdByAdminUid: params.adminUid,
          customerName: quotation.customerName,
          customerPhone: quotation.customerPhone || 'N/A',
          shippingAddress: quotation.shippingAddress || 'Showroom Counter',
          paymentMethod,
          paymentStatus,
          status: 'COMPLETED',
          subtotal: quotation.subtotal,
          discountAmount: quotation.discountAmount,
          lessAmount: quotation.lessAmount,
          shippingFee: 0,
          courierCharge: 0,
          totalAmount,
          paidAmount,
          dueAmount,
          note: noteText,
          completedAt: new Date(),
        })
        .returning();

      const preparedOrderItems = qItems.map((item) => ({
        orderId: createdOrder.id,
        variantId: itemPrimaryVariant.get(item.id)!,
        productTitle: item.productTitle,
        sku: item.sku,
        size: '',
        color: item.color || 'Assorted',
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        lineTotal: item.lineTotal,
      }));

      await tx.insert(orderItems).values(preparedOrderItems);

      // Deduct physical stock AND release booked quotationQty
      for (const [variantId, takeQty] of deductByVariant.entries()) {
        const [vRow] = await tx
          .select()
          .from(productVariants)
          .where(eq(productVariants.id, variantId))
          .limit(1);
        if (!vRow) {
          throw new Error(`Variant #${variantId} not found.`);
        }
        if (vRow.stockQty < takeQty) {
          throw new Error(
            `স্টক যথেষ্ট নেই (${vRow.sku}): গুদামে ${vRow.stockQty} জোড়া আছে, প্রয়োজন ${takeQty} জোড়া।`
          );
        }

        await tx
          .update(productVariants)
          .set({
            stockQty: sql`GREATEST(0, ${productVariants.stockQty} - ${takeQty})`,
            quotationQty: sql`GREATEST(0, ${productVariants.quotationQty} - ${takeQty})`,
            shopQty: sql`LEAST(${productVariants.shopQty}, GREATEST(0, (${productVariants.stockQty} - ${takeQty}) - ${productVariants.reservedQty} - GREATEST(0, ${productVariants.quotationQty} - ${takeQty})))`,
          })
          .where(eq(productVariants.id, variantId));

        await tx.insert(stockMovements).values({
          variantId,
          type: 'OUT',
          quantity: -takeQty,
          reference: createdOrder.orderNumber,
          note: `${orderType} sale from Quotation ${quotation.quotationNumber}`,
          createdByUid: params.adminUid,
        });
      }

      const [shopCfg] = await tx
        .select()
        .from(shopSettings)
        .orderBy(asc(shopSettings.id))
        .limit(1);
      const sellerCfg = shopCfg || DEFAULT_SHOP_SETTINGS;
      const memoNumber = `MEMO-${new Date().getFullYear()}-${String(
        createdOrder.id
      ).padStart(5, '0')}`;
      const snapshot = {
        memoNumber,
        orderNumber: createdOrder.orderNumber,
        orderType: createdOrder.orderType,
        issuedAt: new Date().toISOString(),
        seller: {
          brand: sellerCfg.shopName || DEFAULT_SHOP_SETTINGS.shopName,
          proprietorName: sellerCfg.proprietorName || '',
          tagline: sellerCfg.tagline || DEFAULT_SHOP_SETTINGS.tagline,
          address: sellerCfg.address || DEFAULT_SHOP_SETTINGS.address,
          phone: sellerCfg.phone || DEFAULT_SHOP_SETTINGS.phone,
          email: sellerCfg.email || DEFAULT_SHOP_SETTINGS.email,
          logoUrl: sellerCfg.logoUrl || '',
          website: sellerCfg.website || '',
          footerNote: sellerCfg.memoFooterNote || DEFAULT_SHOP_SETTINGS.memoFooterNote,
        },
        buyer: {
          name: createdOrder.customerName,
          phone: createdOrder.customerPhone,
          address: createdOrder.shippingAddress,
        },
        paymentMethod: createdOrder.paymentMethod,
        createdByAdmin: true,
        items: preparedOrderItems.map(({ orderId: _oid, ...rest }) => rest),
        subtotal: quotation.subtotal,
        discountAmount: quotation.discountAmount,
        lessAmount: quotation.lessAmount,
        shippingFee: 0,
        totalAmount,
        paidAmount,
        dueAmount,
        note: noteText,
      };

      const [memo] = await tx
        .insert(invoiceMemos)
        .values({
          memoNumber,
          orderId: createdOrder.id,
          snapshotJson: snapshot,
        })
        .returning();

      if (paidAmount > 0) {
        await tx.insert(ledgerEntries).values({
          invoiceNo: memoNumber,
          type: 'CREDIT',
          description: `কোটেশন থেকে বিক্রি (${orderType === 'WHOLESALE' ? 'পাইকারি' : 'খুচরা'}: ${createdOrder.customerName} · ${quotation.quotationNumber})`,
          debit: 0,
          credit: paidAmount,
          createdByUid: params.adminUid,
        });
      }

      const [updatedQuotation] = await tx
        .update(saleQuotations)
        .set({
          status: 'CONVERTED',
          convertedOrderId: createdOrder.id,
          convertedOrderNumber: createdOrder.orderNumber,
          convertedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(saleQuotations.id, id))
        .returning();

      return {
        quotation: formatSaleQuotationRow(updatedQuotation, qItems),
        order: createdOrder,
        memo,
      };
    });
  } catch (error: any) {
    console.error('convertQuotationToSaleTransaction failed:', error);
    throw new Error(error?.message || 'Failed to convert quotation to sale.', {
      cause: error,
    });
  }
}

const VALID_EVENT_CATEGORIES = new Set([
  'PLAN',
  'MEETING',
  'SUPPLIER',
  'DELIVERY',
  'PROMO',
  'REMINDER',
]);
const VALID_EVENT_PRIORITIES = new Set(['NORMAL', 'IMPORTANT', 'URGENT']);
const VALID_EVENT_STATUSES = new Set(['PENDING', 'COMPLETED']);
const EVENT_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const EVENT_TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

let adminEventsTableReady = false;

async function ensureAdminEventsTable() {
  if (adminEventsTableReady) return;
  try {
    const check = await db.execute(
      sql`SELECT to_regclass('public.admin_events') AS reg`
    );
    const firstRow = Array.isArray((check as any)?.rows)
      ? (check as any).rows[0]
      : undefined;
    if (firstRow && firstRow.reg) {
      adminEventsTableReady = true;
      return;
    }
  } catch {
    // ignore check error and try creating below
  }

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS admin_events (
      id serial PRIMARY KEY,
      title text NOT NULL,
      note text NOT NULL DEFAULT '',
      event_date text NOT NULL,
      event_time text NOT NULL DEFAULT '',
      category text NOT NULL DEFAULT 'PLAN',
      priority text NOT NULL DEFAULT 'NORMAL',
      status text NOT NULL DEFAULT 'PENDING',
      created_by_uid text NOT NULL DEFAULT 'admin',
      created_by_name text NOT NULL DEFAULT '',
      created_at timestamp DEFAULT now(),
      updated_at timestamp DEFAULT now()
    )
  `);
  adminEventsTableReady = true;
}

export async function listAdminEventsAdmin() {
  await ensureAdminEventsTable();
  return db
    .select()
    .from(adminEvents)
    .orderBy(asc(adminEvents.eventDate), asc(adminEvents.eventTime), desc(adminEvents.id));
}

export async function createAdminEventAdmin(params: {
  title: string;
  note?: string;
  eventDate: string;
  eventTime?: string;
  category?: string;
  priority?: string;
  createdByUid: string;
  createdByName: string;
}) {
  await ensureAdminEventsTable();

  const cleanTitle = (params.title || '').trim();
  if (!cleanTitle || cleanTitle.length > 160) {
    throw new Error('ইভেন্ট বা প্ল্যানের শিরোনাম দিন (সর্বোচ্চ ১৬০ অক্ষর)।');
  }

  const cleanDate = (params.eventDate || '').trim();
  if (!EVENT_DATE_REGEX.test(cleanDate)) {
    throw new Error('সঠিক তারিখ নির্বাচন করুন (YYYY-MM-DD)।');
  }

  const cleanTime = (params.eventTime || '').trim();
  if (cleanTime && !EVENT_TIME_REGEX.test(cleanTime)) {
    throw new Error('সঠিক সময় দিন (HH:MM)।');
  }

  const rawCategory = (params.category || 'PLAN').trim().toUpperCase();
  const category = VALID_EVENT_CATEGORIES.has(rawCategory) ? rawCategory : 'PLAN';

  const rawPriority = (params.priority || 'NORMAL').trim().toUpperCase();
  const priority = VALID_EVENT_PRIORITIES.has(rawPriority) ? rawPriority : 'NORMAL';

  const cleanNote = (params.note || '').trim().slice(0, 2000);

  const [created] = await db
    .insert(adminEvents)
    .values({
      title: cleanTitle,
      note: cleanNote,
      eventDate: cleanDate,
      eventTime: cleanTime,
      category,
      priority,
      status: 'PENDING',
      createdByUid: params.createdByUid,
      createdByName: (params.createdByName || '').trim(),
    })
    .returning();

  return created;
}

export async function updateAdminEventAdmin(
  id: number,
  params: {
    title?: string;
    note?: string;
    eventDate?: string;
    eventTime?: string;
    category?: string;
    priority?: string;
    status?: string;
  }
) {
  await ensureAdminEventsTable();
  const [existing] = await db.select().from(adminEvents).where(eq(adminEvents.id, id));
  if (!existing) {
    throw new Error('ইভেন্টটি পাওয়া যায়নি।');
  }

  const nextTitle =
    params.title !== undefined ? params.title.trim() : existing.title;
  if (!nextTitle || nextTitle.length > 160) {
    throw new Error('ইভেন্ট বা প্ল্যানের শিরোনাম দিন (সর্বোচ্চ ১৬০ অক্ষর)।');
  }

  const nextDate =
    params.eventDate !== undefined ? params.eventDate.trim() : existing.eventDate;
  if (!EVENT_DATE_REGEX.test(nextDate)) {
    throw new Error('সঠিক তারিখ নির্বাচন করুন (YYYY-MM-DD)।');
  }

  const nextTime =
    params.eventTime !== undefined ? params.eventTime.trim() : existing.eventTime;
  if (nextTime && !EVENT_TIME_REGEX.test(nextTime)) {
    throw new Error('সঠিক সময় দিন (HH:MM)।');
  }

  const rawCategory =
    params.category !== undefined
      ? params.category.trim().toUpperCase()
      : existing.category;
  const nextCategory = VALID_EVENT_CATEGORIES.has(rawCategory)
    ? rawCategory
    : existing.category;

  const rawPriority =
    params.priority !== undefined
      ? params.priority.trim().toUpperCase()
      : existing.priority;
  const nextPriority = VALID_EVENT_PRIORITIES.has(rawPriority)
    ? rawPriority
    : existing.priority;

  const rawStatus =
    params.status !== undefined ? params.status.trim().toUpperCase() : existing.status;
  const nextStatus = VALID_EVENT_STATUSES.has(rawStatus)
    ? rawStatus
    : existing.status;

  const nextNote =
    params.note !== undefined ? params.note.trim().slice(0, 2000) : existing.note;

  const [updated] = await db
    .update(adminEvents)
    .set({
      title: nextTitle,
      note: nextNote,
      eventDate: nextDate,
      eventTime: nextTime,
      category: nextCategory,
      priority: nextPriority,
      status: nextStatus,
      updatedAt: new Date(),
    })
    .where(eq(adminEvents.id, id))
    .returning();

  return updated;
}

export async function deleteAdminEventAdmin(id: number) {
  await ensureAdminEventsTable();
  const [deleted] = await db
    .delete(adminEvents)
    .where(eq(adminEvents.id, id))
    .returning();
  if (!deleted) {
    throw new Error('ইভেন্টটি পাওয়া যায়নি।');
  }
  return deleted;
}


