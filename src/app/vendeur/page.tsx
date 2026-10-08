import type { Metadata } from 'next';
import Link from 'next/link';
import { requireSeller } from '@/lib/auth-guards';
import { formatXof } from '@/lib/core/money';
import { ORDER_STATUS_LABELS } from '@/lib/orders/queries';
import { getSellerDashboardStats } from '@/lib/seller/queries';

export const metadata: Metadata = { title: 'Tableau de bord', robots: { index: false } };

export default async function SellerDashboardPage() {
  const session = await requireSeller();
  const stats = await getSellerDashboardStats(session.user.id);

  const cards = [
    { label: 'Produits publiés', value: `${stats.publishedCount} / ${stats.productCount}` },
    { label: 'Vues cumulées', value: stats.totalViews.toLocaleString('fr-FR') },
    { label: 'Commandes en attente', value: stats.pendingOrders.toString() },
    { label: 'CA brut', value: formatXof(stats.revenueXof) },
    { label: 'CA net (hors commission)', value: formatXof(stats.netRevenueXof) },
    {
      label: 'Note moyenne',
      value:
        stats.averageRating === null
          ? '—'
          : `${stats.averageRating.toFixed(1)} / 5 (${stats.reviewCount})`,
    },
  ];

  return (
    <div>
      <h1 className="font-display text-2xl font-extrabold">
        Tableau de bord — {session.user.name}
      </h1>

      <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        {cards.map((card) => (
          <div key={card.label} className="rounded-[--radius-card] border border-border bg-surface p-4">
            <p className="text-sm text-muted">{card.label}</p>
            <p className="mt-1 text-xl font-semibold">{card.value}</p>
          </div>
        ))}
      </div>

      {stats.lowStockCount > 0 && (
        <Link
          href="/vendeur/produits"
          className="mt-6 block rounded-[--radius-card] border border-accent bg-surface p-4 text-sm transition"
        >
          <span className="font-medium">
            {stats.lowStockCount} produit{stats.lowStockCount > 1 ? 's' : ''} en stock bas
          </span>
          <span className="ml-2 text-accent">→ Voir mes produits</span>
        </Link>
      )}

      <section className="mt-10">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold">Dernières commandes</h2>
          <Link href="/vendeur/commandes" className="text-sm hover:text-accent">
            Voir tout
          </Link>
        </div>

        {stats.recentOrders.length === 0 ? (
          <p className="mt-4 text-muted">Aucune commande pour le moment.</p>
        ) : (
          <ul className="mt-4 divide-y divide-border border-y border-border">
            {stats.recentOrders.map((order) => (
              <li key={order.id} className="flex items-center justify-between gap-4 py-3 text-sm">
                <div>
                  <p className="font-medium">{order.reference}</p>
                  <p className="text-muted">{order.buyerName} · {order.itemsSummary}</p>
                </div>
                <div className="text-right">
                  <p>{formatXof(order.totalXof)}</p>
                  <p className="text-muted">{ORDER_STATUS_LABELS[order.status] ?? order.status}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
