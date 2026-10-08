'use server';

import { and, eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireAdmin, requireSeller, requireUser } from '@/lib/auth-guards';
import { logAuditEvent } from '@/lib/audit/log';
import { db, schema } from '@/lib/db';

const requestSchema = z.object({
  orderId: z.uuid(),
  reason: z.string().trim().min(10, 'Merci de préciser le motif (10 caractères minimum).').max(2000),
});

/**
 * Demande côté acheteur uniquement — voir `approveRefundAction` (vendeur ou
 * admin) et `markRefundedAction` (admin) pour la suite du workflow.
 */
export async function requestRefundAction(formData: FormData): Promise<void> {
  const session = await requireUser();
  const fields = requestSchema.parse({
    orderId: formData.get('orderId'),
    reason: formData.get('reason'),
  });

  const [order] = await db
    .select({ id: schema.order.id, reference: schema.order.reference, status: schema.order.status })
    .from(schema.order)
    .innerJoin(schema.payment, eq(schema.payment.orderId, schema.order.id))
    .where(
      and(
        eq(schema.order.id, fields.orderId),
        eq(schema.order.buyerId, session.user.id),
        eq(schema.payment.status, 'reussi'),
      ),
    );

  if (!order || order.status === 'annulee') {
    throw new Error('Remboursement impossible pour cette commande.');
  }

  const [existing] = await db
    .select({ id: schema.refundRequest.id })
    .from(schema.refundRequest)
    .where(eq(schema.refundRequest.orderId, fields.orderId));
  if (existing) {
    throw new Error('Une demande existe déjà pour cette commande.');
  }

  const [inserted] = await db
    .insert(schema.refundRequest)
    .values({ orderId: fields.orderId, requestedBy: session.user.id, reason: fields.reason })
    .returning({ id: schema.refundRequest.id });

  if (inserted) {
    await logAuditEvent(session.user.id, 'refund.request', 'refund_request', inserted.id, {
      orderReference: order.reference,
    });
  }

  revalidatePath(`/commandes/${order.reference}`);
}

const decisionSchema = z.object({ requestId: z.uuid() });

/** Le vendeur juge la légitimité de la demande ; un admin peut aussi trancher directement. */
export async function approveRefundAction(formData: FormData): Promise<void> {
  await decideRefund(formData, 'approuve');
}

export async function rejectRefundAction(formData: FormData): Promise<void> {
  await decideRefund(formData, 'rejete');
}

async function decideRefund(formData: FormData, status: 'approuve' | 'rejete'): Promise<void> {
  const { requestId } = decisionSchema.parse({ requestId: formData.get('requestId') });

  const [request] = await db
    .select({ id: schema.refundRequest.id, sellerId: schema.order.sellerId, status: schema.refundRequest.status })
    .from(schema.refundRequest)
    .innerJoin(schema.order, eq(schema.order.id, schema.refundRequest.orderId))
    .where(eq(schema.refundRequest.id, requestId));

  if (!request || request.status !== 'en_attente') {
    throw new Error('Demande introuvable ou déjà traitée.');
  }

  // Le vendeur propriétaire de la commande peut décider, ou n'importe quel admin.
  const session = await requireSeller();
  if (session.user.role !== 'admin' && session.user.id !== request.sellerId) {
    throw new Error('Cette demande ne concerne pas votre boutique.');
  }
  const actorId = session.user.id;

  await db
    .update(schema.refundRequest)
    .set({ status, handledBy: actorId, handledAt: new Date() })
    .where(eq(schema.refundRequest.id, requestId));

  await logAuditEvent(actorId, status === 'approuve' ? 'refund.approve' : 'refund.reject', 'refund_request', requestId);

  revalidatePath('/vendeur/remboursements');
  revalidatePath('/admin/remboursements');
}

const markRefundedSchema = z.object({ requestId: z.uuid() });

/**
 * Confirme qu'un virement a été effectué **manuellement** (hors application
 * — voir docs/ROADMAP.md sur l'absence d'API de remboursement PayDunya
 * vérifiée). Réservé à l'admin : les fonds transitent par le compte PayDunya
 * de la plateforme, pas celui de chaque vendeur.
 */
export async function markRefundedAction(formData: FormData): Promise<void> {
  const session = await requireAdmin();
  const { requestId } = markRefundedSchema.parse({ requestId: formData.get('requestId') });

  const [request] = await db
    .select({ orderId: schema.refundRequest.orderId, status: schema.refundRequest.status })
    .from(schema.refundRequest)
    .where(eq(schema.refundRequest.id, requestId));

  if (!request || request.status !== 'approuve') {
    throw new Error('La demande doit être approuvée avant d’être marquée remboursée.');
  }

  await db.transaction(async (tx) => {
    await tx
      .update(schema.refundRequest)
      .set({ status: 'rembourse', handledBy: session.user.id, handledAt: new Date() })
      .where(eq(schema.refundRequest.id, requestId));

    await tx.update(schema.payment).set({ status: 'rembourse' }).where(eq(schema.payment.orderId, request.orderId));
    await tx.update(schema.order).set({ status: 'annulee' }).where(eq(schema.order.id, request.orderId));
  });

  await logAuditEvent(session.user.id, 'refund.complete', 'refund_request', requestId);

  revalidatePath('/admin/remboursements');
  revalidatePath('/vendeur/commandes');
}
