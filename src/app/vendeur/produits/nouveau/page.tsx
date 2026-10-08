import type { Metadata } from 'next';
import { getCategories } from '@/lib/catalog/categories';
import { createProductAction } from '@/lib/seller/actions';

export const metadata: Metadata = { title: 'Nouveau produit', robots: { index: false } };

const ATTRIBUTE_SLOTS = 6;

export default async function NewProductPage() {
  const categories = await getCategories();

  return (
    <div>
      <h1 className="font-display text-2xl font-extrabold">Nouveau produit</h1>

      <form action={createProductAction} className="mt-8 grid max-w-2xl gap-6">
        <label className="grid gap-1 text-sm">
          <span className="text-muted">Nom *</span>
          <input
            type="text"
            name="name"
            required
            minLength={3}
            className="rounded-md border border-border bg-surface px-3 py-2"
          />
        </label>

        <label className="grid gap-1 text-sm">
          <span className="text-muted">Catégorie *</span>
          <select name="category" required className="rounded-md border border-border bg-surface px-3 py-2">
            {categories.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.label}
              </option>
            ))}
          </select>
        </label>

        <div className="grid grid-cols-2 gap-4">
          <label className="grid gap-1 text-sm">
            <span className="text-muted">Prix (FCFA) *</span>
            <input
              type="number"
              name="priceXof"
              required
              min={0}
              className="rounded-md border border-border bg-surface px-3 py-2"
            />
          </label>
          <label className="mt-6 flex items-center gap-2 text-sm">
            <input type="checkbox" name="priceNegotiable" className="h-4 w-4" />
            <span>Prix négociable</span>
          </label>
        </div>

        <label className="grid gap-1 text-sm">
          <span className="text-muted">Description * (20 caractères minimum)</span>
          <textarea
            name="description"
            required
            minLength={20}
            rows={5}
            className="rounded-md border border-border bg-surface px-3 py-2"
          />
        </label>

        <label className="grid gap-1 text-sm">
          <span className="text-muted">Politique de retour (facultatif)</span>
          <textarea
            name="returnPolicy"
            maxLength={1000}
            rows={3}
            placeholder="Ex. : retour accepté sous 48h si le produit est défectueux, non ouvert…"
            className="rounded-md border border-border bg-surface px-3 py-2"
          />
          <span className="text-xs text-muted">
            Laissé vide, l&apos;acheteur verra la politique générale de la plateforme.
          </span>
        </label>

        <label className="grid gap-1 text-sm">
          <span className="text-muted">Stock</span>
          <input
            type="number"
            name="stock"
            min={0}
            defaultValue={0}
            className="w-32 rounded-md border border-border bg-surface px-3 py-2"
          />
        </label>

        <label className="grid gap-1 text-sm">
          <span className="text-muted">Images * (au moins une, JPEG/PNG/WebP/AVIF, 5 Mo max chacune)</span>
          <input
            type="file"
            name="images"
            required
            multiple
            accept="image/jpeg,image/png,image/webp,image/avif"
            className="rounded-md border border-border bg-surface px-3 py-2"
          />
        </label>

        <fieldset className="grid gap-2">
          <legend className="text-sm text-muted">Caractéristiques (facultatif)</legend>
          {Array.from({ length: ATTRIBUTE_SLOTS }).map((_, i) => (
            <div key={i} className="grid grid-cols-2 gap-2">
              <input
                type="text"
                name="attribute_label"
                placeholder="Couleur"
                className="rounded-md border border-border bg-surface px-3 py-1.5 text-sm"
              />
              <input
                type="text"
                name="attribute_value"
                placeholder="Bleu"
                className="rounded-md border border-border bg-surface px-3 py-1.5 text-sm"
              />
            </div>
          ))}
        </fieldset>

        <label className="grid gap-1 text-sm">
          <span className="text-muted">Statut</span>
          <select name="status" defaultValue="brouillon" className="w-64 rounded-md border border-border bg-surface px-3 py-2">
            <option value="brouillon">Brouillon (non visible)</option>
            <option value="en_attente_moderation">Soumettre pour publication</option>
          </select>
          <span className="text-xs text-muted">
            Un produit soumis est vérifié par un modérateur avant d&apos;apparaître dans le catalogue public.
          </span>
        </label>

        <button
          type="submit"
          className="mt-2 w-fit rounded-md bg-accent px-6 py-2.5 font-medium text-white transition hover:opacity-90"
        >
          Créer le produit
        </button>
      </form>
    </div>
  );
}
