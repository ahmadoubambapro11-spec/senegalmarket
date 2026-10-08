import type { Metadata } from 'next';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import { requireSeller } from '@/lib/auth-guards';
import { getCategories } from '@/lib/catalog/categories';
import {
  archiveProductAction,
  removeProductImageAction,
  republishProductAction,
  submitForModerationAction,
  updateProductAction,
} from '@/lib/seller/actions';
import { getSellerProductById } from '@/lib/seller/queries';

export const metadata: Metadata = { title: 'Modifier le produit', robots: { index: false } };

const ATTRIBUTE_SLOTS = 6;

const STATUS_LABELS: Record<string, string> = {
  brouillon: 'Brouillon',
  en_attente_moderation: 'En attente de modération',
  publie: 'Publié',
  rejete: 'Rejeté',
  archive: 'Archivé',
};

type Props = { params: Promise<{ id: string }> };

export default async function EditProductPage({ params }: Props) {
  const session = await requireSeller();
  const { id } = await params;
  const [product, categories] = await Promise.all([
    getSellerProductById(session.user.id, id),
    getCategories(),
  ]);
  if (!product) notFound();

  const attributeSlots = Array.from({ length: ATTRIBUTE_SLOTS }).map(
    (_, i) => product.attributes[i] ?? { label: '', value: '' },
  );

  return (
    <div>
      <h1 className="font-display text-2xl font-extrabold">Modifier « {product.name} »</h1>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <span className="rounded-full border border-border px-3 py-1 text-xs text-muted">
          {STATUS_LABELS[product.status] ?? product.status}
        </span>

        {product.status === 'brouillon' && (
          <form action={submitForModerationAction}>
            <input type="hidden" name="productId" value={product.id} />
            <button type="submit" className="text-sm text-accent hover:underline">
              Soumettre pour publication
            </button>
          </form>
        )}

        {product.status === 'rejete' && (
          <form action={submitForModerationAction}>
            <input type="hidden" name="productId" value={product.id} />
            <button type="submit" className="text-sm text-accent hover:underline">
              Corriger et resoumettre
            </button>
          </form>
        )}

        {product.status === 'publie' && (
          <form action={archiveProductAction}>
            <input type="hidden" name="productId" value={product.id} />
            <button type="submit" className="text-sm text-muted hover:text-accent">
              Retirer de la vente
            </button>
          </form>
        )}

        {product.status === 'archive' && (
          <form action={republishProductAction}>
            <input type="hidden" name="productId" value={product.id} />
            <button type="submit" className="text-sm text-accent hover:underline">
              Republier
            </button>
          </form>
        )}
      </div>

      {product.status === 'rejete' && product.moderationNote && (
        <p className="mt-3 max-w-2xl rounded-md border border-accent/30 bg-accent/5 px-4 py-3 text-sm">
          <strong className="font-medium">Motif du rejet :</strong> {product.moderationNote}
        </p>
      )}

      {product.status === 'en_attente_moderation' && (
        <p className="mt-3 text-sm text-muted">
          En cours de vérification par un modérateur — modifiable, mais pas encore visible dans le catalogue.
        </p>
      )}

      {product.images.length > 0 && (
        <div className="mt-6 flex flex-wrap gap-3">
          {product.images.map((image) => (
            <div key={image.id} className="grid gap-1">
              <div className="relative h-24 w-24 overflow-hidden rounded-[--radius-card] bg-surface-alt">
                <Image src={image.url} alt="" fill sizes="96px" className="object-cover" />
              </div>
              <form action={removeProductImageAction}>
                <input type="hidden" name="imageId" value={image.id} />
                <input type="hidden" name="productId" value={product.id} />
                <button type="submit" className="text-xs text-muted hover:text-accent">
                  Retirer
                </button>
              </form>
            </div>
          ))}
        </div>
      )}

      <form action={updateProductAction} className="mt-8 grid max-w-2xl gap-6">
        <input type="hidden" name="productId" value={product.id} />

        <label className="grid gap-1 text-sm">
          <span className="text-muted">Nom *</span>
          <input
            type="text"
            name="name"
            required
            minLength={3}
            defaultValue={product.name}
            className="rounded-md border border-border bg-surface px-3 py-2"
          />
        </label>

        <label className="grid gap-1 text-sm">
          <span className="text-muted">Catégorie *</span>
          <select
            name="category"
            required
            defaultValue={product.category}
            className="rounded-md border border-border bg-surface px-3 py-2"
          >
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
              defaultValue={product.priceXof}
              className="rounded-md border border-border bg-surface px-3 py-2"
            />
          </label>
          <label className="mt-6 flex items-center gap-2 text-sm">
            <input type="checkbox" name="priceNegotiable" defaultChecked={product.priceNegotiable} className="h-4 w-4" />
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
            defaultValue={product.description}
            className="rounded-md border border-border bg-surface px-3 py-2"
          />
        </label>

        <label className="grid gap-1 text-sm">
          <span className="text-muted">Politique de retour (facultatif)</span>
          <textarea
            name="returnPolicy"
            maxLength={1000}
            rows={3}
            defaultValue={product.returnPolicy ?? ''}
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
            defaultValue={product.stock}
            className="w-32 rounded-md border border-border bg-surface px-3 py-2"
          />
        </label>

        <label className="grid gap-1 text-sm">
          <span className="text-muted">Ajouter des images (JPEG/PNG/WebP/AVIF, 5 Mo max chacune)</span>
          <input
            type="file"
            name="images"
            multiple
            accept="image/jpeg,image/png,image/webp,image/avif"
            className="rounded-md border border-border bg-surface px-3 py-2"
          />
        </label>

        <fieldset className="grid gap-2">
          <legend className="text-sm text-muted">Caractéristiques (facultatif)</legend>
          {attributeSlots.map((attr, i) => (
            <div key={i} className="grid grid-cols-2 gap-2">
              <input
                type="text"
                name="attribute_label"
                placeholder="Couleur"
                defaultValue={attr.label}
                className="rounded-md border border-border bg-surface px-3 py-1.5 text-sm"
              />
              <input
                type="text"
                name="attribute_value"
                placeholder="Bleu"
                defaultValue={attr.value}
                className="rounded-md border border-border bg-surface px-3 py-1.5 text-sm"
              />
            </div>
          ))}
        </fieldset>

        <button
          type="submit"
          className="mt-2 w-fit rounded-md bg-accent px-6 py-2.5 font-medium text-white transition hover:opacity-90"
        >
          Enregistrer
        </button>
      </form>
    </div>
  );
}
