import { and, desc, eq } from 'drizzle-orm';
import { db, schema } from '@/lib/db';

export const ORDER_STATUS_LABELS: Record<string, string> = {
  en_attente: 'En attente',
  confirmee: 'Confirmée',
  expediee: 'Expédiée',
  livree: 'Livrée',
  annulee: 'Annulée',
};

export interface OrderSummary {
  id: string;
  reference: string;
  status: string;
  totalXof: number;
  createdAt: Date;
  shopName: string;
  paymentStatus: string;
}

export async function getOrdersByBuyer(buyerId: string): Promise<OrderSummary[]> {
  return db
    .select({
      id: schema.order.id,
      reference: schema.order.reference,
      status: schema.order.status,
      totalXof: schema.order.totalXof,
      createdAt: schema.order.createdAt,
      shopName: schema.sellerProfile.shopName,
      paymentStatus: schema.payment.status,
    })
    .from(schema.order)
    .innerJoin(schema.sellerProfile, eq(schema.sellerProfile.userId, schema.order.sellerId))
    .innerJoin(schema.payment, eq(schema.payment.orderId, schema.order.id))
    .where(eq(schema.order.buyerId, buyerId))
    .orderBy(desc(schema.order.createdAt));
}

/** Filtre toujours par `buyerId` : un acheteur ne peut pas consulter la commande d'un autre. */
export async function getOrderByReference(reference: string, buyerId: string) {
  const rows = await db
    .select({
      id: schema.order.id,
      reference: schema.order.reference,
      status: schema.order.status,
      subtotalXof: schema.order.subtotalXof,
      deliveryFeeXof: schema.order.deliveryFeeXof,
      totalXof: schema.order.totalXof,
      deliveryZone: schema.order.deliveryZone,
      deliveryDelay: schema.order.deliveryDelay,
      deliveryAddress: schema.order.deliveryAddress,
      buyerPhone: schema.order.buyerPhone,
      createdAt: schema.order.createdAt,
      shopName: schema.sellerProfile.shopName,
    })
    .from(schema.order)
    .innerJoin(schema.sellerProfile, eq(schema.sellerProfile.userId, schema.order.sellerId))
    .where(and(eq(schema.order.reference, reference), eq(schema.order.buyerId, buyerId)))
    .limit(1);

  const order = rows[0];
  if (!order) return null;

  const [items, payment] = await Promise.all([
    db
      .select({
        id: schema.orderItem.id,
        productId: schema.orderItem.productId,
        nameSnapshot: schema.orderItem.nameSnapshot,
        unitPriceXofSnapshot: schema.orderItem.unitPriceXofSnapshot,
        qty: schema.orderItem.qty,
        reviewId: schema.review.id,
      })
      .from(schema.orderItem)
      .leftJoin(schema.review, eq(schema.review.orderItemId, schema.orderItem.id))
      .where(eq(schema.orderItem.orderId, order.id)),
    db
      .select({ status: schema.payment.status, provider: schema.payment.provider })
      .from(schema.payment)
      .where(eq(schema.payment.orderId, order.id))
      .limit(1),
  ]);

  return { ...order, items, payment: payment[0] ?? null };
}
