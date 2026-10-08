import { and, eq, lt, sql } from 'drizzle-orm';
import { db, schema } from '@/lib/db';

/**
 * Au-delà de ce délai sans paiement confirmé, la réservation de stock est
 * relâchée — sinon un acheteur qui abandonne son paiement bloque le stock
 * indéfiniment pour tout le monde (le décrément a lieu à la création de la
 * commande, voir `create-order.ts`, pas à la confirmation du paiement).
 */
export const ORDER_PAYMENT_EXPIRY_MINUTES = 60;

/**
 * Pas d'infrastructure de tâches planifiées (cron/queue) sur ce projet —
 * appelée en lazy à chaque affichage d'une liste ou d'un détail de commande.
 * Idempotent (une commande déjà `annulee` ne matche plus le `where`) et peu
 * coûteuse (bornée par l'index sur `order.status`), donc sans risque à
 * rappeler à chaque chargement de page.
 */
export async function releaseExpiredOrders(): Promise<void> {
  const cutoff = new Date(Date.now() - ORDER_PAYMENT_EXPIRY_MINUTES * 60_000);

  const staleOrders = await db
    .select({ orderId: schema.order.id, paymentId: schema.payment.id })
    .from(schema.order)
    .innerJoin(schema.payment, eq(schema.payment.orderId, schema.order.id))
    .where(
      and(
        eq(schema.order.status, 'en_attente'),
        eq(schema.payment.status, 'initie'),
        lt(schema.order.createdAt, cutoff),
      ),
    );

  for (const stale of staleOrders) {
    await db.transaction(async (tx) => {
      const items = await tx
        .select({ productId: schema.orderItem.productId, qty: schema.orderItem.qty })
        .from(schema.orderItem)
        .where(eq(schema.orderItem.orderId, stale.orderId));

      for (const item of items) {
        // `productId` peut être null si le produit a depuis été supprimé
        // (ON DELETE SET NULL) — rien à restocker dans ce cas.
        if (!item.productId) continue;
        await tx
          .update(schema.product)
          .set({ stock: sql`${schema.product.stock} + ${item.qty}` })
          .where(eq(schema.product.id, item.productId));
      }

      await tx
        .update(schema.order)
        .set({ status: 'annulee', updatedAt: new Date() })
        .where(eq(schema.order.id, stale.orderId));
      await tx
        .update(schema.payment)
        .set({ status: 'echoue', updatedAt: new Date() })
        .where(eq(schema.payment.id, stale.paymentId));

      // Action système, pas d'acteur humain — `actorId` reste `null`
      // (colonne nullable, voir `schema.ts`).
      await tx.insert(schema.auditLog).values({
        actorId: null,
        action: 'order.expire',
        targetType: 'order',
        targetId: stale.orderId,
        metadata: JSON.stringify({ reason: 'payment_not_completed', expiryMinutes: ORDER_PAYMENT_EXPIRY_MINUTES }),
      });
    });
  }
}
