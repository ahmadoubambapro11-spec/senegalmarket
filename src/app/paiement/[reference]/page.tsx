import { and, eq } from 'drizzle-orm';
import type { Route } from 'next';
import { notFound, redirect } from 'next/navigation';
import { getSession } from '@/lib/auth-guards';
import { db, schema } from '@/lib/db';
import { releaseExpiredOrders } from '@/lib/orders/expire-stale-orders';
import { createInvoice } from '@/lib/payments/paydunya';

type Props = { params: Promise<{ reference: string }> };

export default async function PaymentRedirectPage({ params }: Props) {
  const session = await getSession();
  const { reference } = await params;
  if (!session) redirect(`/connexion?next=/paiement/${reference}`);

  // Doit tourner avant la lecture du paiement ci-dessous : sinon une
  // commande expirée pendant que le client était sur cette page se
  // verrait quand même proposer une nouvelle facture PayDunya.
  await releaseExpiredOrders();

  const [order] = await db
    .select({ id: schema.order.id, totalXof: schema.order.totalXof })
    .from(schema.order)
    .where(and(eq(schema.order.reference, reference), eq(schema.order.buyerId, session.user.id)));

  if (!order) notFound();

  const [payment] = await db.select().from(schema.payment).where(eq(schema.payment.orderId, order.id));
  if (!payment) notFound();

  if (payment.status === 'reussi') redirect(`/commandes/${reference}`);
  // Expirée entre-temps (voir `releaseExpiredOrders`) : pas de nouvelle
  // facture, le client doit repasser commande — le stock a déjà été libéré.
  if (payment.status === 'echoue') redirect(`/commandes/${reference}`);

  // Facture déjà créée mais pas encore payée : on réutilise l'URL de
  // paiement stockée plutôt que d'en générer une nouvelle à chaque visite.
  if (payment.rawPayload) {
    const stored = JSON.parse(payment.rawPayload) as { checkoutUrl?: string };
    if (stored.checkoutUrl) redirect(stored.checkoutUrl as Route);
  }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';
  const invoice = await createInvoice({
    amountXof: order.totalXof,
    description: `Commande ${reference} — Senegal Market`,
    orderReference: reference,
    returnUrl: `${siteUrl}/commandes/${reference}`,
    cancelUrl: `${siteUrl}/commandes/${reference}`,
    callbackUrl: `${siteUrl}/api/webhooks/paydunya?key=${process.env.PAYDUNYA_WEBHOOK_SECRET ?? ''}`,
  });

  await db
    .update(schema.payment)
    .set({
      providerRef: invoice.token,
      rawPayload: JSON.stringify({ checkoutUrl: invoice.checkoutUrl }),
    })
    .where(eq(schema.payment.id, payment.id));

  redirect(invoice.checkoutUrl as Route);
}
