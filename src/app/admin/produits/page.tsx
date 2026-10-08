import type { Metadata } from 'next';
import { adminDeleteProductAction } from '@/lib/admin/actions';
import { getAllProducts } from '@/lib/admin/queries';
import { getCategories } from '@/lib/catalog/categories';
import { formatXof } from '@/lib/core/money';

export const metadata: Metadata = { title: 'Produits', robots: { index: false } };

const PRODUCT_STATUS_LABELS: Record<string, string> = {
  brouillon: 'Brouillon',
  en_attente_moderation: 'En attente de modération',
  publie: 'Publié',
  rejete: 'Rejeté',
  archive: 'Archivé',
};

export default async function AdminProductsPage() {
  const [products, categories] = await Promise.all([getAllProducts(), getCategories()]);
  const categoryLabelBySlug = new Map(categories.map((c) => [c.slug, c.label]));

  return (
    <div>
      <h1 className="font-display text-2xl font-extrabold">Produits ({products.length})</h1>

      {products.length === 0 ? (
        <p className="mt-8 text-muted">Aucun produit sur la plateforme.</p>
      ) : (
        <table className="mt-8 w-full text-left text-sm">
          <thead>
            <tr className="border-b border-border text-muted">
              <th className="py-2 font-medium">Produit</th>
              <th className="py-2 font-medium">Boutique</th>
              <th className="py-2 font-medium">Catégorie</th>
              <th className="py-2 font-medium">Prix</th>
              <th className="py-2 font-medium">Stock</th>
              <th className="py-2 font-medium">Statut</th>
              <th className="py-2 font-medium" />
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {products.map((product) => (
              <tr key={product.id}>
                <td className="py-2">{product.name}</td>
                <td className="py-2 text-muted">{product.shopName}</td>
                <td className="py-2 text-muted">
                  {categoryLabelBySlug.get(product.category) ?? product.category}
                </td>
                <td className="py-2">{formatXof(product.priceXof)}</td>
                <td className="py-2">{product.stock}</td>
                <td className="py-2 text-muted">{PRODUCT_STATUS_LABELS[product.status] ?? product.status}</td>
                <td className="py-2 text-right">
                  <form action={adminDeleteProductAction}>
                    <input type="hidden" name="productId" value={product.id} />
                    <button type="submit" className="text-muted hover:text-accent">
                      Supprimer
                    </button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
