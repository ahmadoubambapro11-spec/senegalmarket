import type { Metadata } from 'next';
import { createCategoryAction, deleteCategoryAction, updateCategoryAction } from '@/lib/admin/actions';
import { getCategories } from '@/lib/catalog/categories';

export const metadata: Metadata = { title: 'Catégories', robots: { index: false } };

export default async function AdminCategoriesPage() {
  const categories = await getCategories();

  return (
    <div>
      <h1 className="font-display text-2xl font-extrabold">Catégories</h1>
      <p className="mt-1 text-sm text-muted">
        La position pilote l'ordre d'affichage sur le site (accueil, sitemap). Une catégorie
        utilisée par au moins un produit ne peut pas être supprimée.
      </p>

      <ul className="mt-8 divide-y divide-border border-y border-border">
        {categories.map((category) => (
          <li key={category.slug} className="flex flex-wrap items-center gap-3 py-4 text-sm">
            <form action={updateCategoryAction} className="flex flex-wrap items-center gap-2">
              <input type="hidden" name="slug" value={category.slug} />
              <span className="w-32 truncate text-muted">{category.slug}</span>
              <input
                type="text"
                name="label"
                defaultValue={category.label}
                required
                className="rounded-md border border-border bg-surface px-3 py-1.5"
              />
              <input
                type="number"
                name="position"
                defaultValue={category.position}
                min={0}
                className="w-20 rounded-md border border-border bg-surface px-3 py-1.5"
              />
              <button
                type="submit"
                className="rounded-md border border-border px-3 py-1.5 hover:border-accent hover:text-accent"
              >
                Enregistrer
              </button>
            </form>

            <form action={deleteCategoryAction}>
              <input type="hidden" name="slug" value={category.slug} />
              <button type="submit" className="text-muted hover:text-accent">
                Supprimer
              </button>
            </form>
          </li>
        ))}
      </ul>

      <section className="mt-10">
        <h2 className="font-display text-lg font-bold">Nouvelle catégorie</h2>
        <form action={createCategoryAction} className="mt-4 flex flex-wrap items-end gap-3 text-sm">
          <label className="grid gap-1">
            <span className="text-muted">Slug (URL, ex: sport-loisirs)</span>
            <input
              type="text"
              name="slug"
              required
              pattern="[a-z0-9]+(-[a-z0-9]+)*"
              title="Minuscules, chiffres et tirets uniquement"
              placeholder="sport-loisirs"
              className="w-48 rounded-md border border-border bg-surface px-3 py-1.5"
            />
          </label>
          <label className="grid gap-1">
            <span className="text-muted">Libellé</span>
            <input
              type="text"
              name="label"
              required
              placeholder="Sport & Loisirs"
              className="w-48 rounded-md border border-border bg-surface px-3 py-1.5"
            />
          </label>
          <label className="grid gap-1">
            <span className="text-muted">Position</span>
            <input
              type="number"
              name="position"
              min={0}
              defaultValue={categories.length}
              className="w-20 rounded-md border border-border bg-surface px-3 py-1.5"
            />
          </label>
          <button
            type="submit"
            className="rounded-md bg-accent px-4 py-1.5 font-medium text-white transition hover:opacity-90"
          >
            Créer
          </button>
        </form>
      </section>
    </div>
  );
}
