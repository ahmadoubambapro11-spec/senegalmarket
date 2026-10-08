import { cache } from 'react';
import { and, desc, eq, gte, inArray, lte, sql } from 'drizzle-orm';
import { db, schema } from '@/lib/db';

export interface CatalogProduct {
  id: string;
  slug: string;
  name: string;
  description: string;
  returnPolicy: string | null;
  category: string;
  priceXof: number;
  priceNegotiable: boolean;
  stock: number;
  views: number;
  createdAt: Date;
  sellerId: string;
  shopName: string;
  shopSlug: string;
  sellerVerified: boolean;
  sellerType: string;
  sellerWhatsapp: string | null;
  sellerPhone: string | null;
  images: string[];
  avgRating: number | null;
  reviewCount: number;
  fastestDeliveryDelay: string | null;
}

const productColumns = {
  id: schema.product.id,
  slug: schema.product.slug,
  name: schema.product.name,
  description: schema.product.description,
  returnPolicy: schema.product.returnPolicy,
  category: schema.product.category,
  priceXof: schema.product.priceXof,
  priceNegotiable: schema.product.priceNegotiable,
  stock: schema.product.stock,
  views: schema.product.views,
  createdAt: schema.product.createdAt,
  sellerId: schema.product.sellerId,
  shopName: schema.sellerProfile.shopName,
  shopSlug: schema.sellerProfile.shopSlug,
  sellerVerified: sql<boolean>`(${schema.sellerProfile.verifiedAt} is not null)`,
  sellerType: schema.sellerProfile.sellerType,
  sellerWhatsapp: schema.sellerProfile.whatsapp,
  sellerPhone: schema.user.phone,
};

async function attachExtras<T extends { id: string; sellerId: string }>(
  products: T[],
): Promise<(T & { images: string[]; avgRating: number | null; reviewCount: number; fastestDeliveryDelay: string | null })[]> {
  if (products.length === 0) return [];

  const productIds = products.map((p) => p.id);
  const sellerIds = [...new Set(products.map((p) => p.sellerId))];

  const [images, reviewStats, zones] = await Promise.all([
    db
      .select({ productId: schema.productImage.productId, url: schema.productImage.url })
      .from(schema.productImage)
      .where(inArray(schema.productImage.productId, productIds))
      .orderBy(schema.productImage.position),
    db
      .select({
        productId: schema.review.productId,
        avgRating: sql<number>`avg(${schema.review.rating})::float`,
        reviewCount: sql<number>`count(*)::int`,
      })
      .from(schema.review)
      .where(inArray(schema.review.productId, productIds))
      .groupBy(schema.review.productId),
    db
      .select({
        sellerId: schema.deliveryZone.sellerId,
        delay: schema.deliveryZone.delay,
        priceXof: schema.deliveryZone.priceXof,
      })
      .from(schema.deliveryZone)
      .where(inArray(schema.deliveryZone.sellerId, sellerIds)),
  ]);

  const imagesByProduct = new Map<string, string[]>();
  for (const img of images) {
    const list = imagesByProduct.get(img.productId) ?? [];
    list.push(img.url);
    imagesByProduct.set(img.productId, list);
  }

  const reviewsByProduct = new Map(reviewStats.map((r) => [r.productId, r]));

  const cheapestZoneBySeller = new Map<string, { delay: string; priceXof: number }>();
  for (const zone of zones) {
    const existing = cheapestZoneBySeller.get(zone.sellerId);
    if (!existing || zone.priceXof < existing.priceXof) {
      cheapestZoneBySeller.set(zone.sellerId, zone);
    }
  }

  return products.map((p) => ({
    ...p,
    images: imagesByProduct.get(p.id) ?? [],
    avgRating: reviewsByProduct.get(p.id)?.avgRating ?? null,
    reviewCount: reviewsByProduct.get(p.id)?.reviewCount ?? 0,
    fastestDeliveryDelay: cheapestZoneBySeller.get(p.sellerId)?.delay ?? null,
  }));
}

export type ProductSort = 'recent' | 'price_asc' | 'price_desc' | 'rating';

export interface ProductFilters {
  category?: string;
  minPriceXof?: number;
  maxPriceXof?: number;
  sellerType?: 'professionnel' | 'particulier';
  sort?: ProductSort;
  limit?: number;
}

/**
 * Le tri « mieux notés » se fait en JS après coup (peu de produits par page,
 * la note moyenne vient d'une requête séparée dans `attachExtras` — inutile
 * de complexifier la requête SQL principale avec un GROUP BY pour ça).
 */
function applySort<T extends { priceXof: number; avgRating: number | null }>(
  products: T[],
  sort: ProductSort,
): T[] {
  if (sort === 'price_asc') return [...products].sort((a, b) => a.priceXof - b.priceXof);
  if (sort === 'price_desc') return [...products].sort((a, b) => b.priceXof - a.priceXof);
  if (sort === 'rating') {
    return [...products].sort((a, b) => (b.avgRating ?? -1) - (a.avgRating ?? -1));
  }
  return products;
}

export const getPublishedProducts = cache(
  async (options: ProductFilters = {}): Promise<CatalogProduct[]> => {
    const conditions = [eq(schema.product.status, 'publie')];
    if (options.category) conditions.push(eq(schema.product.category, options.category));
    if (options.minPriceXof !== undefined) conditions.push(gte(schema.product.priceXof, options.minPriceXof));
    if (options.maxPriceXof !== undefined) conditions.push(lte(schema.product.priceXof, options.maxPriceXof));
    if (options.sellerType) conditions.push(eq(schema.sellerProfile.sellerType, options.sellerType));

    const rows = await db
      .select(productColumns)
      .from(schema.product)
      .innerJoin(schema.sellerProfile, eq(schema.sellerProfile.userId, schema.product.sellerId))
      .innerJoin(schema.user, eq(schema.user.id, schema.product.sellerId))
      .where(and(...conditions))
      .orderBy(desc(schema.product.createdAt))
      .limit(options.limit ?? 60);

    const withExtras = await attachExtras(rows);
    return applySort(withExtras, options.sort ?? 'recent');
  },
);

