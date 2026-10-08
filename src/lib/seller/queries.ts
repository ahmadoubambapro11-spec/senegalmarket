import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import { db, schema } from '@/lib/db';

/** Seuil sous lequel un produit publié est signalé « stock bas ». */
export const LOW_STOCK_THRESHOLD = 5;

export interface SellerProductSummary {
  id: string;
  slug: string;
  name: string;
  category: string;
  priceXof: number;
  priceNegotiable: boolean;
  stock: number;
  status: string;
  views: number;
  createdAt: Date;
  image: string | null;
}

export async function getSellerProducts(sellerId: string): Promise<SellerProductSummary[]> {
  const products = await db
    .select({
      id: schema.product.id,
      slug: schema.product.slug,
      name: schema.product.name,
      category: schema.product.category,
      priceXof: schema.product.priceXof,
      priceNegotiable: schema.product.priceNegotiable,
      stock: schema.product.stock,
      status: schema.product.status,
      views: schema.product.views,
      createdAt: schema.product.createdAt,
    })
    .from(schema.product)
    .where(eq(schema.product.sellerId, sellerId))
    .orderBy(desc(schema.product.createdAt));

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

/** Ownership systématique par `sellerId` : un vendeur ne peut ni voir ni modifier le produit d'un autre. */
export async function getSellerProductById(sellerId: string, productId: string) {
  const rows = await db
    .select()
    .from(schema.product)
    .where(and(eq(schema.product.id, productId), eq(schema.product.sellerId, sellerId)))
    .limit(1);

  const product = rows[0];
  if (!product) return null;

  const [images, attributes] = await Promise.all([
    db
      .select({ id: schema.productImage.id, url: schema.productImage.url })
      .from(schema.productImage)
      .where(eq(schema.productImage.productId, productId))
      .orderBy(schema.productImage.position),
    db
      .select({ label: schema.productAttribute.label, value: schema.productAttribute.value })
      .from(schema.productAttribute)
      .where(eq(schema.productAttribute.productId, productId)),
  ]);

  return { ...product, images, attributes };
}

export interface SellerVerificationStatus {
  verificationRequestedAt: Date | null;
  verifiedAt: Date | null;
  sellerType: string;
}

export async function getSellerVerificationStatus(
  sellerId: string,
): Promise<SellerVerificationStatus | null> {
  const [row] = await db
    .select({
      verificationRequestedAt: schema.sellerProfile.verificationRequestedAt,
      verifiedAt: schema.sellerProfile.verifiedAt,
      sellerType: schema.sellerProfile.sellerType,
    })
    .from(schema.sellerProfile)
    .where(eq(schema.sellerProfile.userId, sellerId));

  return row ?? null;
}

export async function getSellerDeliveryZones(sellerId: string) {
  return db
    .select({
      id: schema.deliveryZone.id,
      zone: schema.deliveryZone.zone,
      priceXof: schema.deliveryZone.priceXof,
      delay: schema.deliveryZone.delay,
    })
    .from(schema.deliveryZone)
    .where(eq(schema.deliveryZone.sellerId, sellerId))
    .orderBy(schema.deliveryZone.zone);
}

export interface SellerOrderSummary {
  id: string;
  reference: string;
  status: string;
  totalXof: number;
  createdAt: Date;
  buyerPhone: string;
  buyerName: string;
  paymentStatus: string;
  itemsSummary: string;
}

export async function getSellerOrders(sellerId: string): Promise<SellerOrderSummary[]> {
  const orders = await db
    .select({
      id: schema.order.id,
      reference: schema.order.reference,
      status: schema.order.status,
      totalXof: schema.order.totalXof,
      createdAt: schema.order.createdAt,
      buyerPhone: schema.order.buyerPhone,
      buyerName: schema.user.name,
      paymentStatus: schema.payment.status,
    })
    .from(schema.order)
    .innerJoin(schema.user, eq(schema.user.id, schema.order.buyerId))
    .innerJoin(schema.payment, eq(schema.payment.orderId, schema.order.id))
    .where(eq(schema.order.sellerId, sellerId))
    .orderBy(desc(schema.order.createdAt));

  if (orders.length === 0) return [];

  const items = await db
    .select({
      orderId: schema.orderItem.orderId,
      nameSnapshot: schema.orderItem.nameSnapshot,
      qty: schema.orderItem.qty,
    })
    .from(schema.orderItem)
    .where(inArray(schema.orderItem.orderId, orders.map((o) => o.id)));

  const itemsByOrder = new Map<string, string[]>();
  for (const item of items) {
    const list = itemsByOrder.get(item.orderId) ?? [];
    list.push(`${item.nameSnapshot} ×${item.qty}`);
    itemsByOrder.set(item.orderId, list);
  }

  return orders.map((o) => ({
    ...o,
    itemsSummary: (itemsByOrder.get(o.id) ?? []).join(', '),
  }));
}

export interface SellerReview {
  id: string;
  rating: number;
  body: string | null;
  createdAt: Date;
  productName: string;
  productSlug: string;
  authorName: string;
}

export async function getSellerReviews(sellerId: string): Promise<SellerReview[]> {
  return db
    .select({
      id: schema.review.id,
      rating: schema.review.rating,
      body: schema.review.body,
      createdAt: schema.review.createdAt,
      productName: schema.product.name,
      productSlug: schema.product.slug,
      authorName: schema.user.name,
    })
    .from(schema.review)
    .innerJoin(schema.product, eq(schema.product.id, schema.review.productId))
    .innerJoin(schema.user, eq(schema.user.id, schema.review.authorId))
    .where(eq(schema.product.sellerId, sellerId))
    .orderBy(desc(schema.review.createdAt));
}

export interface SellerDashboardStats {
  productCount: number;
  publishedCount: number;
  totalViews: number;
  pendingOrders: number;
  revenueXof: number;
  commissionXof: number;
  netRevenueXof: number;
  averageRating: number | null;
  reviewCount: number;
  lowStockCount: number;
  recentOrders: SellerOrderSummary[];
}

export async function getSellerDashboardStats(sellerId: string): Promise<SellerDashboardStats> {
  const [productStats] = await db
    .select({
      productCount: sql<number>`count(*)::int`,
      publishedCount: sql<number>`count(*) filter (where ${schema.product.status} = 'publie')::int`,
      totalViews: sql<number>`coalesce(sum(${schema.product.views}), 0)::int`,
      lowStockCount: sql<number>`count(*) filter (where ${schema.product.status} = 'publie' and ${schema.product.stock} <= ${LOW_STOCK_THRESHOLD})::int`,
    })
    .from(schema.product)
    .where(eq(schema.product.sellerId, sellerId));

  const [orderStats] = await db
    .select({
      pendingOrders: sql<number>`count(*) filter (where ${schema.order.status} = 'en_attente')::int`,
      // Revenu reconnu à la confirmation (paiement réussi), pas à la simple création.
      // Brut : ce que paie l'acheteur. Net : ce qui revient au vendeur, une
      // fois la commission de plateforme déduite (`sellerNetXof` dans
      // `core/pricing`, mais recalculé ici en somme SQL plutôt que rejoué
      // ligne à ligne — même résultat, la commission est déjà figée par commande).
      revenueXof: sql<number>`coalesce(sum(${schema.order.totalXof}) filter (where ${schema.order.status} != 'en_attente' and ${schema.order.status} != 'annulee'), 0)::int`,
      commissionXof: sql<number>`coalesce(sum(${schema.order.commissionXof}) filter (where ${schema.order.status} != 'en_attente' and ${schema.order.status} != 'annulee'), 0)::int`,
    })
    .from(schema.order)
    .where(eq(schema.order.sellerId, sellerId));

  const [reviewStats] = await db
    .select({
      averageRating: sql<number | null>`avg(${schema.review.rating})::float`,
      reviewCount: sql<number>`count(*)::int`,
    })
    .from(schema.review)
    .innerJoin(schema.product, eq(schema.product.id, schema.review.productId))
    .where(eq(schema.product.sellerId, sellerId));

  const orders = await getSellerOrders(sellerId);
  const revenueXof = orderStats?.revenueXof ?? 0;
  const commissionXof = orderStats?.commissionXof ?? 0;

  return {
    productCount: productStats?.productCount ?? 0,
    publishedCount: productStats?.publishedCount ?? 0,
    totalViews: productStats?.totalViews ?? 0,
    pendingOrders: orderStats?.pendingOrders ?? 0,
    revenueXof,
    commissionXof,
    netRevenueXof: revenueXof - commissionXof,
    averageRating: reviewStats?.averageRating ?? null,
    reviewCount: reviewStats?.reviewCount ?? 0,
    lowStockCount: productStats?.lowStockCount ?? 0,
    recentOrders: orders.slice(0, 5),
  };
}

export interface SellerProductAnalytics {
  id: string;
  name: string;
  views: number;
  orderCount: number;
  unitsSold: number;
  revenueXof: number;
}

/**
 * Une ligne par produit du vendeur, agrégats de commandes confirmées
 * (ni en attente de paiement, ni annulées). `orderCount` compte les
 * commandes distinctes — pas les unités — pour « top produits par commandes ».
 */
export async function getSellerProductAnalytics(sellerId: string): Promise<SellerProductAnalytics[]> {
  return db
    .select({
      id: schema.product.id,
      name: schema.product.name,
      views: schema.product.views,
      orderCount: sql<number>`count(distinct ${schema.orderItem.orderId}) filter (where ${schema.order.status} != 'en_attente' and ${schema.order.status} != 'annulee')::int`,
      unitsSold: sql<number>`coalesce(sum(${schema.orderItem.qty}) filter (where ${schema.order.status} != 'en_attente' and ${schema.order.status} != 'annulee'), 0)::int`,
      revenueXof: sql<number>`coalesce(sum(${schema.orderItem.qty} * ${schema.orderItem.unitPriceXofSnapshot}) filter (where ${schema.order.status} != 'en_attente' and ${schema.order.status} != 'annulee'), 0)::int`,
    })
    .from(schema.product)
    .leftJoin(schema.orderItem, eq(schema.orderItem.productId, schema.product.id))
    .leftJoin(schema.order, eq(schema.order.id, schema.orderItem.orderId))
    .where(eq(schema.product.sellerId, sellerId))
    .groupBy(schema.product.id, schema.product.name, schema.product.views);
}

export interface SellerCategoryRevenue {
  category: string;
  revenueXof: number;
  unitsSold: number;
}

export async function getSellerCategoryRevenue(sellerId: string): Promise<SellerCategoryRevenue[]> {
  return db
    .select({
      category: schema.product.category,
      revenueXof: sql<number>`coalesce(sum(${schema.orderItem.qty} * ${schema.orderItem.unitPriceXofSnapshot}) filter (where ${schema.order.status} != 'en_attente' and ${schema.order.status} != 'annulee'), 0)::int`,
      unitsSold: sql<number>`coalesce(sum(${schema.orderItem.qty}) filter (where ${schema.order.status} != 'en_attente' and ${schema.order.status} != 'annulee'), 0)::int`,
    })
    .from(schema.product)
    .leftJoin(schema.orderItem, eq(schema.orderItem.productId, schema.product.id))
    .leftJoin(schema.order, eq(schema.order.id, schema.orderItem.orderId))
    .where(eq(schema.product.sellerId, sellerId))
    .groupBy(schema.product.category)
    .orderBy(desc(sql`coalesce(sum(${schema.orderItem.qty} * ${schema.orderItem.unitPriceXofSnapshot}) filter (where ${schema.order.status} != 'en_attente' and ${schema.order.status} != 'annulee'), 0)`));
}
