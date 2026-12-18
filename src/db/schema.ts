import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  name: text('name').notNull(),
  phone: text('phone').notNull().default(''),
  passwordHash: text('password_hash').notNull().default(''),
  role: text('role').notNull().default('CUSTOMER'), // CUSTOMER | WHOLESALER | ADMIN
  wholesalerStatus: text('wholesaler_status').notNull().default('NONE'), // NONE | PENDING | APPROVED | REJECTED
  companyName: text('company_name').notNull().default(''),
  tradeLicense: text('trade_license').notNull().default(''),
  address: text('address').notNull().default(''),
  discountPercent: integer('discount_percent').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow(),
});

export const suppliers = pgTable('suppliers', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  phone: text('phone').notNull().default(''),
  companyName: text('company_name').notNull().default(''),
  address: text('address').notNull().default(''),
  note: text('note').notNull().default(''),
  createdByUid: text('created_by_uid').notNull().default('admin'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const products = pgTable('products', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  slug: text('slug').notNull().unique(),
  description: text('description').notNull(),
  gender: text('gender').notNull(), // MEN | WOMEN | KIDS
  category: text('category').notNull(), // Formal | Loafers | Sports | Sandals | School
  brand: text('brand').notNull().default('LM SHOES'),
  supplierId: integer('supplier_id').references(() => suppliers.id, {
    onDelete: 'set null',
  }),
  supplierName: text('supplier_name').notNull().default(''),
  imageUrl: text('image_url').notNull(),
  shopSizesJson: jsonb('shop_sizes_json')
    .$type<Array<{ size: string; qty: number }>>()
    .default([])
    .notNull(),
  isFeatured: boolean('is_featured').notNull().default(true),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow(),
});

export const productVariants = pgTable('product_variants', {
  id: serial('id').primaryKey(),
  productId: integer('product_id')
    .references(() => products.id, { onDelete: 'cascade' })
    .notNull(),
  sku: text('sku').notNull().unique(),
  size: text('size').notNull(),
  color: text('color').notNull(),
  costPrice: integer('cost_price').notNull().default(0),
  retailPrice: integer('retail_price').notNull(),
  wholesalePrice: integer('wholesale_price').notNull(),
  minWholesaleQty: integer('min_wholesale_qty').notNull().default(6),
  stockQty: integer('stock_qty').notNull().default(0),
  damagedQty: integer('damaged_qty').notNull().default(0),
  reservedQty: integer('reserved_qty').notNull().default(0),
  quotationQty: integer('quotation_qty').notNull().default(0),
  shopQty: integer('shop_qty').notNull().default(0),
  lowStockAlert: integer('low_stock_alert').notNull().default(10),
  isActive: boolean('is_active').notNull().default(true),
});

export const stockMovements = pgTable('stock_movements', {
  id: serial('id').primaryKey(),
  variantId: integer('variant_id')
    .references(() => productVariants.id, { onDelete: 'cascade' })
    .notNull(),
  type: text('type').notNull(), // IN | OUT | RESERVE | RELEASE | ADJUSTMENT
  quantity: integer('quantity').notNull(),
  reference: text('reference').notNull(),
  note: text('note').notNull().default(''),
  createdByUid: text('created_by_uid').notNull().default('system'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const orders = pgTable('orders', {
  id: serial('id').primaryKey(),
  orderNumber: text('order_number').notNull().unique(),
  orderType: text('order_type').notNull().default('RETAIL'), // RETAIL | WHOLESALE
  userId: integer('user_id')
    .references(() => users.id)
    .notNull(),
  createdByAdminUid: text('created_by_admin_uid'),
  customerName: text('customer_name').notNull(),
  customerPhone: text('customer_phone').notNull(),
  shippingAddress: text('shipping_address').notNull(),
  paymentMethod: text('payment_method').notNull().default('COD'),
  paymentStatus: text('payment_status').notNull().default('UNPAID'), // UNPAID | PARTIAL_PAID | PAID | PARTIAL_REFUND | REFUNDED
  status: text('status').notNull().default('PENDING'), // PENDING | CONFIRMED | SHIPPED | COMPLETED | PARTIAL_RETURN | RETURNED | CANCELLED
  subtotal: integer('subtotal').notNull(),
  discountAmount: integer('discount_amount').notNull().default(0),
  lessAmount: integer('less_amount').notNull().default(0),
  shippingFee: integer('shipping_fee').notNull().default(0),
  courierCharge: integer('courier_charge').notNull().default(0),
  totalAmount: integer('total_amount').notNull(),
  paidAmount: integer('paid_amount').notNull().default(0),
  dueAmount: integer('due_amount').notNull().default(0),
  refundedAmount: integer('refunded_amount').notNull().default(0),
  returnCourierFee: integer('return_courier_fee').notNull().default(0),
  note: text('note').notNull().default(''),
  completedAt: timestamp('completed_at'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const orderItems = pgTable('order_items', {
  id: serial('id').primaryKey(),
  orderId: integer('order_id')
    .references(() => orders.id, { onDelete: 'cascade' })
    .notNull(),
  variantId: integer('variant_id')
    .references(() => productVariants.id)
    .notNull(),
  productTitle: text('product_title').notNull(),
  sku: text('sku').notNull(),
  size: text('size').notNull(),
  color: text('color').notNull(),
  quantity: integer('quantity').notNull(),
  unitPrice: integer('unit_price').notNull(),
  lineTotal: integer('line_total').notNull(),
});

export const orderReturns = pgTable('order_returns', {
  id: serial('id').primaryKey(),
  orderId: integer('order_id')
    .references(() => orders.id, { onDelete: 'cascade' })
    .notNull(),
  orderItemId: integer('order_item_id')
    .references(() => orderItems.id, { onDelete: 'cascade' })
    .notNull(),
  variantId: integer('variant_id')
    .references(() => productVariants.id)
    .notNull(),
  productTitle: text('product_title').notNull(),
  sku: text('sku').notNull(),
  size: text('size').notNull(),
  quantity: integer('quantity').notNull(),
  condition: text('condition').notNull().default('RESELLABLE'), // RESELLABLE | DAMAGED
  unitPrice: integer('unit_price').notNull().default(0),
  unitCost: integer('unit_cost').notNull().default(0),
  returnCourierFee: integer('return_courier_fee').notNull().default(0),
  refundAmount: integer('refund_amount').notNull().default(0),
  note: text('note').notNull().default(''),
  createdByUid: text('created_by_uid').notNull().default('admin'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const invoiceMemos = pgTable('invoice_memos', {
  id: serial('id').primaryKey(),
  memoNumber: text('memo_number').notNull().unique(),
  orderId: integer('order_id')
    .references(() => orders.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  snapshotJson: jsonb('snapshot_json').notNull(),
  generatedAt: timestamp('generated_at').defaultNow(),
});

export const shopExpenses = pgTable('shop_expenses', {
  id: serial('id').primaryKey(),
  category: text('category').notNull(),
  amount: integer('amount').notNull(),
  note: text('note').notNull().default(''),
  createdByUid: text('created_by_uid').notNull().default('admin'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const ledgerEntries = pgTable('ledger_entries', {
  id: serial('id').primaryKey(),
  invoiceNo: text('invoice_no').notNull().default(''),
  type: text('type').notNull(), // CREDIT | DEBIT
  description: text('description').notNull(),
  debit: integer('debit').notNull().default(0),
  credit: integer('credit').notNull().default(0),
  createdByUid: text('created_by_uid').notNull().default('system'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const staffMembers = pgTable('staff_members', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  phone: text('phone').notNull(),
  email: text('email').notNull().default(''),
  designation: text('designation').notNull().default('সেলসম্যান'),
  salary: integer('salary').notNull().default(0),
  nidNumber: text('nid_number').notNull().default(''),
  address: text('address').notNull().default(''),
  status: text('status').notNull().default('ACTIVE'), // ACTIVE | INACTIVE
  createdByUid: text('created_by_uid').notNull().default('admin'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const supplierPurchases = pgTable('supplier_purchases', {
  id: serial('id').primaryKey(),
  supplierId: integer('supplier_id')
    .references(() => suppliers.id, { onDelete: 'cascade' })
    .notNull(),
  productId: integer('product_id').references(() => products.id, {
    onDelete: 'set null',
  }),
  variantId: integer('variant_id').references(() => productVariants.id, {
    onDelete: 'set null',
  }),
  memoNo: text('memo_no').notNull().default(''),
  productTitle: text('product_title').notNull(),
  sku: text('sku').notNull().default(''),
  size: text('size').notNull().default(''),
  quantity: integer('quantity').notNull(),
  returnedQty: integer('returned_qty').notNull().default(0),
  unitCost: integer('unit_cost').notNull().default(0),
  totalCost: integer('total_cost').notNull().default(0),
  paidAmount: integer('paid_amount').notNull().default(0),
  note: text('note').notNull().default(''),
  createdByUid: text('created_by_uid').notNull().default('admin'),
  purchasedAt: timestamp('purchased_at').defaultNow(),
});

export const supplierPurchaseReturns = pgTable('supplier_purchase_returns', {
  id: serial('id').primaryKey(),
  supplierId: integer('supplier_id')
    .references(() => suppliers.id, { onDelete: 'cascade' })
    .notNull(),
  purchaseId: integer('purchase_id')
    .references(() => supplierPurchases.id, { onDelete: 'cascade' })
    .notNull(),
  variantId: integer('variant_id').references(() => productVariants.id, {
    onDelete: 'set null',
  }),
  memoNo: text('memo_no').notNull().default(''),
  productTitle: text('product_title').notNull(),
  sku: text('sku').notNull().default(''),
  size: text('size').notNull().default(''),
  quantity: integer('quantity').notNull(),
  unitCost: integer('unit_cost').notNull().default(0),
  returnAmount: integer('return_amount').notNull().default(0),
  note: text('note').notNull().default(''),
  createdByUid: text('created_by_uid').notNull().default('admin'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const supplierPayments = pgTable('supplier_payments', {
  id: serial('id').primaryKey(),
  supplierId: integer('supplier_id')
    .references(() => suppliers.id, { onDelete: 'cascade' })
    .notNull(),
  memoNo: text('memo_no').notNull().default(''),
  amount: integer('amount').notNull(),
  paymentMethod: text('payment_method').notNull().default('CASH'),
  note: text('note').notNull().default(''),
  createdByUid: text('created_by_uid').notNull().default('admin'),
  paidAt: timestamp('paid_at').defaultNow(),
});

export const shopSettings = pgTable('shop_settings', {
  id: serial('id').primaryKey(),
  shopName: text('shop_name').notNull().default('LM SHOES'),
  proprietorName: text('proprietor_name').notNull().default(''),
  tagline: text('tagline').notNull().default('Footwear & Wholesale Distribution'),
  phone: text('phone').notNull().default('+880 1700-000880'),
  email: text('email').notNull().default('billing@lmshoes.com'),
  address: text('address').notNull().default('Plot 42, Gulshan Avenue, Dhaka 1212, Bangladesh'),
  logoUrl: text('logo_url').notNull().default(''),
  website: text('website').notNull().default(''),
  memoFooterNote: text('memo_footer_note')
    .notNull()
    .default('This is a computer-generated official memo. Thank you for your business.'),
  invoiceConfigJson: jsonb('invoice_config_json'),
  businessCardConfigJson: jsonb('business_card_config_json'),
  pageVisibilityJson: jsonb('page_visibility_json'),
  updatedByUid: text('updated_by_uid').notNull().default('system'),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const saleQuotations = pgTable('sale_quotations', {
  id: serial('id').primaryKey(),
  quotationNumber: text('quotation_number').notNull().unique(),
  saleType: text('sale_type').notNull().default('WHOLESALE'), // WHOLESALE | RETAIL
  wholesalerUserId: integer('wholesaler_user_id').references(() => users.id, {
    onDelete: 'set null',
  }),
  customerName: text('customer_name').notNull(),
  customerPhone: text('customer_phone').notNull().default(''),
  shippingAddress: text('shipping_address').notNull().default(''),
  status: text('status').notNull().default('ACTIVE'), // ACTIVE | CONVERTED | CANCELLED
  subtotal: integer('subtotal').notNull().default(0),
  discountPercent: integer('discount_percent').notNull().default(0),
  discountAmount: integer('discount_amount').notNull().default(0),
  lessAmount: integer('less_amount').notNull().default(0),
  totalAmount: integer('total_amount').notNull().default(0),
  note: text('note').notNull().default(''),
  convertedOrderId: integer('converted_order_id').references(() => orders.id, {
    onDelete: 'set null',
  }),
  convertedOrderNumber: text('converted_order_number').notNull().default(''),
  convertedAt: timestamp('converted_at'),
  createdByUid: text('created_by_uid').notNull().default('admin'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const saleQuotationItems = pgTable('sale_quotation_items', {
  id: serial('id').primaryKey(),
  quotationId: integer('quotation_id')
    .references(() => saleQuotations.id, { onDelete: 'cascade' })
    .notNull(),
  productId: integer('product_id')
    .references(() => products.id, { onDelete: 'cascade' })
    .notNull(),
  productTitle: text('product_title').notNull(),
  sku: text('sku').notNull().default(''),
  color: text('color').notNull().default(''),
  quantity: integer('quantity').notNull(),
  unitPrice: integer('unit_price').notNull(),
  lineTotal: integer('line_total').notNull(),
  allocationsJson: jsonb('allocations_json')
    .$type<Array<{ variantId: number; quantity: number }>>()
    .default([])
    .notNull(),
});

export const adminEvents = pgTable('admin_events', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  note: text('note').notNull().default(''),
  eventDate: text('event_date').notNull(), // YYYY-MM-DD
  eventTime: text('event_time').notNull().default(''), // HH:mm or empty
  category: text('category').notNull().default('PLAN'), // PLAN | MEETING | SUPPLIER | DELIVERY | PROMO | REMINDER
  priority: text('priority').notNull().default('NORMAL'), // NORMAL | IMPORTANT | URGENT
  status: text('status').notNull().default('PENDING'), // PENDING | COMPLETED
  createdByUid: text('created_by_uid').notNull().default('admin'),
  createdByName: text('created_by_name').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

// Relations
export const usersRelations = relations(users, ({ many }) => ({
  orders: many(orders),
}));

export const suppliersRelations = relations(suppliers, ({ many }) => ({
  products: many(products),
  purchases: many(supplierPurchases),
  payments: many(supplierPayments),
}));

export const supplierPurchasesRelations = relations(supplierPurchases, ({ one }) => ({
  supplier: one(suppliers, {
    fields: [supplierPurchases.supplierId],
    references: [suppliers.id],
  }),
  product: one(products, {
    fields: [supplierPurchases.productId],
    references: [products.id],
  }),
  variant: one(productVariants, {
    fields: [supplierPurchases.variantId],
    references: [productVariants.id],
  }),
}));

export const supplierPaymentsRelations = relations(supplierPayments, ({ one }) => ({
  supplier: one(suppliers, {
    fields: [supplierPayments.supplierId],
    references: [suppliers.id],
  }),
}));

export const productsRelations = relations(products, ({ one, many }) => ({
  supplier: one(suppliers, {
    fields: [products.supplierId],
    references: [suppliers.id],
  }),
  variants: many(productVariants),
}));

export const productVariantsRelations = relations(productVariants, ({ one, many }) => ({
  product: one(products, {
    fields: [productVariants.productId],
    references: [products.id],
  }),
  stockMovements: many(stockMovements),
}));

export const stockMovementsRelations = relations(stockMovements, ({ one }) => ({
  variant: one(productVariants, {
    fields: [stockMovements.variantId],
    references: [productVariants.id],
  }),
}));

export const ordersRelations = relations(orders, ({ one, many }) => ({
  user: one(users, {
    fields: [orders.userId],
    references: [users.id],
  }),
  items: many(orderItems),
  returns: many(orderReturns),
  memo: one(invoiceMemos, {
    fields: [orders.id],
    references: [invoiceMemos.orderId],
  }),
}));

export const orderItemsRelations = relations(orderItems, ({ one, many }) => ({
  order: one(orders, {
    fields: [orderItems.orderId],
    references: [orders.id],
  }),
  variant: one(productVariants, {
    fields: [orderItems.variantId],
    references: [productVariants.id],
  }),
  returns: many(orderReturns),
}));

export const orderReturnsRelations = relations(orderReturns, ({ one }) => ({
  order: one(orders, {
    fields: [orderReturns.orderId],
    references: [orders.id],
  }),
  orderItem: one(orderItems, {
    fields: [orderReturns.orderItemId],
    references: [orderItems.id],
  }),
  variant: one(productVariants, {
    fields: [orderReturns.variantId],
    references: [productVariants.id],
  }),
}));

export const invoiceMemosRelations = relations(invoiceMemos, ({ one }) => ({
  order: one(orders, {
    fields: [invoiceMemos.orderId],
    references: [orders.id],
  }),
}));

export const saleQuotationsRelations = relations(saleQuotations, ({ one, many }) => ({
  wholesaler: one(users, {
    fields: [saleQuotations.wholesalerUserId],
    references: [users.id],
  }),
  convertedOrder: one(orders, {
    fields: [saleQuotations.convertedOrderId],
    references: [orders.id],
  }),
  items: many(saleQuotationItems),
}));

export const saleQuotationItemsRelations = relations(saleQuotationItems, ({ one }) => ({
  quotation: one(saleQuotations, {
    fields: [saleQuotationItems.quotationId],
    references: [saleQuotations.id],
  }),
  product: one(products, {
    fields: [saleQuotationItems.productId],
    references: [products.id],
  }),
}));
