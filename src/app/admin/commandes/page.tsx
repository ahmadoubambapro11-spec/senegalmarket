import type { Metadata } from 'next';
import { getAllOrders } from '@/lib/admin/queries';
import { formatXof } from '@/lib/core/money';
import { releaseExpiredOrders } from '@/lib/orders/expire-stale-orders';
import { ORDER_STATUS_LABELS } from '@/lib/orders/queries';

export const metadata: Metadata = { title: 'Commandes', robots: { index: false } };

export default async function AdminOrdersPage() {
  await releaseExpiredOrders();
  const orders = await getAllOrders();

  return (
    <div>
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl font-extrabold">Commandes ({orders.length})</h1>
        <a
          href="/admin/export/commandes"
          className="rounded-md border border-border px-4 py-2 text-sm hover:border-accent hover:text-accent"
        >
          Exporter CSV
        </a>
      </div>

      {orders.length === 0 ? (
        <p className="mt-8 text-muted">Aucune commande sur la plateforme.</p>
      ) : (
        <table className="mt-8 w-full text-left text-sm">
          <thead>
            <tr className="border-b border-border text-muted">
              <th className="py-2 font-medium">Référence</th>
              <th className="py-2 font-medium">Acheteur</th>
              <th className="py-2 font-medium">Boutique</th>
              <th className="py-2 font-medium">Statut</th>
              <th className="py-2 font-medium">Total</th>
              <th className="py-2 font-medium">Date</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {orders.map((order) => (
              <tr key={order.id}>
                <td className="py-2">{order.reference}</td>
                <td className="py-2 text-muted">{order.buyerName}</td>
                <td className="py-2 text-muted">{order.shopName}</td>
                <td className="py-2">{ORDER_STATUS_LABELS[order.status] ?? order.status}</td>
                <td className="py-2">{formatXof(order.totalXof)}</td>
                <td className="py-2 text-muted">{new Date(order.createdAt).toLocaleDateString('fr-FR')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
