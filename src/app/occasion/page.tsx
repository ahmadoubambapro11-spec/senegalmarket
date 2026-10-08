import type { Metadata } from 'next';
import { ProductCard } from '@/components/catalog/product-card';
import { PriceFilterForm } from '@/components/catalog/price-filter-form';
import { SortSelect } from '@/components/catalog/sort-select';
import { parsePriceParam, parseSortParam } from '@/lib/catalog/filters';
import { getPublishedProducts } from '@/lib/catalog/queries';

export const revalidate = 120;

export const metadata: Metadata = {
  title: 'Seconde main — articles de particuliers',
  description: 'Achetez et vendez des articles d\'occasion entre particuliers, livrés partout au Sénégal.',
  alternates: { canonical: '/occasion' },
};

type Props = { searchParams: Promise<{ prix_min?: string; prix_max?: string; tri?: string }> };

export default async function SecondHandPage({ searchParams }: Props) {
  const { prix_min, prix_max, tri } = await searchParams;
  const minPriceXof = parsePriceParam(prix_min);
  const maxPriceXof = parsePriceParam(prix_max);
  const sort = parseSortParam(tri);

  const products = await getPublishedProducts({
    sellerType: 'particulier',
    minPriceXof,
    maxPriceXof,
    sort,
  });

  return (
    <main className="mx-auto max-w-6xl px-6 py-12">
      <h1 className="font-display text-2xl font-extrabold">Seconde main</h1>
      <p className="mt-1 text-sm text-muted">
        Des articles vendus directement par des particuliers — pas de boutique, pas d'intermédiaire.
      </p>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <PriceFilterForm minPriceXof={prix_min} maxPriceXof={prix_max} sort={tri} />
        <SortSelect sort={sort} hiddenFields={{ prix_min, prix_max }} />
      </div>

      {products.length === 0 ? (
        <p className="mt-8 text-muted">Aucun article de particulier ne correspond à ces critères.</p>
      ) : (
        <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {products.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </main>
  );
}
