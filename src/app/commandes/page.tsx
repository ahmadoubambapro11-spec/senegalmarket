import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth-guards';
import { formatXof } from '@/lib/core/money';
import { releaseExpiredOrders } from '@/lib/orders/expire-stale-orders';
import { getOrdersByBuyer, ORDER_STATUS_LABELS } from '@/lib/orders/queries';

export const metadata: Metadata = { title: 'Mes commandes', robots: { index: false } };

type Props = { searchParams: Promise<{ nouvelles?: string; erreurs?: string }> };

export default async function OrdersPage({ searchParams }: Props) {
  const session = await getSession();
  if (!session) redirect('/connexion?next=/commandes');

  const { nouvelles, erreurs } = await searchParams;
  await releaseExpiredOrders();
  const orders = await getOrdersByBuyer(session.user.id);

  return (
    <main className="mx-auto max-w-3xl px-6 py-12">
      <h1 className="font-display text-2xl font-extrabold">Mes commandes</h1>

      {nouvelles && (
        <p className="mt-4 rounded-md border border-accent bg-surface p-3 text-sm text-accent">
          Commande{nouvelles.split(',').length > 1 ? 's' : ''} créée
          {nouvelles.split(',').length > 1 ? 's' : ''}, en attente de paiement :{' '}
          {nouvelles.split(',').join(', ')}
        </p>
      )}
      {erreurs && (
        <p className="mt-4 rounded-md border border-border bg-surface p-3 text-sm text-muted">
          {erreurs.split('|').join(' — ')}
        </p>
      )}

      {orders.length === 0 ? (
        <p className="mt-8 text-muted">Aucune commande pour le moment.</p>
      ) : (
        <ul className="mt-8 divide-y divide-border border-y border-border">
          {orders.map((order) => (
            <li key={order.id} className="flex items-center justify-between gap-4 py-4">
              <div>
                <Link href={`/commandes/${order.reference}`} className="font-medium hover:text-accent">
                  {order.reference}
                </Link>
                <p className="text-sm text-muted">
                  {order.shopName} · {new Date(order.createdAt).toLocaleDateString('fr-FR')}
                </p>
              </div>
              <div className="text-right">
                <p className="font-semibold">{formatXof(order.totalXof)}</p>
                <p className="text-sm text-muted">{ORDER_STATUS_LABELS[order.status] ?? order.status}</p>
                {order.paymentStatus === 'initie' && (
                  <Link
                    href={`/paiement/${order.reference}`}
                    className="mt-1 inline-block rounded-md bg-accent px-3 py-1 text-xs font-medium text-white hover:opacity-90"
                  >
                    Payer
                  </Link>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
