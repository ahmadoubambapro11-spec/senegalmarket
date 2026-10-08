import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ProductCard } from '@/components/catalog/product-card';
import { PriceFilterForm } from '@/components/catalog/price-filter-form';
import { SortSelect } from '@/components/catalog/sort-select';
import { categoryLabel, getCategories, isCategorySlug } from '@/lib/catalog/categories';
import { parsePriceParam, parseSortParam } from '@/lib/catalog/filters';
import { getPublishedProducts } from '@/lib/catalog/queries';

export const revalidate = 120;

type Props = {
  params: Promise<{ category: string }>;
  searchParams: Promise<{ prix_min?: string; prix_max?: string; tri?: string }>;
};

export async function generateStaticParams() {
  const categories = await getCategories();
  return categories.map((c) => ({ category: c.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { category } = await params;
  if (!(await isCategorySlug(category))) return {};

  const label = await categoryLabel(category);
  return {
    title: label,
    description: `${label} au meilleur prix, livré partout au Sénégal.`,
    alternates: { canonical: `/categorie/${category}` },
  };
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const { category } = await params;
  if (!(await isCategorySlug(category))) notFound();

  const { prix_min, prix_max, tri } = await searchParams;
  const minPriceXof = parsePriceParam(prix_min);
  const maxPriceXof = parsePriceParam(prix_max);
  const sort = parseSortParam(tri);

  const [products, label] = await Promise.all([
    getPublishedProducts({ category, minPriceXof, maxPriceXof, sort }),
    categoryLabel(category),
  ]);

  return (
    <main className="mx-auto max-w-6xl px-6 py-12">
      <h1 className="font-display text-2xl font-extrabold">{label}</h1>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <PriceFilterForm minPriceXof={prix_min} maxPriceXof={prix_max} sort={tri} />
        <SortSelect sort={sort} hiddenFields={{ prix_min, prix_max }} />
      </div>

      {products.length === 0 ? (
        <p className="mt-8 text-muted">Aucun produit ne correspond à ces critères.</p>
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
