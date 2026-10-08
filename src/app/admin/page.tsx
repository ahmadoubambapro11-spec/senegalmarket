import type { Metadata } from 'next';
import Link from 'next/link';
import { formatXof } from '@/lib/core/money';
import { getAdminDashboardStats } from '@/lib/admin/queries';

export const metadata: Metadata = { title: 'Administration', robots: { index: false } };

export default async function AdminDashboardPage() {
  const stats = await getAdminDashboardStats();

  const cards = [
    { label: 'Acheteurs', value: stats.buyerCount.toString() },
    { label: 'Vendeurs', value: stats.sellerCount.toString() },
    { label: 'Produits', value: stats.productCount.toString() },
    { label: 'Commandes', value: stats.orderCount.toString() },
    { label: 'Chiffre d’affaires total', value: formatXof(stats.totalRevenueXof) },
  ];

  return (
    <div>
      <h1 className="font-display text-2xl font-extrabold">Vue globale</h1>

      <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {cards.map((card) => (
          <div key={card.label} className="rounded-[--radius-card] border border-border bg-surface p-4">
            <p className="text-sm text-muted">{card.label}</p>
            <p className="mt-1 text-xl font-semibold">{card.value}</p>
          </div>
        ))}
      </div>

      {stats.pendingModerationCount > 0 && (
        <Link
          href="/admin/moderation"
          className="mt-6 block rounded-[--radius-card] border border-accent bg-surface p-4 text-sm transition hover:border-accent"
        >
          <span className="font-medium">
            {stats.pendingModerationCount} produit{stats.pendingModerationCount > 1 ? 's' : ''} en attente
            de modération
          </span>
          <span className="ml-2 text-accent">→ Traiter</span>
        </Link>
      )}

      {stats.pendingVerificationCount > 0 && (
        <Link
          href="/admin/utilisateurs?filtre=en_attente"
          className="mt-4 block rounded-[--radius-card] border border-accent bg-surface p-4 text-sm transition hover:border-accent"
        >
          <span className="font-medium">
            {stats.pendingVerificationCount} demande{stats.pendingVerificationCount > 1 ? 's' : ''} de
            vérification vendeur en attente
          </span>
          <span className="ml-2 text-accent">→ Traiter</span>
        </Link>
      )}

      {stats.smsIssueCount > 0 && (
        <Link
          href="/admin/notifications-sms"
          className="mt-4 block rounded-[--radius-card] border border-accent bg-surface p-4 text-sm transition hover:border-accent"
        >
          <span className="font-medium">
            {stats.smsIssueCount} notification{stats.smsIssueCount > 1 ? 's' : ''} SMS en échec ou
            bloquée{stats.smsIssueCount > 1 ? 's' : ''}
          </span>
          <span className="ml-2 text-accent">→ Traiter</span>
        </Link>
      )}
    </div>
  );
}
