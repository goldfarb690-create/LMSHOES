import express from 'express';
import { eq } from 'drizzle-orm';
import { db } from './db/index.ts';
import { users } from './db/schema.ts';
import {
  adjustVariantStock,
  applyForWholesaler,
  collectOrderDueTransaction,
  collectWholesalerBulkDueTransaction,
  convertQuotationToSaleTransaction,
  createAdminEventAdmin,
  createManualLedgerEntryAdmin,
  createOrderTransaction,
  createProductWithVariants,
  createSaleQuotationTransaction,
  createShopExpenseAdmin,
  createStaffMemberAdmin,
  createSupplierAdmin,
  createSupplierBulkPurchaseAdmin,
  createWholesalerPartnerAdmin,
  deleteAdminEventAdmin,
  deleteInventoryVariantAdmin,
  deleteSaleQuotationTransaction,
  deleteStaffMemberAdmin,
  deleteSupplierAdmin,
  findUserByEmailForAuth,
  getAdminOverviewStats,
  getMemoByOrderId,
  getShopSettings,
  getUserWithPasswordByUid,
  grantDashboardRoleByEmail,
  type AssignableDashboardRole,
  listAdminEventsAdmin,
  listAllOrdersAdmin,
  listCatalogProducts,
  listInventoryAdmin,
  listLedgerEntriesAdmin,
  listOrdersForUser,
  listSaleQuotationsAdmin,
  listShopExpensesAdmin,
  listStaffMembersAdmin,
  listSupplierSummariesAdmin,
  listSuppliersAdmin,
  listWholesalersAndUsersAdmin,
  processOrderReturnTransaction,
  recordSupplierPaymentAdmin,
  registerRawUser,
  returnSupplierPurchaseItemsAdmin,
  sanitizePublicUser,
  setUserPasswordAndProfile,
  splitShopStockSizesAdmin,
  updateAdminEventAdmin,
  updateAdminOrderTransaction,
  updateOrderStatusTransaction,
  updateSaleQuotationTransaction,
  updateShopAllocationsAdmin,
  updateBusinessCardConfigAdmin,
  updateInvoiceConfigAdmin,
  updatePageVisibilityAdmin,
  updateShopSettingsAdmin,
  updateStaffMemberStatusAdmin,
  updateUserAdminRoleAdmin,
  updateUserPasswordHash,
  updateUserProfile,
  updateWholesalerStatusAdmin,
} from './db/queries.ts';
import { hashPassword, signSessionToken, verifyPassword } from './lib/authSession.ts';
import {
  type AuthRequest,
  isDashboardRole,
  requireAdmin,
  requireAuth,
  requireDashboardAccess,
  requireManagerOrAdmin,
} from './middleware/auth.ts';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const AUTH_RATE_WINDOW_MS = 15 * 60 * 1000;
const AUTH_RATE_MAX = 25;
const authAttempts = new Map<string, { count: number; resetAt: number }>();

function checkAuthRateLimit(ip: string): boolean {
  const now = Date.now();
  if (authAttempts.size > 1000) {
    for (const [k, v] of authAttempts.entries()) {
      if (v.resetAt <= now) authAttempts.delete(k);
    }
  }
  const existing = authAttempts.get(ip);
  if (!existing || existing.resetAt <= now) {
    authAttempts.set(ip, { count: 1, resetAt: now + AUTH_RATE_WINDOW_MS });
    return true;
  }
  if (existing.count >= AUTH_RATE_MAX) {
    return false;
  }
  existing.count += 1;
  return true;
}

