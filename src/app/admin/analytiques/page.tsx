import type { Metadata } from 'next';
import { getGlobalStats } from '@/lib/admin/queries';
import { getCategories } from '@/lib/catalog/categories';
import { formatXof } from '@/lib/core/money';

export const metadata: Metadata = { title: 'Statistiques', robots: { index: false } };

const ROLE_LABELS: Record<string, string> = { acheteur: 'Acheteurs', vendeur: 'Vendeurs', admin: 'Admins' };

export default async function AdminStatsPage() {
  const [stats, categories] = await Promise.all([getGlobalStats(), getCategories()]);
  const categoryLabelBySlug = new Map(categories.map((c) => [c.slug, c.label]));

  return (
    <div>
      <h1 className="font-display text-2xl font-extrabold">Statistiques globales</h1>

      <div className="mt-8 rounded-[--radius-card] border border-border bg-surface p-4">
        <p className="text-sm text-muted">Chiffre d’affaires global</p>
        <p className="mt-1 text-xl font-semibold">{formatXof(stats.totalRevenueXof)}</p>
      </div>

      <section className="mt-10">
        <h2 className="font-display text-lg font-bold">Répartition des utilisateurs par rôle</h2>
        <table className="mt-4 w-full max-w-md text-left text-sm">
          <tbody className="divide-y divide-border">
            {stats.roleBreakdown.map((row) => (
              <tr key={row.role}>
                <td className="py-2">{ROLE_LABELS[row.role] ?? row.role}</td>
                <td className="py-2 text-right font-medium">{row.count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="mt-10">
        <h2 className="font-display text-lg font-bold">Produits par catégorie</h2>
        {stats.categoryBreakdown.length === 0 ? (
          <p className="mt-4 text-muted">Aucun produit pour le moment.</p>
        ) : (
          <table className="mt-4 w-full max-w-md text-left text-sm">
            <tbody className="divide-y divide-border">
              {stats.categoryBreakdown.map((row) => (
                <tr key={row.category}>
                  <td className="py-2">{categoryLabelBySlug.get(row.category) ?? row.category}</td>
                  <td className="py-2 text-right font-medium">{row.count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
