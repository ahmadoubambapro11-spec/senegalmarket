import { cache } from 'react';
import { asc } from 'drizzle-orm';
import { db, schema } from '@/lib/db';

/**
 * Administrable depuis `/admin/categories` (table `category` en base) —
 * plus une liste codée en dur. `cache()` déduplique les lectures répétées
 * dans une même requête (plusieurs composants en ont souvent besoin).
 */
export interface CategoryRow {
  slug: string;
  label: string;
  position: number;
}

export const getCategories = cache(async (): Promise<CategoryRow[]> => {
  return db
    .select({ slug: schema.category.slug, label: schema.category.label, position: schema.category.position })
    .from(schema.category)
    .orderBy(asc(schema.category.position));
});

export async function isCategorySlug(value: string): Promise<boolean> {
  const categories = await getCategories();
  return categories.some((c) => c.slug === value);
}

export async function categoryLabel(slug: string): Promise<string> {
  const categories = await getCategories();
  return categories.find((c) => c.slug === slug)?.label ?? slug;
}
