import { and, desc, eq, inArray, isNotNull, isNull, lt, or, sql } from 'drizzle-orm';
import { db, schema } from '@/lib/db';

export interface AdminDashboardStats {
  buyerCount: number;
  sellerCount: number;
  productCount: number;
  orderCount: number;
  totalRevenueXof: number;
  pendingVerificationCount: number;
  pendingModerationCount: number;
  smsIssueCount: number;
}

/** Au-delà de ce délai, une notification restée `en_attente` est considérée bloquée (voir `getSmsNotificationIssues`). */
const SMS_STALE_MINUTES = 10;

export async function getAdminDashboardStats(): Promise<AdminDashboardStats> {
  const staleCutoff = new Date(Date.now() - SMS_STALE_MINUTES * 60_000);
  const [[userStats], [productStats], [orderStats], [verificationStats], [smsStats]] = await Promise.all([
    db
      .select({
        buyerCount: sql<number>`count(*) filter (where ${schema.user.role} = 'acheteur')::int`,
        sellerCount: sql<number>`count(*) filter (where ${schema.user.role} = 'vendeur')::int`,
      })
      .from(schema.user),
    db
      .select({
        productCount: sql<number>`count(*)::int`,
        pendingModerationCount: sql<number>`count(*) filter (where ${schema.product.status} = 'en_attente_moderation')::int`,
      })
      .from(schema.product),
    db
      .select({
        orderCount: sql<number>`count(*)::int`,
        totalRevenueXof: sql<number>`coalesce(sum(${schema.order.totalXof}) filter (where ${schema.order.status} != 'en_attente' and ${schema.order.status} != 'annulee'), 0)::int`,
      })
      .from(schema.order),
    db
      .select({
        pendingVerificationCount: sql<number>`count(*) filter (where ${schema.sellerProfile.verificationRequestedAt} is not null and ${schema.sellerProfile.verifiedAt} is null)::int`,
      })
      .from(schema.sellerProfile),
    db
      .select({ smsIssueCount: sql<number>`count(*)::int` })
      .from(schema.smsNotification)
      .where(
        or(
          eq(schema.smsNotification.status, 'echoue'),
          and(eq(schema.smsNotification.status, 'en_attente'), lt(schema.smsNotification.createdAt, staleCutoff)),
        ),
      ),
  ]);

  return {
    buyerCount: userStats?.buyerCount ?? 0,
    sellerCount: userStats?.sellerCount ?? 0,
    productCount: productStats?.productCount ?? 0,
    orderCount: orderStats?.orderCount ?? 0,
    totalRevenueXof: orderStats?.totalRevenueXof ?? 0,
    pendingVerificationCount: verificationStats?.pendingVerificationCount ?? 0,
    pendingModerationCount: productStats?.pendingModerationCount ?? 0,
    smsIssueCount: smsStats?.smsIssueCount ?? 0,
  };
}

export interface SmsNotificationIssue {
  id: string;
  orderId: string;
  orderReference: string;
  type: string;
  phone: string;
  status: string;
  errorMessage: string | null;
  createdAt: Date;
}

export const SMS_NOTIFICATION_TYPE_LABELS: Record<string, string> = {
  commande_confirmee: 'Confirmation',
  commande_expediee: 'Expédition',
  commande_livree: 'Livraison',
};

/** `echoue`, ou `en_attente` depuis plus de `SMS_STALE_MINUTES` — signe que l'appel Orange n'a jamais abouti (process interrompu entre la réservation et l'envoi). */
export async function getSmsNotificationIssues(): Promise<SmsNotificationIssue[]> {
  const staleCutoff = new Date(Date.now() - SMS_STALE_MINUTES * 60_000);

  return db
    .select({
      id: schema.smsNotification.id,
      orderId: schema.smsNotification.orderId,
      orderReference: schema.order.reference,
      type: schema.smsNotification.type,
      phone: schema.smsNotification.phone,
      status: schema.smsNotification.status,
      errorMessage: schema.smsNotification.errorMessage,
      createdAt: schema.smsNotification.createdAt,
    })
    .from(schema.smsNotification)
    .innerJoin(schema.order, eq(schema.order.id, schema.smsNotification.orderId))
    .where(
      or(
        eq(schema.smsNotification.status, 'echoue'),
        and(eq(schema.smsNotification.status, 'en_attente'), lt(schema.smsNotification.createdAt, staleCutoff)),
      ),
    )
    .orderBy(desc(schema.smsNotification.createdAt));
}

export interface ModerationQueueItem {
  id: string;
  name: string;
  slug: string;
  category: string;
  priceXof: number;
  description: string;
  shopName: string;
  sellerId: string;
  createdAt: Date;
  image: string | null;
}

