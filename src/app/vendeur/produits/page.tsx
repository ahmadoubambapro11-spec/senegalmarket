import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { requireSeller } from '@/lib/auth-guards';
import { formatXof } from '@/lib/core/money';
import { addDeliveryZoneAction, deleteProductAction, removeDeliveryZoneAction } from '@/lib/seller/actions';
import { getSellerDeliveryZones, getSellerProducts, LOW_STOCK_THRESHOLD } from '@/lib/seller/queries';

export const metadata: Metadata = { title: 'Mes produits', robots: { index: false } };

const PRODUCT_STATUS_LABELS: Record<string, string> = {
  brouillon: 'Brouillon',
  en_attente_moderation: 'En attente de modération',
  publie: 'Publié',
  rejete: 'Rejeté',
  archive: 'Archivé',
};

export default async function SellerProductsPage() {
  const session = await requireSeller();
  const [products, zones] = await Promise.all([
    getSellerProducts(session.user.id),
    getSellerDeliveryZones(session.user.id),
  ]);

  return (
    <div>
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl font-extrabold">Mes produits</h1>
        <Link
          href="/vendeur/produits/nouveau"
          className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-white transition hover:opacity-90"
        >
          Nouveau produit
        </Link>
      </div>

      {products.length === 0 ? (
        <p className="mt-8 text-muted">Aucun produit pour le moment.</p>
      ) : (
        <ul className="mt-8 divide-y divide-border border-y border-border">
          {products.map((product) => (
            <li key={product.id} className="flex items-center gap-4 py-4">
              <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-[--radius-card] bg-surface-alt">
                {product.image && (
                  <Image src={product.image} alt={product.name} fill sizes="64px" className="object-cover" />
                )}
              </div>

              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{product.name}</p>
                <p className="text-sm text-muted">
                  {formatXof(product.priceXof)}
                  {product.priceNegotiable && ' · négociable'} · {product.stock} en stock ·{' '}
                  {product.views} vues
                </p>
              </div>

              {product.status === 'publie' && product.stock <= LOW_STOCK_THRESHOLD && (
                <span className="shrink-0 rounded-full bg-accent px-3 py-1 text-xs font-medium text-white">
                  {product.stock === 0 ? 'Rupture' : 'Stock bas'}
                </span>
              )}

              <span className="shrink-0 rounded-full border border-border px-3 py-1 text-xs text-muted">
                {PRODUCT_STATUS_LABELS[product.status] ?? product.status}
              </span>

              <Link
                href={`/vendeur/produits/${product.id}/modifier`}
                className="shrink-0 text-sm hover:text-accent"
              >
                Modifier
              </Link>

              <form action={deleteProductAction}>
                <input type="hidden" name="productId" value={product.id} />
                <button type="submit" className="shrink-0 text-sm text-muted hover:text-accent">
                  Supprimer
                </button>
              </form>
            </li>
          ))}
        </ul>
      )}

      <section className="mt-12">
        <h2 className="font-display text-lg font-bold">Zones de livraison</h2>
        <p className="mt-1 text-sm text-muted">
          Communes à tous vos produits — définies une seule fois, pas par fiche produit.
        </p>

        {zones.length > 0 && (
          <ul className="mt-4 divide-y divide-border border-y border-border">
            {zones.map((zone) => (
              <li key={zone.id} className="flex items-center justify-between gap-4 py-3 text-sm">
                <span>
                  {zone.zone} — {formatXof(zone.priceXof)} ({zone.delay})
                </span>
                <form action={removeDeliveryZoneAction}>
                  <input type="hidden" name="zoneId" value={zone.id} />
                  <button type="submit" className="text-muted hover:text-accent">
                    Retirer
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}

        <form action={addDeliveryZoneAction} className="mt-4 flex flex-wrap items-end gap-3 text-sm">
          <label className="grid gap-1">
            <span className="text-muted">Zone</span>
            <input
              type="text"
              name="zone"
              required
              placeholder="Dakar"
              className="rounded-md border border-border bg-surface px-3 py-1.5"
            />
          </label>
          <label className="grid gap-1">
            <span className="text-muted">Frais (FCFA)</span>
            <input
              type="number"
              name="priceXof"
              required
              min={0}
              className="w-32 rounded-md border border-border bg-surface px-3 py-1.5"
            />
          </label>
          <label className="grid gap-1">
            <span className="text-muted">Délai</span>
            <input
              type="text"
              name="delay"
              required
              placeholder="24-48h"
              className="w-32 rounded-md border border-border bg-surface px-3 py-1.5"
            />
          </label>
          <button
            type="submit"
            className="rounded-md border border-border px-4 py-1.5 hover:border-accent hover:text-accent"
          >
            Ajouter / mettre à jour
          </button>
        </form>
      </section>
    </div>
  );
}
