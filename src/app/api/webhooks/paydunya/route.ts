import { and, eq } from 'drizzle-orm';
import { NextResponse, type NextRequest } from 'next/server';
import { confirmInvoice, verifyIpnHash } from '@/lib/payments/paydunya';
import { db, schema } from '@/lib/db';
import { notifyOrderStatus } from '@/lib/sms/notify';

/**
 * IPN PayDunya : POST application/x-www-form-urlencoded, champ `data`
 * contenant un JSON. Voir `lib/payments/paydunya.ts` pour le détail de la
 * vérification en deux temps (secret partagé + hash, puis reconfirmation).
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  const secret = process.env.PAYDUNYA_WEBHOOK_SECRET;
  const providedSecret = new URL(request.url).searchParams.get('key');
  if (!secret || providedSecret !== secret) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  const form = await request.formData();
  const raw = form.get('data');
  if (typeof raw !== 'string') {
    return NextResponse.json({ error: 'invalid payload' }, { status: 400 });
  }

  let payload: { hash?: string; invoice?: { token?: string } };
  try {
    payload = JSON.parse(raw) as typeof payload;
  } catch {
    return NextResponse.json({ error: 'invalid json' }, { status: 400 });
  }

  if (!payload.hash || !verifyIpnHash(payload.hash)) {
    return NextResponse.json({ error: 'invalid hash' }, { status: 401 });
  }

  const token = payload.invoice?.token;
  if (!token) {
    return NextResponse.json({ error: 'missing token' }, { status: 400 });
  }

  const [payment] = await db
    .select({
      id: schema.payment.id,
      orderId: schema.payment.orderId,
      status: schema.payment.status,
      amountXof: schema.payment.amountXof,
    })
    .from(schema.payment)
    .where(and(eq(schema.payment.provider, 'paydunya'), eq(schema.payment.providerRef, token)));

  if (!payment) {
    return NextResponse.json({ error: 'unknown payment' }, { status: 404 });
  }

  // Idempotence : un webhook déjà traité ne doit rien réécrire (PayDunya
  // retente les notifications tant qu'il ne reçoit pas de 200).
  if (payment.status === 'reussi') {
    return NextResponse.json({ ok: true });
  }

  // Jamais de confiance dans le montant/statut du corps du webhook : l'état
  // réel vient de l'API, et le montant confirmé doit correspondre au nôtre.
  const confirmed = await confirmInvoice(token);

  if (confirmed.status === 'completed' && confirmed.totalAmountXof === payment.amountXof) {
    await db.transaction(async (tx) => {
      await tx.update(schema.payment).set({ status: 'reussi' }).where(eq(schema.payment.id, payment.id));
      await tx.update(schema.order).set({ status: 'confirmee' }).where(eq(schema.order.id, payment.orderId));
    });

    // Après le commit, jamais attendu : un SMS qui échoue ou qui traîne ne
    // doit ni ralentir ni faire échouer la réponse au webhook PayDunya.
    void notifyOrderStatus(payment.orderId, 'commande_confirmee');
  }

  return NextResponse.json({ ok: true });
}
