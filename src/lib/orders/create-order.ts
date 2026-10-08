import { randomUUID } from 'node:crypto';
import { and, eq, gte, sql } from 'drizzle-orm';
import { getDeliveryZonesBySeller, type CatalogProduct } from '@/lib/catalog/queries';
import { MoneyError } from '@/lib/core/money';
import { computeOrderTotals, resolveDeliveryFee } from '@/lib/core/pricing';
import { db, schema } from '@/lib/db';

export interface OrderLineInput {
  product: CatalogProduct;
  qty: number;
}

export interface CreateSellerOrderInput {
  buyerId: string;
  sellerId: string;
  lines: OrderLineInput[];
  zoneName: string;
  phone: string;
  address?: string;
}

function generateReference(): string {
  return `SM-${randomUUID().replace(/-/g, '').slice(0, 10).toUpperCase()}`;
}

/**
 * Une commande par vendeur (`order.sellerId` est singulier — voir `schema.ts`).
 * Décrément de stock et écriture de la commande dans la même transaction, ou
 * rien. Le stock est décrémenté par un UPDATE conditionnel
 * (`WHERE stock >= qty`), pas par lecture-puis-écriture séparées : ça évite
 * la course entre deux acheteurs qui commanderaient au même instant.
 */
export async function createSellerOrder(input: CreateSellerOrderInput): Promise<string> {
  const zones = await getDeliveryZonesBySeller(input.sellerId);
  const resolvedZone = resolveDeliveryFee(zones, input.zoneName);
  const reference = generateReference();

  await db.transaction(async (tx) => {
    const snapshotLines: {
      productId: string;
      nameSnapshot: string;
      unitPriceXofSnapshot: number;
      qty: number;
    }[] = [];

    for (const line of input.lines) {
      const [updated] = await tx
        .update(schema.product)
        .set({ stock: sql`${schema.product.stock} - ${line.qty}` })
        .where(and(eq(schema.product.id, line.product.id), gte(schema.product.stock, line.qty)))
        .returning({ id: schema.product.id });

      if (!updated) {
        throw new MoneyError(`Stock insuffisant pour « ${line.product.name} ».`);
      }

      snapshotLines.push({
        productId: line.product.id,
        nameSnapshot: line.product.name,
        unitPriceXofSnapshot: line.product.priceXof,
        qty: line.qty,
      });
    }

    const totals = computeOrderTotals(
      snapshotLines.map((l) => ({ unitPriceXof: l.unitPriceXofSnapshot, qty: l.qty })),
      resolvedZone.priceXof,
      { commissionRateBps: Number(process.env.COMMISSION_RATE_BPS ?? 500) },
    );

    const [order] = await tx
      .insert(schema.order)
      .values({
        reference,
        buyerId: input.buyerId,
        sellerId: input.sellerId,
        subtotalXof: totals.subtotalXof,
        deliveryFeeXof: totals.deliveryFeeXof,
        totalXof: totals.totalXof,
        commissionXof: totals.commissionXof,
        deliveryZone: resolvedZone.zone,
        deliveryDelay: zones.find((z) => z.zone === resolvedZone.zone)?.delay ?? '',
        deliveryAddress: input.address ?? null,
        buyerPhone: input.phone,
      })
      .returning({ id: schema.order.id });

    if (!order) throw new Error('Échec de création de la commande.');

    await tx.insert(schema.orderItem).values(
      snapshotLines.map((l) => ({
        orderId: order.id,
        productId: l.productId,
        nameSnapshot: l.nameSnapshot,
        unitPriceXofSnapshot: l.unitPriceXofSnapshot,
        qty: l.qty,
      })),
    );

    await tx.insert(schema.payment).values({
      orderId: order.id,
      provider: process.env.PAYMENT_PROVIDER ?? 'paydunya',
      status: 'initie',
      amountXof: totals.totalXof,
    });

    // Dans la transaction : la trace d'audit et la commande naissent ou
    // échouent ensemble, comme le stock et la commande elle-même.
    await tx.insert(schema.auditLog).values({
      actorId: input.buyerId,
      action: 'order.create',
      targetType: 'order',
      targetId: order.id,
      metadata: JSON.stringify({ reference, sellerId: input.sellerId, totalXof: totals.totalXof }),
    });
  });

  return reference;
}