const MAX_REQUEST_URL_LENGTH = 2048;
const SUSPICIOUS_URL_PATTERNS: RegExp[] = [
  /[\x00-\x1F\x7F]/,
  /(^|[\\/])\.\.([\\/]|$)/,
  /<\/?\s*script/i,
  /\b(?:javascript|vbscript)\s*:/i,
  /data\s*:\s*text\/html/i,
  /\bon(?:error|load|click|focus|mouseover|mouseenter|submit)\s*=/i,
  /\bunion\s+(?:all\s+)?select\b/i,
  /;\s*(?:drop|truncate|alter|delete)\s+(?:table|database)\b/i,
  /\b(?:sleep|benchmark)\s*\(\s*\d+/i,
];

function isUnsafeIncomingUrl(rawUrl: string): { unsafe: boolean; tooLong: boolean } {
  if (!rawUrl) return { unsafe: false, tooLong: false };
  if (rawUrl.length > MAX_REQUEST_URL_LENGTH) {
    return { unsafe: true, tooLong: true };
  }

  let candidate = rawUrl;
  for (let i = 0; i < 2; i += 1) {
    if (SUSPICIOUS_URL_PATTERNS.some((pattern) => pattern.test(candidate))) {
      return { unsafe: true, tooLong: false };
    }
    try {
      const decoded = decodeURIComponent(candidate.replace(/\+/g, ' '));
      if (decoded === candidate) break;
      candidate = decoded;
    } catch {
      return { unsafe: true, tooLong: false };
    }
  }

  if (SUSPICIOUS_URL_PATTERNS.some((pattern) => pattern.test(candidate))) {
    return { unsafe: true, tooLong: false };
  }

  return { unsafe: false, tooLong: false };
}

export function createApiApp(options?: {
  beforeRoutes?: (app: express.Express) => void;
}) {
  const app = express();
  app.disable('x-powered-by');

  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('X-DNS-Prefetch-Control', 'off');

    const check = isUnsafeIncomingUrl(req.originalUrl || req.url || '');
    if (check.tooLong) {
      return res.status(414).json({ error: 'Request URL is too long.' });
    }
    if (check.unsafe) {
      return res.status(400).json({ error: 'Blocked invalid or unsafe URL.' });
    }
    next();
  });

  app.use(express.json({ limit: '5mb' }));
  options?.beforeRoutes?.(app);

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'lm-shoes-api' });
  });

  // Public Catalog API
  app.get('/api/products', async (req, res) => {
    try {
      const gender = typeof req.query.gender === 'string' ? req.query.gender : undefined;
      const category = typeof req.query.category === 'string' ? req.query.category : undefined;
      const search = typeof req.query.search === 'string' ? req.query.search : undefined;
      const data = await listCatalogProducts({ gender, category, search });
      res.json(data);
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to load products' });
    }
  });

  // Public Shop Settings API
  app.get('/api/shop-settings', async (_req, res) => {
    try {
      const settings = await getShopSettings();
      res.json(settings);
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to load shop settings' });
    }
  });

  // Public Email & Password Auth APIs
  app.post('/api/auth/register', async (req, res) => {
    const cfIp = req.headers['cf-connecting-ip'];
    const clientIp =
      (typeof cfIp === 'string' && cfIp.trim()) ||
      req.ip ||
      req.socket?.remoteAddress ||
      'unknown';
    if (!checkAuthRateLimit(`reg:${clientIp}`)) {
      return res.status(429).json({
        error: 'Too many attempts. Please wait a few minutes and try again.',
      });
    }
    try {
      const { name, email, phone, address, password, confirmPassword } = req.body || {};
      const cleanName = typeof name === 'string' ? name.trim() : '';
      const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
      const cleanPhone = typeof phone === 'string' ? phone.trim() : '';
      const cleanAddress = typeof address === 'string' ? address.trim() : '';
      const rawPassword = typeof password === 'string' ? password : '';
      const rawConfirm = typeof confirmPassword === 'string' ? confirmPassword : undefined;

      if (cleanName.length < 2 || cleanName.length > 100) {
        return res.status(400).json({ error: 'Name must be between 2 and 100 characters.' });
      }
      if (!EMAIL_PATTERN.test(cleanEmail) || cleanEmail.length > 254) {
        return res.status(400).json({ error: 'Please enter a valid email address.' });
      }
      if (cleanPhone.length < 6 || cleanPhone.length > 30) {
        return res.status(400).json({ error: 'Please enter a valid mobile number.' });
      }
      if (cleanAddress.length > 300) {
        return res.status(400).json({ error: 'Address is too long.' });
      }
      if (rawPassword.length < 6 || rawPassword.length > 128) {
        return res.status(400).json({ error: 'Password must be between 6 and 128 characters.' });
      }
      if (rawConfirm !== undefined && rawConfirm !== rawPassword) {
        return res.status(400).json({ error: 'Passwords do not match.' });
      }

      const passwordHash = hashPassword(rawPassword);
      const user = await registerRawUser({
        name: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        address: cleanAddress,
        passwordHash,
      });
      const token = signSessionToken({ id: user.id, uid: user.uid });
      res.status(201).json({ token, user });
    } catch (error: any) {
      const status = typeof error?.status === 'number' ? error.status : 500;
      res.status(status).json({ error: error.message || 'Registration failed.' });
    }
  });

  app.post('/api/auth/login', async (req, res) => {
    const cfIp = req.headers['cf-connecting-ip'];
    const clientIp =
      (typeof cfIp === 'string' && cfIp.trim()) ||
      req.ip ||
      req.socket?.remoteAddress ||
      'unknown';
    if (!checkAuthRateLimit(`login:${clientIp}`)) {
      return res.status(429).json({
        error: 'Too many login attempts. Please wait a few minutes and try again.',
      });
    }
    try {
      const { email, password } = req.body || {};
      const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
      const rawPassword = typeof password === 'string' ? password : '';

      if (!EMAIL_PATTERN.test(cleanEmail) || !rawPassword) {
        return res.status(400).json({ error: 'Email and password are required.' });
      }

      const row = await findUserByEmailForAuth(cleanEmail);
      if (!row) {
        return res.status(401).json({ error: 'Invalid email or password.' });
      }

      if (!row.passwordHash) {
        return res.status(400).json({
          error:
            'এই Google অ্যাকাউন্টে এখনো পাসওয়ার্ড সেট করা হয়নি। অনুগ্রহ করে "Continue with Google" দিয়ে প্রবেশ করে পাসওয়ার্ড সেট করুন।',
        });
      }

      if (!verifyPassword(rawPassword, row.passwordHash)) {
        return res.status(401).json({ error: 'Invalid email or password.' });
      }

      const user = sanitizePublicUser(row);
      const token = signSessionToken({ id: user.id, uid: user.uid });
      res.json({ token, user });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Login failed.' });
    }
  });

  // Authenticated User & Profile API
  app.get('/api/auth/me', requireAuth, async (req: AuthRequest, res) => {
    res.json(req.dbUser);
  });

  app.patch('/api/auth/profile', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { name, phone, address } = req.body || {};
      const updated = await updateUserProfile(req.dbUser!.uid, { name, phone, address });
      res.json(updated);
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to update profile' });
    }
  });

  app.post('/api/auth/complete-google-setup', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { name, phone, address, password, confirmPassword } = req.body || {};
      const cleanName = typeof name === 'string' ? name.trim() : '';
      const cleanPhone = typeof phone === 'string' ? phone.trim() : '';
      const cleanAddress = typeof address === 'string' ? address.trim() : undefined;
      const rawPassword = typeof password === 'string' ? password : '';
      const rawConfirm = typeof confirmPassword === 'string' ? confirmPassword : undefined;

      if (cleanName.length < 2 || cleanName.length > 100) {
        return res.status(400).json({ error: 'Name must be between 2 and 100 characters.' });
      }
      if (cleanPhone.length < 6 || cleanPhone.length > 30) {
        return res.status(400).json({ error: 'Mobile number is required (min 6 digits).' });
      }
      if (cleanAddress && cleanAddress.length > 300) {
        return res.status(400).json({ error: 'Address is too long.' });
      }
      if (rawPassword.length < 6 || rawPassword.length > 128) {
        return res.status(400).json({ error: 'Password must be between 6 and 128 characters.' });
      }
      if (rawConfirm !== undefined && rawConfirm !== rawPassword) {
        return res.status(400).json({ error: 'Passwords do not match.' });
      }

      const passwordHash = hashPassword(rawPassword);
      const user = await setUserPasswordAndProfile(req.dbUser!.uid, {
        name: cleanName,
        phone: cleanPhone,
        address: cleanAddress,
        passwordHash,
      });
      const token = signSessionToken({ id: user.id, uid: user.uid });
      res.json({ user, token });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to complete Google account setup.' });
    }
  });

  app.post('/api/auth/change-password', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { currentPassword, newPassword, confirmPassword } = req.body || {};
      const rawNew = typeof newPassword === 'string' ? newPassword : '';
      const rawConfirm = typeof confirmPassword === 'string' ? confirmPassword : undefined;

      if (rawNew.length < 6 || rawNew.length > 128) {
        return res.status(400).json({ error: 'New password must be between 6 and 128 characters.' });
      }
      if (rawConfirm !== undefined && rawConfirm !== rawNew) {
        return res.status(400).json({ error: 'Passwords do not match.' });
      }

      const row = await getUserWithPasswordByUid(req.dbUser!.uid);
      if (!row) {
        return res.status(404).json({ error: 'Account not found.' });
      }

      if (row.passwordHash) {
        const provider = req.user?.firebase?.sign_in_provider;
        const authTime = typeof req.user?.auth_time === 'number' ? req.user.auth_time : 0;
        const nowSeconds = Math.floor(Date.now() / 1000);
        const freshGoogleReauth =
          provider === 'google.com' && authTime > 0 && nowSeconds - authTime <= 300;

        const cur = typeof currentPassword === 'string' ? currentPassword : '';
        if (!cur && !freshGoogleReauth) {
          return res.status(400).json({
            error: 'Current password is required (or re-verify with Google).',
          });
        }
        if (cur && !verifyPassword(cur, row.passwordHash)) {
          return res.status(400).json({ error: 'Current password is incorrect.' });
        }
      }

      const nextHash = hashPassword(rawNew);
      const user = await updateUserPasswordHash(req.dbUser!.uid, nextHash);
      res.json({ user });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to update password.' });
    }
  });

  app.post('/api/auth/wholesaler-apply', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (isDashboardRole(req.dbUser!.role)) {
        return res.status(403).json({
          error: 'Dashboard staff/admin accounts cannot apply for a wholesale partner account.',
        });
      }
      const { companyName, tradeLicense, phone, address } = req.body || {};
      if (!companyName || !phone || !address) {
        return res.status(400).json({
          error: 'Company name, phone, and business address are required.',
        });
      }
      const updated = await applyForWholesaler(req.dbUser!.uid, {
        companyName,
        tradeLicense: tradeLicense || '',
        phone,
        address,
      });
      res.json(updated);
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to submit application' });
    }
  });

  // Customer & Wholesaler Orders
  app.get('/api/orders/my', requireAuth, async (req: AuthRequest, res) => {
    try {
      const myOrders = await listOrdersForUser(req.dbUser!.id);
      res.json(myOrders);
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to load orders' });
    }
  });

  app.post('/api/orders/retail', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { customerName, customerPhone, shippingAddress, paymentMethod, note, items } =
        req.body || {};
      if (!customerName || !customerPhone || !shippingAddress || !Array.isArray(items) || !items.length) {
        return res.status(400).json({ error: 'All shipping fields and items are required.' });
      }
      const validItems = items
        .map((i: any) => ({
          variantId:
            i?.variantId !== undefined && i?.variantId !== null && i?.variantId !== ''
              ? Math.trunc(Number(i.variantId))
              : undefined,
          productId:
            i?.productId !== undefined && i?.productId !== null && i?.productId !== ''
              ? Math.trunc(Number(i.productId))
              : undefined,
          size: i?.size !== undefined ? String(i.size).trim() : undefined,
          quantity: Math.trunc(Number(i?.quantity)),
        }))
        .filter(
          (i) =>
            ((i.variantId && i.variantId > 0) || (i.productId && i.productId > 0)) &&
            Number.isFinite(i.quantity) &&
            i.quantity > 0
        );
      if (validItems.length !== items.length) {
        return res.status(400).json({ error: 'All order items must have a valid product and positive quantity.' });
      }

      const result = await createOrderTransaction({
        buyerUserId: req.dbUser!.id,
        orderType: 'RETAIL',
        customerName,
        customerPhone,
        shippingAddress,
        paymentMethod: paymentMethod || 'COD',
        note,
        items: validItems,
      });
      res.status(201).json(result);
    } catch (error: any) {
      res.status(400).json({ error: error.message || 'Failed to place retail order' });
    }
  });

  app.post('/api/orders/wholesale', requireAuth, async (req: AuthRequest, res) => {
    try {
      const currentSettings = await getShopSettings();
      if (currentSettings.pageVisibility?.wholesalePortal === false) {
        return res.status(403).json({
          error:
            'ওয়েবসাইট হোলসেল অর্ডার বর্তমানে বন্ধ রাখা হয়েছে। (Website wholesale ordering is currently disabled.)',
        });
      }

      const dbUser = req.dbUser!;
      const isApprovedWholesaler =
        dbUser.role === 'ADMIN' ||
        (dbUser.role === 'WHOLESALER' && dbUser.wholesalerStatus === 'APPROVED');

      if (!isApprovedWholesaler) {
        return res.status(403).json({
          error: 'Your wholesaler account must be approved before placing bulk orders.',
        });
      }

      const { customerName, customerPhone, shippingAddress, paymentMethod, note, items } =
        req.body || {};
      if (!Array.isArray(items) || !items.length) {
        return res.status(400).json({ error: 'Select at least one item for wholesale order.' });
      }
      const validItems = items
        .map((i: any) => ({
          productId:
            i?.productId !== undefined && i?.productId !== null && i?.productId !== ''
              ? Math.trunc(Number(i.productId))
              : undefined,
          variantId:
            i?.variantId !== undefined && i?.variantId !== null && i?.variantId !== ''
              ? Math.trunc(Number(i.variantId))
              : undefined,
          quantity: Math.trunc(Number(i?.quantity)),
        }))
        .filter(
          (i) =>
            ((i.productId && i.productId > 0) || (i.variantId && i.variantId > 0)) &&
            Number.isFinite(i.quantity) &&
            i.quantity > 0
        );
      if (validItems.length !== items.length) {
        return res.status(400).json({ error: 'All items must have a valid product and positive quantity.' });
      }

      const result = await createOrderTransaction({
        buyerUserId: dbUser.id,
        orderType: 'WHOLESALE',
        customerName: customerName || dbUser.companyName || dbUser.name,
        customerPhone: customerPhone || dbUser.phone || 'N/A',
        shippingAddress: shippingAddress || dbUser.address || 'Wholesaler Warehouse',
        paymentMethod: paymentMethod || 'BANK_TRANSFER',
        note,
        items: validItems,
      });
      res.status(201).json(result);
    } catch (error: any) {
      res.status(400).json({ error: error.message || 'Failed to place wholesale order' });
    }
  });

  // Auto-Generated Memo Fetch (Owner or Admin)
  app.get('/api/memos/:orderId', requireAuth, async (req: AuthRequest, res) => {
    try {
      const orderId = Number(req.params.orderId);
      if (Number.isNaN(orderId)) {
        return res.status(400).json({ error: 'Invalid order ID' });
      }
      const { order, memo } = await getMemoByOrderId(orderId);
      if (!order) {
        return res.status(404).json({ error: 'Order not found' });
      }
      if (order.userId !== req.dbUser!.id && !isDashboardRole(req.dbUser!.role)) {
        return res.status(403).json({ error: 'Forbidden' });
      }
      if (!memo) {
        return res.status(404).json({
          error: 'Memo is generated automatically once the order is marked Completed.',
        });
      }
      res.json(memo);
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to fetch memo' });
    }
  });

  // Admin Overview, Expenses & Ledger APIs
  app.get('/api/admin/overview', requireAuth, requireManagerOrAdmin, async (_req, res) => {
    try {
      const stats = await getAdminOverviewStats();
      res.json(stats);
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to load overview' });
    }
  });

  app.get('/api/admin/expenses', requireAuth, requireManagerOrAdmin, async (_req, res) => {
    try {
      const list = await listShopExpensesAdmin();
      res.json(list);
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to fetch expenses' });
    }
  });

  app.post('/api/admin/expenses', requireAuth, requireManagerOrAdmin, async (req: AuthRequest, res) => {
    try {
      const { category, amount, note } = req.body || {};
      if (!category || !amount || Number(amount) <= 0) {
        return res.status(400).json({ error: 'Valid category and positive amount required.' });
      }
      const created = await createShopExpenseAdmin({
        category,
        amount: Number(amount),
        note: note || '',
        adminUid: req.dbUser!.uid,
      });
      res.status(201).json(created);
    } catch (error: any) {
      res.status(400).json({ error: error.message || 'Failed to add expense' });
    }
  });

  app.get('/api/admin/ledger', requireAuth, requireManagerOrAdmin, async (_req, res) => {
    try {
      const data = await listLedgerEntriesAdmin();
      res.json(data);
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to load ledger' });
    }
  });

  app.post('/api/admin/ledger', requireAuth, requireManagerOrAdmin, async (req: AuthRequest, res) => {
    try {
      const { type, amount, description, invoiceNo } = req.body || {};
      if ((type !== 'CREDIT' && type !== 'DEBIT') || !amount || Number(amount) <= 0 || !description) {
        return res.status(400).json({ error: 'Type, positive amount, and description are required.' });
      }
      const created = await createManualLedgerEntryAdmin({
        type,
        amount: Number(amount),
        description,
        invoiceNo,
        adminUid: req.dbUser!.uid,
      });
      res.status(201).json(created);
    } catch (error: any) {
      res.status(400).json({ error: error.message || 'Failed to add ledger entry' });
    }
  });

  // Admin Inventory & Catalog APIs
  app.get('/api/admin/inventory', requireAuth, requireDashboardAccess, async (req: AuthRequest, res) => {
    try {
      const data = await listInventoryAdmin();
      if (req.dbUser!.role === 'SALESMAN') {
        return res.json({
          rows: data.rows.map((r: any) => ({ ...r, costPrice: 0 })),
          movements: [],
        });
      }
      res.json(data);
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to fetch inventory' });
    }
  });

  app.post('/api/admin/inventory/adjust', requireAuth, requireManagerOrAdmin, async (req: AuthRequest, res) => {
    try {
      const { variantId, delta, type, note } = req.body || {};
      if (!variantId || typeof delta !== 'number' || delta === 0) {
        return res.status(400).json({ error: 'Valid variantId and non-zero delta required.' });
      }
      const updated = await adjustVariantStock({
        variantId: Number(variantId),
        delta: Math.trunc(delta),
        type: type === 'IN' ? 'IN' : 'ADJUSTMENT',
        note: note || '',
        adminUid: req.dbUser!.uid,
      });
      res.json(updated);
    } catch (error: any) {
      res.status(400).json({ error: error.message || 'Failed to adjust stock' });
    }
  });

  app.delete(
    '/api/admin/inventory/:variantId',
    requireAuth,
    requireAdmin,
    async (req: AuthRequest, res) => {
      try {
        const variantId = Number(req.params.variantId);
        if (!Number.isInteger(variantId) || variantId <= 0) {
          return res.status(400).json({ error: 'Valid variantId is required.' });
        }
        const result = await deleteInventoryVariantAdmin({
          variantId,
          adminUid: req.dbUser!.uid,
        });
        res.json(result);
      } catch (error: any) {
        res
          .status(400)
          .json({ error: error.message || 'Failed to delete product from inventory' });
      }
    }
  );

  app.put('/api/admin/shop-allocations', requireAuth, requireManagerOrAdmin, async (req: AuthRequest, res) => {
    try {
      const { updates, productId, shopSizes } = req.body || {};
      if (productId !== undefined && Array.isArray(shopSizes)) {
        const result = await updateShopAllocationsAdmin({
          productId: Number(productId),
          shopSizes: shopSizes.map((s: any) => ({
            size: String(s?.size || ''),
            qty: Math.trunc(Number(s?.qty ?? 0)),
          })),
          adminUid: req.dbUser!.uid,
        });
        return res.json(result);
      }
      if (!Array.isArray(updates) || updates.length === 0) {
        return res.status(400).json({ error: 'At least one size allocation update is required.' });
      }
      const result = await updateShopAllocationsAdmin({
        updates: updates.map((u: any) => ({
          variantId: Number(u.variantId),
          shopQty: Math.trunc(Number(u.shopQty ?? 0)),
        })),
        adminUid: req.dbUser!.uid,
      });
      res.json(result);
    } catch (error: any) {
      res.status(400).json({ error: error.message || 'Failed to update shop stock allocations' });
    }
  });

  app.post('/api/admin/shop-stock/split-sizes', requireAuth, requireManagerOrAdmin, async (req: AuthRequest, res) => {
    try {
      const {
        productId,
        imageUrl,
        description,
        retailPrice,
        wholesalePrice,
        sourceVariantId,
        sizes,
      } = req.body || {};

      const parsedProductId = Number(productId);
      if (!Number.isInteger(parsedProductId) || parsedProductId <= 0) {
        return res.status(400).json({ error: 'Valid productId is required.' });
      }
      if (!Array.isArray(sizes)) {
        return res.status(400).json({ error: 'Sizes list must be an array.' });
      }

      const result = await splitShopStockSizesAdmin({
        productId: parsedProductId,
        imageUrl: imageUrl !== undefined ? String(imageUrl) : undefined,
        description: description !== undefined ? String(description) : undefined,
        retailPrice:
          retailPrice !== undefined && retailPrice !== '' ? Number(retailPrice) : undefined,
        wholesalePrice:
          wholesalePrice !== undefined && wholesalePrice !== ''
            ? Number(wholesalePrice)
            : undefined,
        sourceVariantId:
          sourceVariantId !== undefined && sourceVariantId !== null && sourceVariantId !== ''
            ? Number(sourceVariantId)
            : null,
        sizes: sizes.map((s: any) => ({
          size: String(s?.size || ''),
          quantity: Number(s?.quantity || 0),
          shopQty:
            s?.shopQty !== undefined && s?.shopQty !== ''
              ? Number(s.shopQty)
              : undefined,
        })),
        adminUid: req.dbUser!.uid,
      });
      res.json(result);
    } catch (error: any) {
      res.status(400).json({ error: error.message || 'Failed to assign shop sizes' });
    }
  });

  app.post('/api/admin/products', requireAuth, requireManagerOrAdmin, async (req: AuthRequest, res) => {
    try {
      const {
        title,
        description,
        gender,
        category,
        imageUrl,
        color,
        costPrice,
        retailPrice,
        wholesalePrice,
        minWholesaleQty,
        supplierName,
        supplierId,
        supplierPaidAmount,
        sizes,
      } = req.body || {};

      if (!title || !gender || !category || !retailPrice || !wholesalePrice || !Array.isArray(sizes) || !sizes.length) {
        return res.status(400).json({ error: 'All product fields and at least one size are required.' });
      }

      const product = await createProductWithVariants({
        title,
        description: description || 'Crafted footwear from LM SHOES.',
        gender,
        category,
        imageUrl: imageUrl || '/src/assets/images/shoe_oxford_black_1795959576222.jpg',
        color: color || 'Black',
        costPrice: costPrice !== undefined && costPrice !== '' ? Number(costPrice) : 0,
        retailPrice: Number(retailPrice),
        wholesalePrice: Number(wholesalePrice),
        minWholesaleQty: Number(minWholesaleQty) || 6,
        supplierName: supplierName ? String(supplierName) : '',
        supplierId: supplierId ? Number(supplierId) : null,
        supplierPaidAmount:
          supplierPaidAmount !== undefined && supplierPaidAmount !== ''
            ? Number(supplierPaidAmount)
            : 0,
        sizes,
        adminUid: req.dbUser!.uid,
      });
      res.status(201).json(product);
    } catch (error: any) {
      res.status(400).json({ error: error.message || 'Failed to create product' });
    }
  });

  // Admin Orders, Single Sale POS, Due Collection & Wholesalers
  app.get('/api/admin/orders', requireAuth, requireDashboardAccess, async (req: AuthRequest, res) => {
    try {
      const data = await listAllOrdersAdmin();
      if (req.dbUser!.role === 'SALESMAN') {
        const sanitized = data.map((o: any) => ({
          ...o,
          items: Array.isArray(o.items)
            ? o.items.map((it: any) => ({ ...it, unitCost: 0 }))
            : [],
          returns: Array.isArray(o.returns)
            ? o.returns.map((r: any) => ({ ...r, unitCost: 0 }))
            : [],
        }));
        return res.json(sanitized);
      }
      res.json(data);
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to fetch orders' });
    }
  });

  app.post('/api/admin/orders/single-sale', requireAuth, requireDashboardAccess, async (req: AuthRequest, res) => {
    try {
      const {
        customerName,
        customerPhone,
        discountAmount,
        lessAmount,
        paidAmount,
        paymentMethod,
        items,
      } = req.body || {};
      if (!Array.isArray(items) || !items.length) {
        return res.status(400).json({ error: 'Cart must contain at least one item.' });
      }
      const validItems = items
        .map((i: any) => ({
          productId:
            i?.productId !== undefined && i?.productId !== null && i?.productId !== ''
              ? Math.trunc(Number(i.productId))
              : undefined,
          variantId:
            i?.variantId !== undefined && i?.variantId !== null && i?.variantId !== ''
              ? Math.trunc(Number(i.variantId))
              : undefined,
          size: i?.size !== undefined ? String(i.size).trim() : '',
          quantity: Math.trunc(Number(i?.quantity)),
        }))
        .filter(
          (i) =>
            ((i.productId && i.productId > 0) || (i.variantId && i.variantId > 0)) &&
            Number.isFinite(i.quantity) &&
            i.quantity > 0
        );
      if (validItems.length !== items.length) {
        return res.status(400).json({ error: 'All cart items must have a valid product and positive quantity.' });
      }

      const parsedPaid =
        paidAmount !== undefined && paidAmount !== null && String(paidAmount).trim() !== ''
          ? Math.max(0, Math.round(Number(paidAmount) || 0))
          : paidAmount !== undefined
          ? 0
          : undefined;

      const result = await createOrderTransaction({
        buyerUserId: req.dbUser!.id,
        orderType: 'RETAIL',
        createdByAdminUid: req.dbUser!.uid,
        customerName: (customerName || '').trim() || 'Walk-in Customer',
        customerPhone: (customerPhone || '').trim() || 'N/A',
        shippingAddress: 'Showroom Counter Sale',
        paymentMethod: paymentMethod || 'COD',
        discountAmount: Number(discountAmount) || 0,
        lessAmount: Math.max(0, Number(lessAmount) || 0),
        paidAmount: parsedPaid,
        shippingFeeOverride: 0,
        initialStatus: 'COMPLETED',
        note: 'POS Single Sale',
        items: validItems,
      });
      res.status(201).json(result);
    } catch (error: any) {
      res.status(400).json({ error: error.message || 'Failed to complete single sale' });
    }
  });

  app.post('/api/admin/orders/wholesale', requireAuth, requireManagerOrAdmin, async (req: AuthRequest, res) => {
    try {
      const {
        wholesalerUserId,
        paymentMethod,
        discountAmount,
        lessAmount,
        paidAmount,
        initialStatus,
        note,
        items,
      } = req.body || {};

      if (!wholesalerUserId || !Array.isArray(items) || !items.length) {
        return res.status(400).json({ error: 'Wholesaler and order items are required.' });
      }

      const [wholesaler] = await db
        .select()
        .from(users)
        .where(eq(users.id, Number(wholesalerUserId)));

      if (!wholesaler) {
        return res.status(404).json({ error: 'Wholesaler account not found.' });
      }

      const result = await createOrderTransaction({
        buyerUserId: wholesaler.id,
        orderType: 'WHOLESALE',
        createdByAdminUid: req.dbUser!.uid,
        customerName: wholesaler.companyName || wholesaler.name,
        customerPhone: wholesaler.phone || 'N/A',
        shippingAddress: wholesaler.address || 'Dhaka Wholesale Hub',
        paymentMethod: paymentMethod || 'BANK_TRANSFER',
        discountAmount: Number(discountAmount) || 0,
        lessAmount: Math.max(0, Number(lessAmount) || 0),
        paidAmount: paidAmount !== undefined ? Number(paidAmount) : undefined,
        initialStatus:
          initialStatus === 'COMPLETED' || initialStatus === 'CONFIRMED'
            ? initialStatus
            : 'PENDING',
        note: note || 'Order prepared by LM SHOES Admin',
        items,
      });

      res.status(201).json(result);
    } catch (error: any) {
      res.status(400).json({ error: error.message || 'Failed to create wholesale order' });
    }
  });

  app.post('/api/admin/orders/wholesale-sale', requireAuth, requireDashboardAccess, async (req: AuthRequest, res) => {
    try {
      const {
        wholesalerUserId,
        customerName,
        customerPhone,
        shippingAddress,
        discountAmount,
        lessAmount,
        paidAmount,
        paymentMethod,
        note,
        items,
      } = req.body || {};

      if (!Array.isArray(items) || !items.length) {
        return res.status(400).json({ error: 'Cart must contain at least one item.' });
      }

      const validItems = items
        .map((i: any) => ({
          productId:
            i?.productId !== undefined && i?.productId !== null && i?.productId !== ''
              ? Math.trunc(Number(i.productId))
              : undefined,
          variantId:
            i?.variantId !== undefined && i?.variantId !== null && i?.variantId !== ''
              ? Math.trunc(Number(i.variantId))
              : undefined,
          quantity: Math.trunc(Number(i?.quantity)),
        }))
        .filter(
          (i) =>
            ((i.productId && i.productId > 0) || (i.variantId && i.variantId > 0)) &&
            Number.isFinite(i.quantity) &&
            i.quantity > 0
        );

      if (validItems.length !== items.length) {
        return res.status(400).json({ error: 'All cart items must have a valid product and positive quantity.' });
      }

      let buyerUserId = req.dbUser!.id;
      let resolvedName = String(customerName || '').trim() || 'Walk-in Wholesale Buyer';
      let resolvedPhone = String(customerPhone || '').trim() || 'N/A';
      let resolvedAddress = String(shippingAddress || '').trim() || 'Showroom Wholesale Counter';

      if (wholesalerUserId !== undefined && wholesalerUserId !== null && wholesalerUserId !== '') {
        const parsedId = Math.trunc(Number(wholesalerUserId));
        if (!Number.isFinite(parsedId) || parsedId <= 0) {
          return res.status(400).json({ error: 'Invalid wholesaler account ID.' });
        }
        const [wholesaler] = await db
          .select()
          .from(users)
          .where(eq(users.id, parsedId));
        if (!wholesaler) {
          return res.status(404).json({ error: 'Wholesaler account not found.' });
        }
        buyerUserId = wholesaler.id;
        if (!String(customerName || '').trim()) {
          resolvedName = wholesaler.companyName || wholesaler.name;
        }
        if (!String(customerPhone || '').trim()) {
          resolvedPhone = wholesaler.phone || 'N/A';
        }
        if (!String(shippingAddress || '').trim()) {
          resolvedAddress = wholesaler.address || 'Showroom Wholesale Counter';
        }
      }

      const parsedPaid =
        paidAmount !== undefined && paidAmount !== null && String(paidAmount).trim() !== ''
          ? Math.max(0, Math.round(Number(paidAmount) || 0))
          : paidAmount !== undefined
          ? 0
          : undefined;

      const result = await createOrderTransaction({
        buyerUserId,
        orderType: 'WHOLESALE',
        createdByAdminUid: req.dbUser!.uid,
        customerName: resolvedName,
        customerPhone: resolvedPhone,
        shippingAddress: resolvedAddress,
        paymentMethod: paymentMethod || 'COD',
        discountAmount: Math.max(0, Number(discountAmount) || 0),
        lessAmount: Math.max(0, Number(lessAmount) || 0),
        paidAmount: parsedPaid,
        shippingFeeOverride: 0,
        initialStatus: 'COMPLETED',
        note: String(note || '').trim() || 'POS Wholesale Sale',
        items: validItems,
      });

      res.status(201).json(result);
    } catch (error: any) {
      res.status(400).json({ error: error.message || 'Failed to complete wholesale sale' });
    }
  });

  app.post('/api/admin/orders/:id/collect-due', requireAuth, requireManagerOrAdmin, async (req: AuthRequest, res) => {
    try {
      const orderId = Number(req.params.id);
      const { amount, method } = req.body || {};
      if (!amount || Number(amount) <= 0) {
        return res.status(400).json({ error: 'Valid payment amount required.' });
      }
      const updated = await collectOrderDueTransaction(
        orderId,
        Number(amount),
        method || 'Cash',
        req.dbUser!.uid
      );
      res.json(updated);
    } catch (error: any) {
      res.status(400).json({ error: error.message || 'Failed to record due collection' });
    }
  });

  app.post('/api/admin/wholesalers/collect-due', requireAuth, requireManagerOrAdmin, async (req: AuthRequest, res) => {
    try {
      const { userId, customerName, customerPhone, amount, method, note } = req.body || {};
      const parsedAmount = Math.round(Number(amount || 0));
      if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
        return res.status(400).json({ error: 'Valid payment amount required.' });
      }
      const result = await collectWholesalerBulkDueTransaction({
        userId: userId ? Number(userId) : null,
        customerName: typeof customerName === 'string' ? customerName : undefined,
        customerPhone: typeof customerPhone === 'string' ? customerPhone : undefined,
        amount: parsedAmount,
        method: typeof method === 'string' && method.trim() ? method.trim() : 'Cash',
        note: typeof note === 'string' ? note : undefined,
        adminUid: req.dbUser!.uid,
      });
      res.json(result);
    } catch (error: any) {
      res.status(400).json({ error: error.message || 'Failed to record bulk due collection' });
    }
  });

  app.put('/api/admin/orders/:id', requireAuth, requireManagerOrAdmin, async (req: AuthRequest, res) => {
    try {
      const orderId = Number(req.params.id);
      if (!Number.isInteger(orderId) || orderId <= 0) {
        return res.status(400).json({ error: 'Invalid order ID' });
      }

      const {
        customerName,
        customerPhone,
        shippingAddress,
        paymentMethod,
        discountAmount,
        lessAmount,
        shippingFee,
        paidAmount,
        note,
        items,
        confirmAfterSave,
      } = req.body || {};

      if (!Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ error: 'Order must contain at least one item.' });
      }

      const validItems = items
        .map((i: any) => ({
          productId:
            i?.productId !== undefined && i?.productId !== null && i?.productId !== ''
              ? Math.trunc(Number(i.productId))
              : undefined,
          variantId:
            i?.variantId !== undefined && i?.variantId !== null && i?.variantId !== ''
              ? Math.trunc(Number(i.variantId))
              : undefined,
          quantity: Math.trunc(Number(i?.quantity)),
          unitPrice:
            i?.unitPrice !== undefined && i?.unitPrice !== null && i?.unitPrice !== ''
              ? Math.round(Number(i.unitPrice))
              : undefined,
          size: typeof i?.size === 'string' ? i.size : undefined,
        }))
        .filter(
          (i) =>
            ((i.productId && i.productId > 0) || (i.variantId && i.variantId > 0)) &&
            Number.isFinite(i.quantity) &&
            i.quantity > 0 &&
            (i.unitPrice === undefined || (Number.isFinite(i.unitPrice) && i.unitPrice >= 0))
        );

      if (validItems.length !== items.length) {
        return res.status(400).json({
          error: 'All items must have a valid product, positive quantity, and non-negative price.',
        });
      }

      const result = await updateAdminOrderTransaction({
        orderId,
        customerName: typeof customerName === 'string' ? customerName : undefined,
        customerPhone: typeof customerPhone === 'string' ? customerPhone : undefined,
        shippingAddress: typeof shippingAddress === 'string' ? shippingAddress : undefined,
        paymentMethod: typeof paymentMethod === 'string' ? paymentMethod : undefined,
        discountAmount:
          discountAmount !== undefined && discountAmount !== ''
            ? Math.max(0, Number(discountAmount) || 0)
            : undefined,
        lessAmount:
          lessAmount !== undefined && lessAmount !== ''
            ? Math.max(0, Number(lessAmount) || 0)
            : undefined,
        shippingFee:
          shippingFee !== undefined && shippingFee !== ''
            ? Math.max(0, Number(shippingFee) || 0)
            : undefined,
        paidAmount:
          paidAmount !== undefined && paidAmount !== ''
            ? Math.max(0, Number(paidAmount) || 0)
            : undefined,
        note: typeof note === 'string' ? note : undefined,
        items: validItems,
        confirmAfterSave: Boolean(confirmAfterSave),
        adminUid: req.dbUser!.uid,
      });
      res.json(result);
    } catch (error: any) {
      res.status(400).json({ error: error.message || 'Failed to update order' });
    }
  });

  app.patch('/api/admin/orders/:id/status', requireAuth, requireManagerOrAdmin, async (req: AuthRequest, res) => {
    try {
      const orderId = Number(req.params.id);
      if (!Number.isInteger(orderId) || orderId <= 0) {
        return res.status(400).json({ error: 'Invalid order ID' });
      }
      const { status, courierCharge } = req.body || {};
      const allowed = ['PENDING', 'CONFIRMED', 'SHIPPED', 'COMPLETED', 'CANCELLED'];
      if (!allowed.includes(status)) {
        return res.status(400).json({ error: 'Invalid order status' });
      }
      const parsedCourierCharge =
        courierCharge !== undefined && courierCharge !== ''
          ? Number(courierCharge)
          : undefined;
      if (parsedCourierCharge !== undefined && (Number.isNaN(parsedCourierCharge) || parsedCourierCharge < 0)) {
        return res.status(400).json({ error: 'Courier charge must be a non-negative number.' });
      }
      const result = await updateOrderStatusTransaction(
        orderId,
        status,
        req.dbUser!.uid,
        parsedCourierCharge
      );
      res.json(result);
    } catch (error: any) {
      res.status(400).json({ error: error.message || 'Failed to update status' });
    }
  });

  app.post('/api/admin/orders/:id/return', requireAuth, requireManagerOrAdmin, async (req: AuthRequest, res) => {
    try {
      const orderId = Number(req.params.id);
      if (!Number.isInteger(orderId) || orderId <= 0) {
        return res.status(400).json({ error: 'Invalid order ID' });
      }
      const { items, returnCourierFee, refundAmount, note } = req.body || {};
      if (!Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ error: 'Select at least one item to return.' });
      }
      const parsedCourierFee =
        returnCourierFee !== undefined && returnCourierFee !== ''
          ? Number(returnCourierFee)
          : 0;
      const parsedRefund =
        refundAmount !== undefined && refundAmount !== '' ? Number(refundAmount) : 0;

      if (Number.isNaN(parsedCourierFee) || parsedCourierFee < 0) {
        return res.status(400).json({ error: 'Return courier fee cannot be negative.' });
      }
      if (Number.isNaN(parsedRefund) || parsedRefund < 0) {
        return res.status(400).json({ error: 'Refund amount cannot be negative.' });
      }

      const normalizedItems = items
        .map((it: any) => ({
          orderItemId: Number(it?.orderItemId),
          quantity: Math.trunc(Number(it?.quantity || 0)),
          condition: (it?.condition === 'DAMAGED' ? 'DAMAGED' : 'RESELLABLE') as
            | 'RESELLABLE'
            | 'DAMAGED',
        }))
        .filter((it) => Number.isInteger(it.orderItemId) && it.orderItemId > 0 && it.quantity > 0);

      if (normalizedItems.length === 0) {
        return res.status(400).json({ error: 'Return quantity must be greater than zero.' });
      }

      const result = await processOrderReturnTransaction({
        orderId,
        items: normalizedItems,
        returnCourierFee: parsedCourierFee,
        refundAmount: parsedRefund,
        note: note ? String(note) : '',
        adminUid: req.dbUser!.uid,
      });
      res.status(201).json(result);
    } catch (error: any) {
      res.status(400).json({ error: error.message || 'Failed to process order return' });
    }
  });

  app.get('/api/admin/users', requireAuth, requireDashboardAccess, async (_req, res) => {
    try {
      const list = await listWholesalersAndUsersAdmin();
      res.json(list);
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to fetch users' });
    }
  });

  app.post('/api/admin/users/grant-admin', requireAuth, requireAdmin, async (req, res) => {
    try {
      const { email, name, role } = req.body || {};
      const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
      if (!EMAIL_PATTERN.test(cleanEmail)) {
        return res.status(400).json({ error: 'সঠিক ইমেইল ঠিকানা দিন (Valid email required).' });
      }
      const targetRole: AssignableDashboardRole =
        role === 'STORE_MANAGER' || role === 'SALESMAN' ? role : 'ADMIN';
      const cleanName = typeof name === 'string' ? name.trim().slice(0, 120) : '';
      const result = await grantDashboardRoleByEmail(cleanEmail, targetRole, cleanName);
      res.json(result);
    } catch (error: any) {
      res.status(400).json({ error: error.message || 'Failed to grant dashboard access' });
    }
  });

  app.patch('/api/admin/users/:id/role', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const userId = Number(req.params.id);
      if (!Number.isInteger(userId) || userId <= 0) {
        return res.status(400).json({ error: 'Invalid user ID.' });
      }
      const { role } = req.body || {};
      if (
        role !== 'ADMIN' &&
        role !== 'STORE_MANAGER' &&
        role !== 'SALESMAN' &&
        role !== 'CUSTOMER'
      ) {
        return res
          .status(400)
          .json({ error: 'Role must be ADMIN, STORE_MANAGER, SALESMAN, or CUSTOMER.' });
      }
      const result = await updateUserAdminRoleAdmin(userId, role, req.dbUser!.id);
      res.json(result);
    } catch (error: any) {
      res.status(400).json({ error: error.message || 'Failed to update user role' });
    }
  });

  app.patch('/api/admin/wholesalers/:id/status', requireAuth, requireManagerOrAdmin, async (req, res) => {
    try {
      const userId = Number(req.params.id);
      const { status, discountPercent } = req.body || {};
      if (status !== 'APPROVED' && status !== 'REJECTED') {
        return res.status(400).json({ error: 'Status must be APPROVED or REJECTED.' });
      }
      const updated = await updateWholesalerStatusAdmin(
        userId,
        status,
        Number(discountPercent) || 0
      );
      res.json(updated);
    } catch (error: any) {
      res.status(400).json({ error: error.message || 'Failed to update wholesaler' });
    }
  });

  app.post('/api/admin/wholesalers', requireAuth, requireManagerOrAdmin, async (req, res) => {
    try {
      const { name, email, phone, companyName, tradeLicense, address, discountPercent } =
        req.body || {};
      if (!name || !companyName || !phone || !address) {
        return res.status(400).json({ error: 'Name, company name, phone, and address are required.' });
      }
      const created = await createWholesalerPartnerAdmin({
        name,
        email: email || `${companyName.toLowerCase().replace(/[^a-z0-9]/g, '')}@partner.lmshoes.com`,
        phone,
        companyName,
        tradeLicense: tradeLicense || '',
        address,
        discountPercent: Number(discountPercent) || 0,
      });
      res.status(201).json(created);
    } catch (error: any) {
      res.status(400).json({ error: error.message || 'Failed to register wholesale partner' });
    }
  });

  // Admin Staff Management APIs
  app.get('/api/admin/staff', requireAuth, requireAdmin, async (_req, res) => {
    try {
      const list = await listStaffMembersAdmin();
      res.json(list);
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to load staff members' });
    }
  });

  app.post('/api/admin/staff', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const { name, phone, email, designation, salary, nidNumber, address } =
        req.body || {};
      if (!name || !String(name).trim() || !phone || !String(phone).trim()) {
        return res.status(400).json({ error: 'Staff name and phone number are required.' });
      }
      const parsedSalary = salary !== undefined && salary !== '' ? Number(salary) : 0;
      if (Number.isNaN(parsedSalary) || parsedSalary < 0) {
        return res.status(400).json({ error: 'Salary must be a non-negative number.' });
      }
      const created = await createStaffMemberAdmin({
        name: String(name),
        phone: String(phone),
        email: email ? String(email) : '',
        designation: designation ? String(designation) : 'সেলসম্যান',
        salary: parsedSalary,
        nidNumber: nidNumber ? String(nidNumber) : '',
        address: address ? String(address) : '',
        adminUid: req.dbUser!.uid,
      });
      res.status(201).json(created);
    } catch (error: any) {
      res.status(400).json({ error: error.message || 'Failed to add staff member' });
    }
  });

  app.patch('/api/admin/staff/:id', requireAuth, requireAdmin, async (req, res) => {
    try {
      const staffId = Number(req.params.id);
      if (Number.isNaN(staffId)) {
        return res.status(400).json({ error: 'Invalid staff ID' });
      }
      const { status } = req.body || {};
      if (status !== 'ACTIVE' && status !== 'INACTIVE') {
        return res.status(400).json({ error: 'Status must be ACTIVE or INACTIVE.' });
      }
      const updated = await updateStaffMemberStatusAdmin(staffId, status);
      res.json(updated);
    } catch (error: any) {
      res.status(400).json({ error: error.message || 'Failed to update staff status' });
    }
  });

  app.delete('/api/admin/staff/:id', requireAuth, requireAdmin, async (req, res) => {
    try {
      const staffId = Number(req.params.id);
      if (Number.isNaN(staffId)) {
        return res.status(400).json({ error: 'Invalid staff ID' });
      }
      const deleted = await deleteStaffMemberAdmin(staffId);
      res.json(deleted);
    } catch (error: any) {
      res.status(400).json({ error: error.message || 'Failed to delete staff member' });
    }
  });

  // Admin Suppliers APIs
  app.get('/api/admin/suppliers', requireAuth, requireManagerOrAdmin, async (_req, res) => {
    try {
      const list = await listSuppliersAdmin();
      res.json(list);
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to load suppliers' });
    }
  });

  app.post('/api/admin/suppliers', requireAuth, requireManagerOrAdmin, async (req: AuthRequest, res) => {
    try {
      const { name, phone, companyName, address, note } = req.body || {};
      if (!name || !String(name).trim()) {
        return res.status(400).json({ error: 'Supplier name is required.' });
      }
      const created = await createSupplierAdmin({
        name: String(name),
        phone: phone ? String(phone) : '',
        companyName: companyName ? String(companyName) : '',
        address: address ? String(address) : '',
        note: note ? String(note) : '',
        adminUid: req.dbUser!.uid,
      });
      res.status(201).json(created);
    } catch (error: any) {
      res.status(400).json({ error: error.message || 'Failed to add supplier' });
    }
  });

  app.delete('/api/admin/suppliers/:id', requireAuth, requireAdmin, async (req, res) => {
    try {
      const supplierId = Number(req.params.id);
      if (Number.isNaN(supplierId)) {
        return res.status(400).json({ error: 'Invalid supplier ID' });
      }
      const deleted = await deleteSupplierAdmin(supplierId);
      res.json(deleted);
    } catch (error: any) {
      res.status(400).json({ error: error.message || 'Failed to delete supplier' });
    }
  });

  app.get('/api/admin/suppliers/summary', requireAuth, requireManagerOrAdmin, async (_req, res) => {
    try {
      const summary = await listSupplierSummariesAdmin();
      res.json(summary);
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to load supplier summary' });
    }
  });

  app.post('/api/admin/suppliers/:id/pay', requireAuth, requireManagerOrAdmin, async (req: AuthRequest, res) => {
    try {
      const supplierId = Number(req.params.id);
      if (!Number.isInteger(supplierId) || supplierId <= 0) {
        return res.status(400).json({ error: 'Invalid supplier ID' });
      }
      const { amount, paymentMethod, note } = req.body || {};
      const parsedAmount = Number(amount);
      if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
        return res.status(400).json({ error: 'Payment amount must be greater than zero.' });
      }
      const payment = await recordSupplierPaymentAdmin({
        supplierId,
        amount: parsedAmount,
        paymentMethod: paymentMethod ? String(paymentMethod) : 'CASH',
        note: note ? String(note) : '',
        adminUid: req.dbUser!.uid,
      });
      res.status(201).json(payment);
    } catch (error: any) {
      res.status(400).json({ error: error.message || 'Failed to record supplier payment' });
    }
  });

  app.post('/api/admin/suppliers/:id/purchases/return', requireAuth, requireManagerOrAdmin, async (req: AuthRequest, res) => {
    try {
      const supplierId = Number(req.params.id);
      if (!Number.isInteger(supplierId) || supplierId <= 0) {
        return res.status(400).json({ error: 'Invalid supplier ID' });
      }
      const { items, note } = req.body || {};
      if (!Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ error: 'Return items array is required.' });
      }
      const result = await returnSupplierPurchaseItemsAdmin({
        supplierId,
        items: items.map((it: any) => ({
          purchaseId: Number(it?.purchaseId || 0),
          quantity: Number(it?.quantity || 0),
        })),
        note: note ? String(note) : '',
        adminUid: req.dbUser!.uid,
      });
      res.status(201).json(result);
    } catch (error: any) {
      res.status(400).json({ error: error.message || 'Failed to return purchased items to supplier' });
    }
  });

  app.post('/api/admin/supplier-purchases/bulk', requireAuth, requireManagerOrAdmin, async (req: AuthRequest, res) => {
    try {
      const { supplierId, supplierName, paidAmount, paymentMethod, note, items } =
        req.body || {};

      if ((!supplierId && (!supplierName || !String(supplierName).trim())) || !Array.isArray(items) || items.length === 0) {
        return res.status(400).json({
          error: 'সাপ্লায়ারের নাম এবং অন্তত একটি প্রোডাক্টের তথ্য দেওয়া আবশ্যক।',
        });
      }

      const result = await createSupplierBulkPurchaseAdmin({
        supplierId:
          supplierId !== undefined && supplierId !== null && supplierId !== ''
            ? Number(supplierId)
            : null,
        supplierName: supplierName ? String(supplierName) : '',
        paidAmount:
          paidAmount !== undefined && paidAmount !== '' ? Number(paidAmount) : 0,
        paymentMethod: paymentMethod ? String(paymentMethod) : 'CASH',
        note: note ? String(note) : '',
        adminUid: req.dbUser!.uid,
        items: items.map((item: any) => ({
          existingProductId:
            item?.existingProductId !== undefined &&
            item?.existingProductId !== null &&
            item?.existingProductId !== ''
              ? Number(item.existingProductId)
              : null,
          title: item?.title ? String(item.title) : '',
          category: item?.category ? String(item.category) : 'SNEAKERS',
          gender: item?.gender ? String(item.gender) : 'MEN',
          color: item?.color ? String(item.color) : 'Assorted',
          imageUrl: item?.imageUrl ? String(item.imageUrl) : '',
          quantity: Number(item?.quantity || 0),
          costPrice: Number(item?.costPrice || 0),
          retailPrice: Number(item?.retailPrice || 0),
          wholesalePrice: Number(item?.wholesalePrice || 0),
          minWholesaleQty: Number(item?.minWholesaleQty || 6),
        })),
      });

      res.status(201).json(result);
    } catch (error: any) {
      res.status(400).json({ error: error.message || 'Failed to record bulk supplier purchase' });
    }
  });

  app.put('/api/admin/shop-settings', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const {
        shopName,
        proprietorName,
        tagline,
        phone,
        email,
        address,
        logoUrl,
        website,
        memoFooterNote,
        pageVisibility,
      } = req.body || {};

      if (!shopName || !String(shopName).trim()) {
        return res.status(400).json({ error: 'Shop Name is required.' });
      }

      const updated = await updateShopSettingsAdmin({
        shopName: String(shopName),
        proprietorName: proprietorName ? String(proprietorName) : '',
        tagline: tagline ? String(tagline) : '',
        phone: phone ? String(phone) : '',
        email: email ? String(email) : '',
        address: address ? String(address) : '',
        logoUrl: logoUrl ? String(logoUrl) : '',
        website: website ? String(website) : '',
        memoFooterNote: memoFooterNote ? String(memoFooterNote) : '',
        ...(pageVisibility !== undefined ? { pageVisibility } : {}),
        adminUid: req.dbUser!.uid,
      });

      res.json(updated);
    } catch (error: any) {
      res.status(400).json({ error: error.message || 'Failed to update shop settings' });
    }
  });

  app.put('/api/admin/page-visibility', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const updated = await updatePageVisibilityAdmin({
        pageVisibility: req.body?.pageVisibility ?? req.body,
        adminUid: req.dbUser!.uid,
      });
      res.json(updated);
    } catch (error: any) {
      res.status(400).json({ error: error.message || 'Failed to update page visibility' });
    }
  });

  app.put('/api/admin/invoice-studio', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const updated = await updateInvoiceConfigAdmin({
        invoiceConfig: req.body?.invoiceConfig ?? req.body,
        adminUid: req.dbUser!.uid,
      });
      res.json(updated);
    } catch (error: any) {
      res.status(400).json({ error: error.message || 'Failed to save invoice studio config' });
    }
  });

  app.put(
    '/api/admin/business-card-studio',
    requireAuth,
    requireAdmin,
    async (req: AuthRequest, res) => {
      try {
        const updated = await updateBusinessCardConfigAdmin({
          businessCardConfig: req.body?.businessCardConfig ?? req.body,
          adminUid: req.dbUser!.uid,
        });
        res.json(updated);
      } catch (error: any) {
        res
          .status(400)
          .json({ error: error.message || 'Failed to save business card studio config' });
      }
    }
  );

  // Admin Sale Quotations APIs
  app.get('/api/admin/quotations', requireAuth, requireDashboardAccess, async (_req, res) => {
    try {
      const list = await listSaleQuotationsAdmin();
      res.json(list);
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to load sale quotations' });
    }
  });

  app.post('/api/admin/quotations', requireAuth, requireDashboardAccess, async (req: AuthRequest, res) => {
    try {
      const {
        saleType,
        wholesalerUserId,
        customerName,
        customerPhone,
        shippingAddress,
        discountPercent,
        lessAmount,
        note,
        items,
      } = req.body || {};

      if (!Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ error: 'কোটেশনে অন্তত একটি পণ্য যোগ করুন।' });
      }

      const validItems = items
        .map((i: any) => ({
          productId: Math.trunc(Number(i?.productId)),
          quantity: Math.trunc(Number(i?.quantity)),
        }))
        .filter(
          (i) =>
            Number.isInteger(i.productId) &&
            i.productId > 0 &&
            Number.isFinite(i.quantity) &&
            i.quantity > 0
        );

      if (validItems.length !== items.length) {
        return res
          .status(400)
          .json({ error: 'প্রতিটি পণ্যের সঠিক আইডি ও ধনাত্মক পরিমাণ দিন।' });
      }

      const created = await createSaleQuotationTransaction({
        saleType: saleType === 'RETAIL' ? 'RETAIL' : 'WHOLESALE',
        wholesalerUserId:
          wholesalerUserId !== undefined &&
          wholesalerUserId !== null &&
          wholesalerUserId !== ''
            ? Math.trunc(Number(wholesalerUserId))
            : null,
        customerName: customerName ? String(customerName) : '',
        customerPhone: customerPhone ? String(customerPhone) : '',
        shippingAddress: shippingAddress ? String(shippingAddress) : '',
        discountPercent: Math.max(0, Math.min(50, Number(discountPercent || 0))),
        lessAmount: Math.max(0, Number(lessAmount || 0)),
        note: note ? String(note) : '',
        adminUid: req.dbUser!.uid,
        items: validItems,
      });

      res.status(201).json(created);
    } catch (error: any) {
      res.status(400).json({ error: error.message || 'Failed to create quotation' });
    }
  });

  app.put('/api/admin/quotations/:id', requireAuth, requireDashboardAccess, async (req: AuthRequest, res) => {
    try {
      const quotationId = Number(req.params.id);
      if (!Number.isInteger(quotationId) || quotationId <= 0) {
        return res.status(400).json({ error: 'Invalid quotation ID.' });
      }

      const {
        saleType,
        wholesalerUserId,
        customerName,
        customerPhone,
        shippingAddress,
        discountPercent,
        lessAmount,
        note,
        items,
      } = req.body || {};

      if (!Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ error: 'কোটেশনে অন্তত একটি পণ্য থাকতে হবে।' });
      }

      const validItems = items
        .map((i: any) => ({
          productId: Math.trunc(Number(i?.productId)),
          quantity: Math.trunc(Number(i?.quantity)),
        }))
        .filter(
          (i) =>
            Number.isInteger(i.productId) &&
            i.productId > 0 &&
            Number.isFinite(i.quantity) &&
            i.quantity > 0
        );

      if (validItems.length !== items.length) {
        return res
          .status(400)
          .json({ error: 'প্রতিটি পণ্যের সঠিক আইডি ও ধনাত্মক পরিমাণ দিন।' });
      }

      const updated = await updateSaleQuotationTransaction(quotationId, {
        saleType: saleType === 'RETAIL' ? 'RETAIL' : 'WHOLESALE',
        wholesalerUserId:
          wholesalerUserId !== undefined &&
          wholesalerUserId !== null &&
          wholesalerUserId !== ''
            ? Math.trunc(Number(wholesalerUserId))
            : null,
        customerName: customerName ? String(customerName) : '',
        customerPhone: customerPhone ? String(customerPhone) : '',
        shippingAddress: shippingAddress ? String(shippingAddress) : '',
        discountPercent: Math.max(0, Math.min(50, Number(discountPercent || 0))),
        lessAmount: Math.max(0, Number(lessAmount || 0)),
        note: note ? String(note) : '',
        adminUid: req.dbUser!.uid,
        items: validItems,
      });

      res.json(updated);
    } catch (error: any) {
      res.status(400).json({ error: error.message || 'Failed to update quotation' });
    }
  });

  app.delete('/api/admin/quotations/:id', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const quotationId = Number(req.params.id);
      if (!Number.isInteger(quotationId) || quotationId <= 0) {
        return res.status(400).json({ error: 'Invalid quotation ID.' });
      }
      const deleted = await deleteSaleQuotationTransaction(quotationId, req.dbUser!.uid);
      res.json(deleted);
    } catch (error: any) {
      res.status(400).json({ error: error.message || 'Failed to delete quotation' });
    }
  });

  app.post(
    '/api/admin/quotations/:id/convert-to-sale',
    requireAuth,
    requireDashboardAccess,
    async (req: AuthRequest, res) => {
      try {
        const quotationId = Number(req.params.id);
        if (!Number.isInteger(quotationId) || quotationId <= 0) {
          return res.status(400).json({ error: 'Invalid quotation ID.' });
        }

        const { paymentMethod, paidAmount, note } = req.body || {};
        const parsedPaid =
          paidAmount !== undefined &&
          paidAmount !== null &&
          String(paidAmount).trim() !== ''
            ? Math.max(0, Math.round(Number(paidAmount) || 0))
            : undefined;

        const result = await convertQuotationToSaleTransaction({
          quotationId,
          paymentMethod: paymentMethod ? String(paymentMethod) : 'COD',
          paidAmount: parsedPaid,
          note: note ? String(note) : '',
          adminUserId: req.dbUser!.id,
          adminUid: req.dbUser!.uid,
        });

        res.status(201).json(result);
      } catch (error: any) {
        res.status(400).json({ error: error.message || 'Failed to confirm quotation sale' });
      }
    }
  );

  // Admin Event Management Calendar APIs (Admin & Store Manager; delete Admin-only)
  app.get('/api/admin/events', requireAuth, requireManagerOrAdmin, async (_req, res) => {
    try {
      const rows = await listAdminEventsAdmin();
      res.json(rows);
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to load events' });
    }
  });

  app.post('/api/admin/events', requireAuth, requireManagerOrAdmin, async (req: AuthRequest, res) => {
    try {
      const { title, note, eventDate, eventTime, category, priority } = req.body || {};
      const created = await createAdminEventAdmin({
        title: typeof title === 'string' ? title : '',
        note: typeof note === 'string' ? note : '',
        eventDate: typeof eventDate === 'string' ? eventDate : '',
        eventTime: typeof eventTime === 'string' ? eventTime : '',
        category: typeof category === 'string' ? category : 'PLAN',
        priority: typeof priority === 'string' ? priority : 'NORMAL',
        createdByUid: req.dbUser!.uid,
        createdByName: req.dbUser!.name || req.dbUser!.email,
      });
      res.status(201).json(created);
    } catch (error: any) {
      res.status(400).json({ error: error.message || 'Failed to create event' });
    }
  });

  app.patch('/api/admin/events/:id', requireAuth, requireManagerOrAdmin, async (req, res) => {
    try {
      const eventId = Number(req.params.id);
      if (!Number.isInteger(eventId) || eventId <= 0) {
        return res.status(400).json({ error: 'Invalid event ID.' });
      }
      const { title, note, eventDate, eventTime, category, priority, status } = req.body || {};
      const updated = await updateAdminEventAdmin(eventId, {
        title: typeof title === 'string' ? title : undefined,
        note: typeof note === 'string' ? note : undefined,
        eventDate: typeof eventDate === 'string' ? eventDate : undefined,
        eventTime: typeof eventTime === 'string' ? eventTime : undefined,
        category: typeof category === 'string' ? category : undefined,
        priority: typeof priority === 'string' ? priority : undefined,
        status: typeof status === 'string' ? status : undefined,
      });
      res.json(updated);
    } catch (error: any) {
      res.status(400).json({ error: error.message || 'Failed to update event' });
    }
  });

  app.delete('/api/admin/events/:id', requireAuth, requireAdmin, async (req, res) => {
    try {
      const eventId = Number(req.params.id);
      if (!Number.isInteger(eventId) || eventId <= 0) {
        return res.status(400).json({ error: 'Invalid event ID.' });
      }
      const deleted = await deleteAdminEventAdmin(eventId);
      res.json(deleted);
    } catch (error: any) {
      res.status(400).json({ error: error.message || 'Failed to delete event' });
    }
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  return app;
}
