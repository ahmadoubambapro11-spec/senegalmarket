import { eq } from 'drizzle-orm';
import { db, schema } from '@/lib/db';
import { sendSms } from './orange';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

export type OrderNotificationType = 'commande_confirmee' | 'commande_expediee' | 'commande_livree';

/** Texte neutre pour la confirmation : deux déclencheurs possibles (vendeur ou webhook PayDunya). */
function buildMessage(type: OrderNotificationType, reference: string): string {
  const url = `${SITE_URL}/commandes/${reference}`;
  switch (type) {
    case 'commande_confirmee':
      return `Senegal Market : commande ${reference} confirmee. Suivi : ${url}`;
    case 'commande_expediee':
      return `Senegal Market : commande ${reference} expediee. Suivi : ${url}`;
    case 'commande_livree':
      return `Senegal Market : commande ${reference} livree. Merci ! Donnez votre avis : ${url}`;
  }
}

async function performSend(notificationId: string, phone: string, message: string): Promise<void> {
  const result = await sendSms(phone, message);

  await db
    .update(schema.smsNotification)
    .set({
      status: result.ok ? 'envoye' : 'echoue',
      providerMessageId: result.providerMessageId,
      errorMessage: result.errorMessage,
    })
    .where(eq(schema.smsNotification.id, notificationId));
}

/**
 * Envoie le SMS de notification d'une étape de commande, au plus une fois
 * par (commande, étape) — la contrainte unique sur `sms_notification`
 * réserve la ligne avant l'appel à Orange, donc deux déclenchements
 * concurrents du même changement de statut ne peuvent jamais produire de
 * doublon (voir schema.ts).
 *
 * Ne lève JAMAIS : à appeler après le commit de la transaction de statut,
 * jamais dedans — un SMS est une notification, pas une condition, et son
 * échec ne doit ni ralentir ni faire échouer l'appelant (webhook PayDunya,
 * action de statut vendeur).
 */
export async function notifyOrderStatus(orderId: string, type: OrderNotificationType): Promise<void> {
  try {
    const [order] = await db
      .select({ reference: schema.order.reference, buyerPhone: schema.order.buyerPhone })
      .from(schema.order)
      .where(eq(schema.order.id, orderId));
    if (!order) return;

    const message = buildMessage(type, order.reference);

    const [reserved] = await db
      .insert(schema.smsNotification)
      .values({ orderId, type, phone: order.buyerPhone, message })
      .onConflictDoNothing({ target: [schema.smsNotification.orderId, schema.smsNotification.type] })
      .returning({ id: schema.smsNotification.id });

    // Pas de ligne retournée = conflit = déjà envoyé (ou en cours) pour cette
    // commande à cette étape : rien à faire, c'est l'idempotence attendue.
    if (!reserved) return;

    await performSend(reserved.id, order.buyerPhone, message);
  } catch (error) {
    console.error('notifyOrderStatus a échoué sans remonter à l’appelant :', error);
  }
}

/**
 * Renvoie un SMS resté `echoue` ou bloqué en `en_attente` — met à jour la
 * ligne existante plutôt que d'en créer une nouvelle (la contrainte unique
 * bloquerait de toute façon une seconde ligne pour la même commande+étape).
 */
export async function retrySmsNotification(notificationId: string): Promise<void> {
  const [row] = await db
    .select({ phone: schema.smsNotification.phone, message: schema.smsNotification.message })
    .from(schema.smsNotification)
    .where(eq(schema.smsNotification.id, notificationId));
  if (!row) return;

  await performSend(notificationId, row.phone, row.message);
}