/** File FIFO — les produits soumis en premier sont modérés en premier. */
export async function getModerationQueue(): Promise<ModerationQueueItem[]> {
  const products = await db
    .select({
      id: schema.product.id,
      name: schema.product.name,
      slug: schema.product.slug,
      category: schema.product.category,
      priceXof: schema.product.priceXof,
      description: schema.product.description,
      shopName: schema.sellerProfile.shopName,
      sellerId: schema.product.sellerId,
      createdAt: schema.product.createdAt,
    })
    .from(schema.product)
    .innerJoin(schema.sellerProfile, eq(schema.sellerProfile.userId, schema.product.sellerId))
    .where(eq(schema.product.status, 'en_attente_moderation'))
    .orderBy(schema.product.createdAt);

  if (products.length === 0) return [];

  const images = await db
    .select({ productId: schema.productImage.productId, url: schema.productImage.url })
    .from(schema.productImage)
    .where(inArray(schema.productImage.productId, products.map((p) => p.id)))
    .orderBy(schema.productImage.position);

  const firstImageByProduct = new Map<string, string>();
  for (const img of images) {
    if (!firstImageByProduct.has(img.productId)) firstImageByProduct.set(img.productId, img.url);
  }

  return products.map((p) => ({ ...p, image: firstImageByProduct.get(p.id) ?? null }));
}

export type UserFilter = 'all' | 'acheteurs' | 'vendeurs' | 'en_attente';

export interface AdminUserRow {
  id: string;
  name: string;
  email: string;
  role: string;
  createdAt: Date;
  suspendedAt: Date | null;
  shopName: string | null;
  verifiedAt: Date | null;
  verificationRequestedAt: Date | null;
}

export async function getUsers(filter: UserFilter): Promise<AdminUserRow[]> {
  const conditions = [];
  if (filter === 'acheteurs') conditions.push(eq(schema.user.role, 'acheteur'));
  if (filter === 'vendeurs') conditions.push(eq(schema.user.role, 'vendeur'));
  if (filter === 'en_attente') {
    conditions.push(isNotNull(schema.sellerProfile.verificationRequestedAt));
    conditions.push(isNull(schema.sellerProfile.verifiedAt));
  }

  return db
    .select({
      id: schema.user.id,
      name: schema.user.name,
      email: schema.user.email,
      role: schema.user.role,
      createdAt: schema.user.createdAt,
      suspendedAt: schema.user.suspendedAt,
      shopName: schema.sellerProfile.shopName,
      verifiedAt: schema.sellerProfile.verifiedAt,
      verificationRequestedAt: schema.sellerProfile.verificationRequestedAt,
    })
    .from(schema.user)
    .leftJoin(schema.sellerProfile, eq(schema.sellerProfile.userId, schema.user.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(schema.user.createdAt));
}

export interface AdminProductRow {
  id: string;
  name: string;
  slug: string;
  category: string;
  priceXof: number;
  stock: number;
  status: string;
  shopName: string;
  createdAt: Date;
}

export async function getAllProducts(): Promise<AdminProductRow[]> {
  return db
    .select({
      id: schema.product.id,
      name: schema.product.name,
      slug: schema.product.slug,
      category: schema.product.category,
      priceXof: schema.product.priceXof,
      stock: schema.product.stock,
      status: schema.product.status,
      shopName: schema.sellerProfile.shopName,
      createdAt: schema.product.createdAt,
    })
    .from(schema.product)
    .innerJoin(schema.sellerProfile, eq(schema.sellerProfile.userId, schema.product.sellerId))
    .orderBy(desc(schema.product.createdAt));
}

export interface AdminOrderRow {
  id: string;
  reference: string;
  buyerName: string;
  shopName: string;
  status: string;
  totalXof: number;
  createdAt: Date;
}

export async function getAllOrders(): Promise<AdminOrderRow[]> {
  return db
    .select({
      id: schema.order.id,
      reference: schema.order.reference,
      buyerName: schema.user.name,
      shopName: schema.sellerProfile.shopName,
      status: schema.order.status,
      totalXof: schema.order.totalXof,
      createdAt: schema.order.createdAt,
    })
    .from(schema.order)
    .innerJoin(schema.user, eq(schema.user.id, schema.order.buyerId))
    .innerJoin(schema.sellerProfile, eq(schema.sellerProfile.userId, schema.order.sellerId))
    .orderBy(desc(schema.order.createdAt));
}

export interface AdminGlobalStats {
  roleBreakdown: { role: string; count: number }[];
  categoryBreakdown: { category: string; count: number }[];
  totalRevenueXof: number;
}

export async function getGlobalStats(): Promise<AdminGlobalStats> {
  const countExpr = sql<number>`count(*)::int`;

  const [roleBreakdown, categoryBreakdown, [revenue]] = await Promise.all([
    db
      .select({ role: schema.user.role, count: countExpr })
      .from(schema.user)
      .groupBy(schema.user.role),
    db
      .select({ category: schema.product.category, count: countExpr })
      .from(schema.product)
      .groupBy(schema.product.category)
      .orderBy(desc(sql`count(*)`)),
    db
      .select({
        totalRevenueXof: sql<number>`coalesce(sum(${schema.order.totalXof}) filter (where ${schema.order.status} != 'en_attente' and ${schema.order.status} != 'annulee'), 0)::int`,
      })
      .from(schema.order),
  ]);

  return { roleBreakdown, categoryBreakdown, totalRevenueXof: revenue?.totalRevenueXof ?? 0 };
}
