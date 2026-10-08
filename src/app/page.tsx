import Link from 'next/link';
import { ProductCard } from '@/components/catalog/product-card';
import { getCategories } from '@/lib/catalog/categories';
import { getPublishedProducts } from '@/lib/catalog/queries';

export const revalidate = 120;

export default async function Home() {
  const [products, categories] = await Promise.all([
    getPublishedProducts({ limit: 24 }),
    getCategories(),
  ]);

  return (
    <main className="mx-auto max-w-6xl px-6 py-12">
      <header>
        <h1 className="font-display text-3xl font-extrabold">
          Achetez et vendez au <span className="text-accent">Sénégal</span>
        </h1>
        <p className="mt-2 text-muted">
          En toute sécurité. Paiement mobile money, livraison dans tout le pays.
        </p>
      </header>

      <nav className="mt-8 flex flex-wrap gap-2" aria-label="Catégories">
        {categories.map((c) => (
          <Link
            key={c.slug}
            href={`/categorie/${c.slug}`}
            className="rounded-full border border-border bg-surface px-4 py-1.5 text-sm transition hover:border-accent hover:text-accent"
          >
            {c.label}
          </Link>
        ))}
        <Link
          href="/occasion"
          className="rounded-full border border-ink bg-ink px-4 py-1.5 text-sm text-white transition hover:opacity-90"
        >
          Seconde main
        </Link>
      </nav>

      <section className="mt-10">
        <h2 className="font-display text-lg font-bold">Derniers produits</h2>
        {products.length === 0 ? (
          <p className="mt-4 text-muted">Aucun produit publié pour le moment.</p>
        ) : (
          <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
