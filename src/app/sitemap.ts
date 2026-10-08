import type { MetadataRoute } from 'next';
import { getCategories } from '@/lib/catalog/categories';
import { getPublishedProducts } from '@/lib/catalog/queries';

const baseUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [products, categories] = await Promise.all([
    getPublishedProducts({ limit: 5000 }),
    getCategories(),
  ]);

  return [
    { url: baseUrl, changeFrequency: 'daily', priority: 1 },
    { url: `${baseUrl}/occasion`, changeFrequency: 'daily', priority: 0.7 },
    ...categories.map(
      (c): MetadataRoute.Sitemap[number] => ({
        url: `${baseUrl}/categorie/${c.slug}`,
        changeFrequency: 'daily',
        priority: 0.7,
      }),
    ),
    ...products.map(
      (p): MetadataRoute.Sitemap[number] => ({
        url: `${baseUrl}/produits/${p.slug}`,
        lastModified: p.createdAt,
        changeFrequency: 'weekly',
        priority: 0.5,
      }),
    ),
  ];
}
