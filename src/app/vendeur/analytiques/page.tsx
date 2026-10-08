import type { Metadata } from 'next';
import { requireSeller } from '@/lib/auth-guards';
import { getCategories } from '@/lib/catalog/categories';
import { formatXof } from '@/lib/core/money';
import { getSellerCategoryRevenue, getSellerProductAnalytics } from '@/lib/seller/queries';

export const metadata: Metadata = { title: 'Analytiques', robots: { index: false } };

export default async function SellerAnalyticsPage() {
  const session = await requireSeller();
  const [products, categoryRevenue, allCategories] = await Promise.all([
    getSellerProductAnalytics(session.user.id),
    getSellerCategoryRevenue(session.user.id),
    getCategories(),
  ]);
  const categoryLabelBySlug = new Map(allCategories.map((c) => [c.slug, c.label]));

  const totalViews = products.reduce((sum, r) => sum + r.views, 0);
  const totalUnits = products.reduce((sum, r) => sum + r.unitsSold, 0);
  const totalRevenue = products.reduce((sum, r) => sum + r.revenueXof, 0);

  const topByOrders = [...products].sort((a, b) => b.orderCount - a.orderCount).slice(0, 10);
  const topByViews = [...products].sort((a, b) => b.views - a.views).slice(0, 10);

  return (
    <div>
      <h1 className="font-display text-2xl font-extrabold">Analytiques</h1>

      <div className="mt-8 grid grid-cols-3 gap-4">
        <div className="rounded-[--radius-card] border border-border bg-surface p-4">
          <p className="text-sm text-muted">Vues totales</p>
          <p className="mt-1 text-xl font-semibold">{totalViews.toLocaleString('fr-FR')}</p>
        </div>
        <div className="rounded-[--radius-card] border border-border bg-surface p-4">
          <p className="text-sm text-muted">Unités vendues</p>
          <p className="mt-1 text-xl font-semibold">{totalUnits.toLocaleString('fr-FR')}</p>
        </div>
        <div className="rounded-[--radius-card] border border-border bg-surface p-4">
          <p className="text-sm text-muted">Chiffre d’affaires</p>
          <p className="mt-1 text-xl font-semibold">{formatXof(totalRevenue)}</p>
        </div>
      </div>

      {products.length === 0 ? (
        <p className="mt-10 text-muted">Aucun produit pour le moment.</p>
      ) : (
        <>
          <section className="mt-10">
            <h2 className="font-display text-lg font-bold">Top produits par commandes</h2>
            <table className="mt-4 w-full text-left text-sm">
              <thead>
                <tr className="border-b border-border text-muted">
                  <th className="py-2 font-medium">Produit</th>
                  <th className="py-2 font-medium">Commandes</th>
                  <th className="py-2 font-medium">Unités vendues</th>
                  <th className="py-2 font-medium">Chiffre d’affaires</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {topByOrders.map((row) => (
                  <tr key={row.id}>
                    <td className="py-2">{row.name}</td>
                    <td className="py-2">{row.orderCount}</td>
                    <td className="py-2">{row.unitsSold}</td>
                    <td className="py-2">{formatXof(row.revenueXof)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <section className="mt-10">
            <h2 className="font-display text-lg font-bold">Chiffre d’affaires par catégorie</h2>
            {categoryRevenue.every((c) => c.revenueXof === 0) ? (
              <p className="mt-4 text-muted">Aucune vente confirmée pour le moment.</p>
            ) : (
              <table className="mt-4 w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-muted">
                    <th className="py-2 font-medium">Catégorie</th>
                    <th className="py-2 font-medium">Unités vendues</th>
                    <th className="py-2 font-medium">Chiffre d’affaires</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {categoryRevenue.map((row) => (
                    <tr key={row.category}>
                      <td className="py-2">{categoryLabelBySlug.get(row.category) ?? row.category}</td>
                      <td className="py-2">{row.unitsSold}</td>
                      <td className="py-2">{formatXof(row.revenueXof)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          <section className="mt-10">
            <h2 className="font-display text-lg font-bold">Vues par produit</h2>
            <table className="mt-4 w-full text-left text-sm">
              <thead>
                <tr className="border-b border-border text-muted">
                  <th className="py-2 font-medium">Produit</th>
                  <th className="py-2 font-medium">Vues</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {topByViews.map((row) => (
                  <tr key={row.id}>
                    <td className="py-2">{row.name}</td>
                    <td className="py-2">{row.views}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </>
      )}

      <p className="mt-8 text-xs text-muted">
        Le chiffre d’affaires ci-dessus compte les commandes dès leur confirmation (paiement
        réussi), sans distinguer les commandes annulées après coup — à affiner en phase 5 avec la
        comptabilité des reversements.
      </p>
    </div>
  );
}