/**
 * Recherche plein texte (`tsvector` + GIN, colonne générée par Postgres —
 * voir `schema.ts`). Classement par pertinence (`ts_rank`) par défaut, sauf
 * tri explicite (prix, note).
 */
export const searchProducts = cache(
  async (
    query: string,
    options: { category?: string; sort?: ProductSort; limit?: number } = {},
  ): Promise<CatalogProduct[]> => {
    const trimmed = query.trim();
    if (!trimmed) return [];

    const tsQuery = sql`plainto_tsquery('french', ${trimmed})`;
    const conditions = [
      eq(schema.product.status, 'publie'),
      sql`${schema.product.searchVector} @@ ${tsQuery}`,
    ];
    if (options.category) conditions.push(eq(schema.product.category, options.category));

    const rank = sql<number>`ts_rank(${schema.product.searchVector}, ${tsQuery})`;

    const rows = await db
      .select({ ...productColumns, rank })
      .from(schema.product)
      .innerJoin(schema.sellerProfile, eq(schema.sellerProfile.userId, schema.product.sellerId))
      .innerJoin(schema.user, eq(schema.user.id, schema.product.sellerId))
      .where(and(...conditions))
      .orderBy(desc(rank))
      .limit(options.limit ?? 60);

    const withExtras = await attachExtras(rows);
    return options.sort ? applySort(withExtras, options.sort) : withExtras;
  },
);

export const getProductBySlug = cache(async (slug: string) => {
  const rows = await db
    .select(productColumns)
    .from(schema.product)
    .innerJoin(schema.sellerProfile, eq(schema.sellerProfile.userId, schema.product.sellerId))
    .innerJoin(schema.user, eq(schema.user.id, schema.product.sellerId))
    .where(and(eq(schema.product.slug, slug), eq(schema.product.status, 'publie')))
    .limit(1);

  const row = rows[0];
  if (!row) return null;

  const [images, reviewStats, zones, attributes] = await Promise.all([
    db
      .select({ url: schema.productImage.url })
      .from(schema.productImage)
      .where(eq(schema.productImage.productId, row.id))
      .orderBy(schema.productImage.position)
      .then((r) => r.map((img) => img.url)),
    db
      .select({
        avgRating: sql<number>`avg(${schema.review.rating})::float`,
        reviewCount: sql<number>`count(*)::int`,
      })
      .from(schema.review)
      .where(eq(schema.review.productId, row.id)),
    db
      .select({ delay: schema.deliveryZone.delay, priceXof: schema.deliveryZone.priceXof })
      .from(schema.deliveryZone)
      .where(eq(schema.deliveryZone.sellerId, row.sellerId))
      .orderBy(schema.deliveryZone.priceXof)
      .limit(1),
    db
      .select({ label: schema.productAttribute.label, value: schema.productAttribute.value })
      .from(schema.productAttribute)
      .where(eq(schema.productAttribute.productId, row.id)),
  ]);

  return {
    ...row,
    images,
    avgRating: reviewStats[0]?.avgRating ?? null,
    reviewCount: reviewStats[0]?.reviewCount ?? 0,
    fastestDeliveryDelay: zones[0]?.delay ?? null,
    attributes,
  };
});

export const getCategoryCounts = cache(async (): Promise<{ category: string; count: number }[]> => {
  return db
    .select({ category: schema.product.category, count: sql<number>`count(*)::int` })
    .from(schema.product)
    .where(eq(schema.product.status, 'publie'))
    .groupBy(schema.product.category);
});

/**
 * Relit les produits d'un panier. Ne sert JAMAIS un prix venu du cookie :
 * `priceXof` et `stock` sont toujours ceux relus ici, en base, à l'instant présent.
 */
export const getProductsByIds = cache(async (ids: string[]): Promise<CatalogProduct[]> => {
  if (ids.length === 0) return [];

  const rows = await db
    .select(productColumns)
    .from(schema.product)
    .innerJoin(schema.sellerProfile, eq(schema.sellerProfile.userId, schema.product.sellerId))
    .innerJoin(schema.user, eq(schema.user.id, schema.product.sellerId))
    .where(and(inArray(schema.product.id, ids), eq(schema.product.status, 'publie')));

  return attachExtras(rows);
});

export interface DeliveryZoneOption {
  id: string;
  zone: string;
  priceXof: number;
  delay: string;
}

export const getDeliveryZonesBySeller = cache(
  async (sellerId: string): Promise<DeliveryZoneOption[]> => {
    return db
      .select({
        id: schema.deliveryZone.id,
        zone: schema.deliveryZone.zone,
        priceXof: schema.deliveryZone.priceXof,
        delay: schema.deliveryZone.delay,
      })
      .from(schema.deliveryZone)
      .where(eq(schema.deliveryZone.sellerId, sellerId));
  },
);

export interface ProductReview {
  id: string;
  rating: number;
  body: string | null;
  createdAt: Date;
  authorName: string;
}

export const getProductReviews = cache(async (productId: string): Promise<ProductReview[]> => {
  return db
    .select({
      id: schema.review.id,
      rating: schema.review.rating,
      body: schema.review.body,
      createdAt: schema.review.createdAt,
      authorName: schema.user.name,
    })
    .from(schema.review)
    .innerJoin(schema.user, eq(schema.user.id, schema.review.authorId))
    .where(eq(schema.review.productId, productId))
    .orderBy(desc(schema.review.createdAt));
});
