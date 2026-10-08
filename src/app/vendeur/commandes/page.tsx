import type { Metadata } from 'next';
import { requireSeller } from '@/lib/auth-guards';
import { formatXof } from '@/lib/core/money';
import { releaseExpiredOrders } from '@/lib/orders/expire-stale-orders';
import { ORDER_STATUS_LABELS } from '@/lib/orders/queries';
import { updateOrderStatusAction } from '@/lib/seller/actions';
import { getSellerOrders } from '@/lib/seller/queries';

export const metadata: Metadata = { title: 'Mes commandes', robots: { index: false } };

const ORDER_STATUS_OPTIONS = ['en_attente', 'confirmee', 'expediee', 'livree', 'annulee'] as const;

export default async function SellerOrdersPage() {
  const session = await requireSeller();
  await releaseExpiredOrders();
  const orders = await getSellerOrders(session.user.id);

  return (
    <div>
      <h1 className="font-display text-2xl font-extrabold">Mes commandes</h1>

      {orders.length === 0 ? (
        <p className="mt-8 text-muted">Aucune commande pour le moment.</p>
      ) : (
        <ul className="mt-8 divide-y divide-border border-y border-border">
          {orders.map((order) => (
            <li key={order.id} className="grid gap-2 py-4 sm:grid-cols-[1fr_auto] sm:items-center">
              <div>
                <p className="font-medium">
                  {order.reference} <span className="text-muted">— {order.buyerName}</span>
                </p>
                <p className="text-sm text-muted">{order.itemsSummary}</p>
                <p className="text-sm text-muted">
                  {order.buyerPhone} · {new Date(order.createdAt).toLocaleDateString('fr-FR')} ·{' '}
                  {formatXof(order.totalXof)}
                </p>
                <p className="text-sm">
                  {order.paymentStatus === 'initie' ? (
                    <span className="text-accent">En attente de paiement</span>
                  ) : (
                    <span className="text-muted">Paiement : {order.paymentStatus}</span>
                  )}
                </p>
              </div>

              <form action={updateOrderStatusAction} className="flex items-center gap-2">
                <input type="hidden" name="orderId" value={order.id} />
                <select
                  name="status"
                  defaultValue={order.status}
                  className="rounded-md border border-border bg-surface px-3 py-1.5 text-sm"
                >
                  {ORDER_STATUS_OPTIONS.map((status) => (
                    <option key={status} value={status}>
                      {ORDER_STATUS_LABELS[status]}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="rounded-md border border-border px-3 py-1.5 text-sm hover:border-accent hover:text-accent"
                >
                  Mettre à jour
                </button>
              </form>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
