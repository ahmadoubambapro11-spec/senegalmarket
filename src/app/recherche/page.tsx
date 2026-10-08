import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { ProductCard } from '@/components/catalog/product-card';
import { SortSelect } from '@/components/catalog/sort-select';
import { categoryLabel, isCategorySlug } from '@/lib/catalog/categories';
import { parseSortParam } from '@/lib/catalog/filters';
import { searchProducts } from '@/lib/catalog/queries';
import { checkRateLimit } from '@/lib/rate-limit';

async function clientIp(): Promise<string> {
  const h = await headers();
  return h.get('x-forwarded-for')?.split(',')[0]?.trim() || h.get('x-real-ip') || 'unknown';
}

// Pages de résultats : contenu dépendant de la requête, sans intérêt SEO
// propre (duplication des fiches produit déjà indexées individuellement).
export const metadata: Metadata = {
  title: 'Recherche',
  robots: { index: false, follow: true },
};

type Props = { searchParams: Promise<{ q?: string; categorie?: string; tri?: string }> };

export default async function SearchPage({ searchParams }: Props) {
  const { q = '', categorie, tri } = await searchParams;
  const trimmed = q.trim();
  const category = categorie && (await isCategorySlug(categorie)) ? categorie : undefined;
  const categoryLabelText = category ? await categoryLabel(category) : null;
  const sort = parseSortParam(tri);

  const ip = await clientIp();
  const withinLimit = trimmed ? await checkRateLimit(`recherche:${ip}`, 30) : true;
  const products = trimmed && withinLimit ? await searchProducts(trimmed, { category, sort }) : [];

  return (
    <main className="mx-auto max-w-6xl px-6 py-12">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold">
            {trimmed ? `Résultats pour « ${trimmed} »` : 'Recherche'}
          </h1>
          {categoryLabelText && <p className="mt-1 text-sm text-muted">Filtré par {categoryLabelText}</p>}
        </div>
        {trimmed && products.length > 0 && (
          <SortSelect sort={sort} hiddenFields={{ q, categorie }} defaultLabel="Pertinence" />
        )}
      </div>

      {!trimmed ? (
        <p className="mt-8 text-muted">Entrez un mot-clé dans la barre de recherche ci-dessus.</p>
      ) : !withinLimit ? (
        <p className="mt-8 text-muted">Trop de recherches en peu de temps — réessayez dans une minute.</p>
      ) : products.length === 0 ? (
        <p className="mt-8 text-muted">Aucun résultat pour « {trimmed} ».</p>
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
