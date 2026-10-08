'use server';

import { and, eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireUser } from '@/lib/auth-guards';
import { logAuditEvent } from '@/lib/audit/log';
import { db, schema } from '@/lib/db';
import { checkRateLimit } from '@/lib/rate-limit';

const reviewSchema = z.object({
  orderItemId: z.uuid(),
  rating: z.coerce.number().int().min(1).max(5),
  body: z.string().trim().max(2000).optional(),
});

/**
 * Un avis exige un achat **livré** : vérifié ici (pas seulement par le
 * schéma) pour renvoyer un message clair plutôt qu'une violation de
 * contrainte. `review.order_item_id` reste unique en base — ceinture et
 * bretelles contre un double avis.
 */
export async function submitReviewAction(formData: FormData): Promise<void> {
  const session = await requireUser();

  // 5 avis / heure : généreux pour un acheteur normal, dissuasif pour un
  // compte compromis utilisé pour spammer des avis.
  const withinLimit = await checkRateLimit(`avis:${session.user.id}`, 5, 60 * 60_000);
  if (!withinLimit) {
    throw new Error('Trop d’avis envoyés récemment. Réessayez plus tard.');
  }

  const fields = reviewSchema.parse({
    orderItemId: formData.get('orderItemId'),
    rating: formData.get('rating'),
    body: formData.get('body') || undefined,
  });

  const [row] = await db
    .select({
      productId: schema.orderItem.productId,
      orderStatus: schema.order.status,
      orderReference: schema.order.reference,
    })
    .from(schema.orderItem)
    .innerJoin(schema.order, eq(schema.order.id, schema.orderItem.orderId))
    .where(and(eq(schema.orderItem.id, fields.orderItemId), eq(schema.order.buyerId, session.user.id)));

  if (!row || row.orderStatus !== 'livree' || !row.productId) {
    throw new Error('Avis impossible pour cet article.');
  }

  const [inserted] = await db
    .insert(schema.review)
    .values({
      productId: row.productId,
      authorId: session.user.id,
      orderItemId: fields.orderItemId,
      rating: fields.rating,
      body: fields.body ?? null,
    })
    .onConflictDoNothing({ target: schema.review.orderItemId })
    .returning({ id: schema.review.id });

  if (inserted) {
    await logAuditEvent(session.user.id, 'review.create', 'review', inserted.id, {
      productId: row.productId,
      rating: fields.rating,
    });
  }

  revalidatePath(`/commandes/${row.orderReference}`);
}
