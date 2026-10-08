import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { getSession } from '@/lib/auth-guards';
import { formatXof } from '@/lib/core/money';
import { releaseExpiredOrders } from '@/lib/orders/expire-stale-orders';
import { getOrderByReference, ORDER_STATUS_LABELS } from '@/lib/orders/queries';
import { getRefundRequestByOrderId, REFUND_STATUS_LABELS } from '@/lib/refunds/queries';
import { requestRefundAction } from '@/lib/refunds/actions';
import { submitReviewAction } from '@/lib/reviews/actions';

export const metadata: Metadata = { title: 'Détail de la commande', robots: { index: false } };

type Props = { params: Promise<{ reference: string }> };

const STATUS_STEPS = ['en_attente', 'confirmee', 'expediee', 'livree'] as const;

export default async function OrderDetailPage({ params }: Props) {
  const session = await getSession();
  if (!session) redirect('/connexion');

  const { reference } = await params;
  await releaseExpiredOrders();
  const order = await getOrderByReference(reference, session.user.id);
  if (!order) notFound();

  const currentStep = STATUS_STEPS.indexOf(order.status as (typeof STATUS_STEPS)[number]);
  const refundRequest = await getRefundRequestByOrderId(order.id);
  const canRequestRefund =
    !refundRequest && order.payment?.status === 'reussi' && order.status !== 'annulee';

  return (
    <main className="mx-auto max-w-2xl px-6 py-12">
      <h1 className="font-display text-2xl font-extrabold">{order.reference}</h1>
      <p className="mt-1 text-sm text-muted">
        {order.shopName} · {new Date(order.createdAt).toLocaleDateString('fr-FR')}
      </p>

      {order.status === 'annulee' ? (
        <p className="mt-6 rounded-md border border-border bg-surface p-3 text-sm">
          {order.payment?.status === 'echoue'
            ? "Commande annulée automatiquement : le paiement n'a pas été finalisé dans le délai imparti, le stock réservé a été libéré."
            : 'Commande annulée.'}
        </p>
      ) : (
        <ol className="mt-6 flex justify-between text-xs text-muted">
          {STATUS_STEPS.map((step, index) => (
            <li key={step} className={index <= currentStep ? 'font-semibold text-accent' : ''}>
              {ORDER_STATUS_LABELS[step]}
            </li>
          ))}
        </ol>
      )}

      <ul className="mt-8 divide-y divide-border border-y border-border">
        {order.items.map((item) => (
          <li key={item.id} className="flex justify-between py-3 text-sm">
            <span>
              {item.nameSnapshot} × {item.qty}
            </span>
            <span>{formatXof(item.unitPriceXofSnapshot * item.qty)}</span>
          </li>
        ))}
      </ul>

      <dl className="mt-4 space-y-1 text-sm">
        <div className="flex justify-between">
          <dt className="text-muted">Sous-total</dt>
          <dd>{formatXof(order.subtotalXof)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-muted">Livraison ({order.deliveryZone}, {order.deliveryDelay})</dt>
          <dd>{formatXof(order.deliveryFeeXof)}</dd>
        </div>
        <div className="flex justify-between border-t border-border pt-1 text-base font-semibold">
          <dt>Total</dt>
          <dd>{formatXof(order.totalXof)}</dd>
        </div>
      </dl>

      <div className="mt-6 grid gap-1 text-sm text-muted">
        <p>Téléphone : {order.buyerPhone}</p>
        {order.deliveryAddress && <p>Adresse : {order.deliveryAddress}</p>}
        {order.payment && (
          <p>
            Paiement ({order.payment.provider}) : {order.payment.status}
          </p>
        )}
      </div>

      {order.payment?.status === 'initie' && (
        <Link
          href={`/paiement/${order.reference}`}
          className="mt-4 inline-block rounded-md bg-accent px-5 py-2.5 font-medium text-white transition hover:opacity-90"
        >
          Payer maintenant
        </Link>
      )}

      {refundRequest && (
        <p className="mt-6 rounded-md border border-border bg-surface p-3 text-sm">
          Demande de remboursement : {REFUND_STATUS_LABELS[refundRequest.status] ?? refundRequest.status}
        </p>
      )}

      {canRequestRefund && (
        <details className="mt-6 rounded-[--radius-card] border border-border p-4 text-sm">
          <summary className="cursor-pointer font-medium">Demander un remboursement</summary>
          <form action={requestRefundAction} className="mt-3 grid gap-2">
            <input type="hidden" name="orderId" value={order.id} />
            <label className="grid gap-1">
              <span className="text-muted">Motif (10 caractères minimum)</span>
              <textarea
                name="reason"
                required
                minLength={10}
                rows={3}
                className="rounded-md border border-border bg-surface px-3 py-1.5"
              />
            </label>
            <button
              type="submit"
              className="mt-1 w-fit rounded-md border border-accent px-4 py-1.5 font-medium text-accent transition hover:bg-accent hover:text-white"
            >
              Envoyer la demande
            </button>
          </form>
        </details>
      )}

      {order.status === 'livree' && (
        <section className="mt-10 border-t border-border pt-6">
          <h2 className="font-display text-lg font-bold">Laisser un avis</h2>
          <div className="mt-4 grid gap-6">
            {order.items.map((item) =>
              item.reviewId ? (
                <p key={item.id} className="text-sm text-muted">
                  {item.nameSnapshot} — avis déjà envoyé, merci !
                </p>
              ) : item.productId ? (
                <form
                  key={item.id}
                  action={submitReviewAction}
                  className="grid gap-2 rounded-[--radius-card] border border-border p-4 text-sm"
                >
                  <input type="hidden" name="orderItemId" value={item.id} />
                  <p className="font-medium">{item.nameSnapshot}</p>
                  <label className="grid gap-1">
                    <span className="text-muted">Note</span>
                    <select
                      name="rating"
                      required
                      defaultValue={5}
                      className="w-40 rounded-md border border-border bg-surface px-3 py-1.5"
                    >
                      {[5, 4, 3, 2, 1].map((n) => (
                        <option key={n} value={n}>
                          {'★'.repeat(n)}
                          {'☆'.repeat(5 - n)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="grid gap-1">
                    <span className="text-muted">Commentaire (facultatif)</span>
                    <textarea
                      name="body"
                      rows={2}
                      maxLength={2000}
                      className="rounded-md border border-border bg-surface px-3 py-1.5"
                    />
                  </label>
                  <button
                    type="submit"
                    className="mt-1 w-fit rounded-md bg-accent px-4 py-1.5 font-medium text-white transition hover:opacity-90"
                  >
                    Envoyer l'avis
                  </button>
                </form>
              ) : null,
            )}
          </div>
        </section>
      )}
    </main>
  );
}
