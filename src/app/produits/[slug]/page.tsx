import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { categoryLabel } from '@/lib/catalog/categories';
import { getDeliveryZonesBySeller, getProductBySlug, getProductReviews } from '@/lib/catalog/queries';
import { formatXof } from '@/lib/core/money';
import { addToCartAction } from '@/lib/cart/actions';

export const revalidate = 300;

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) return {};

  const description =
    product.description?.slice(0, 160) ??
    `${product.name} — ${formatXof(product.priceXof)} sur Senegal Market.`;
  const image = product.images[0];

  return {
    title: product.name,
    description,
    alternates: { canonical: `/produits/${product.slug}` },
    openGraph: {
      type: 'website',
      title: product.name,
      description,
      images: image ? [{ url: image }] : undefined,
    },
  };
}

function whatsappLink(rawNumber: string, message: string): string {
  const digits = rawNumber.replace(/[^0-9]/g, '');
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export default async function ProductPage({ params }: Props) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) notFound();

  const [zones, reviews, categoryLabelText] = await Promise.all([
    getDeliveryZonesBySeller(product.sellerId),
    getProductReviews(product.id),
    categoryLabel(product.category),
  ]);

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: product.description ?? undefined,
    image: product.images,
    sku: product.id,
    category: categoryLabelText,
    ...(product.avgRating !== null && {
      aggregateRating: {
        '@type': 'AggregateRating',
        ratingValue: product.avgRating,
        reviewCount: product.reviewCount,
      },
    }),
    offers: {
      '@type': 'Offer',
      priceCurrency: 'XOF',
      price: product.priceXof,
      availability:
        product.stock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      url: `/produits/${product.slug}`,
    },
  };

  const negotiationMessage = `Bonjour, je suis intéressé(e) par « ${product.name} » (${formatXof(product.priceXof)}) sur Senegal Market. Le prix est-il négociable ?`;
  const generalMessage = `Bonjour, j'ai une question sur « ${product.name} » sur Senegal Market.`;

  return (
    <main className="mx-auto max-w-4xl px-6 py-12">
      {/* Données structurées Product : condition d'éligibilité aux résultats enrichis Google. */}
      <script
        type="application/ld+json"
        // eslint-disable-next-line react/no-danger
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <Link
        href={`/categorie/${product.category}`}
        className="text-sm text-muted hover:text-accent"
      >
        ← {categoryLabelText}
      </Link>

      <div className="mt-4 grid gap-8 sm:grid-cols-2">
        <div className="grid gap-2">
          <div className="relative aspect-square overflow-hidden rounded-[--radius-card] bg-surface-alt">
            {product.images[0] && (
              <Image
                src={product.images[0]}
                alt={product.name}
                fill
                sizes="(min-width: 640px) 50vw, 100vw"
                priority
                className="object-cover"
              />
            )}
          </div>
          {product.images.length > 1 && (
            <div className="grid grid-cols-4 gap-2">
              {product.images.slice(1).map((url) => (
                <div
                  key={url}
                  className="relative aspect-square overflow-hidden rounded-[--radius-card] bg-surface-alt"
                >
                  <Image src={url} alt={product.name} fill sizes="120px" className="object-cover" />
                </div>
              ))}
            </div>
          )}
        </div>

        <div>
          <h1 className="font-display text-2xl font-extrabold">{product.name}</h1>

          <p className="mt-1 text-sm text-muted">
            {product.avgRating !== null
              ? `★ ${product.avgRating.toFixed(1)} (${product.reviewCount} avis)`
              : 'Pas encore noté'}
          </p>

          <p className="mt-2 text-2xl font-semibold text-accent">
            {formatXof(product.priceXof)}
            {product.priceNegotiable && <span className="ml-2 text-sm text-muted">(négociable)</span>}
          </p>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-muted">
            Vendu par {product.shopName}
            {product.sellerVerified && (
              <span
                title="Vendeur Vérifié"
                className="rounded-full bg-accent-alt px-2 py-0.5 text-xs font-medium text-white"
              >
                ✓ Vérifié
              </span>
            )}
            {product.sellerType === 'particulier' && (
              <span
                title="Vendeur particulier"
                className="rounded-full bg-ink/80 px-2 py-0.5 text-xs font-medium text-white"
              >
                Particulier
              </span>
            )}
          </p>
          <p className="mt-1 text-sm text-muted">
            {product.stock > 0 ? `${product.stock} en stock` : 'Rupture de stock'}
          </p>

          {product.stock > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <form action={addToCartAction} className="flex items-center gap-3">
                <input type="hidden" name="productId" value={product.id} />
                <input
                  type="number"
                  name="qty"
                  defaultValue={1}
                  min={1}
                  max={product.stock}
                  className="w-20 rounded-md border border-border bg-surface px-3 py-2 text-sm"
                />
                <button
                  type="submit"
                  className="rounded-md bg-accent px-5 py-2 font-medium text-white transition hover:opacity-90"
                >
                  Ajouter au panier
                </button>
              </form>

              {product.priceNegotiable && product.sellerWhatsapp && (
                <a
                  href={whatsappLink(product.sellerWhatsapp, negotiationMessage)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-md border border-[#25D366] px-5 py-2 font-medium text-[#25D366] transition hover:bg-[#25D366] hover:text-white"
                >
                  Négocier le prix sur WhatsApp
                </a>
              )}
            </div>
          )}

          {product.description && (
            <p className="mt-6 whitespace-pre-line text-sm leading-relaxed">
              {product.description}
            </p>
          )}

          {product.attributes.length > 0 && (
            <dl className="mt-6 space-y-1 border-t border-border pt-4 text-sm">
              {product.attributes.map((attr) => (
                <div key={attr.label} className="flex justify-between gap-4">
                  <dt className="text-muted">{attr.label}</dt>
                  <dd>{attr.value}</dd>
                </div>
              ))}
            </dl>
          )}

          {zones.length > 0 && (
            <div className="mt-6 border-t border-border pt-4">
              <h2 className="text-sm font-semibold">Zones de livraison</h2>
              <dl className="mt-2 space-y-1 text-sm">
                {zones.map((zone) => (
                  <div key={zone.id} className="flex justify-between gap-4">
                    <dt className="text-muted">
                      {zone.zone} · {zone.delay}
                    </dt>
                    <dd>{formatXof(zone.priceXof)}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}

          <div className="mt-6 border-t border-border pt-4">
            <h2 className="text-sm font-semibold">Politique de retour</h2>
            <p className="mt-2 whitespace-pre-line text-sm text-muted">
              {product.returnPolicy ||
                'Ce vendeur n\'a pas précisé de politique spécifique — un remboursement peut être demandé depuis votre commande en cas de problème, la demande est ensuite examinée par le vendeur ou la plateforme.'}
            </p>
          </div>

          {(product.sellerWhatsapp || product.sellerPhone) && (
            <div className="mt-6 border-t border-border pt-4">
              <h2 className="text-sm font-semibold">Contacter le vendeur</h2>
              <div className="mt-2 flex flex-wrap gap-3 text-sm">
                {product.sellerWhatsapp && (
                  <a
                    href={whatsappLink(product.sellerWhatsapp, generalMessage)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-md border border-border px-4 py-2 hover:border-accent hover:text-accent"
                  >
                    WhatsApp
                  </a>
                )}
                {product.sellerPhone && (
                  <a
                    href={`tel:${product.sellerPhone}`}
                    className="rounded-md border border-border px-4 py-2 hover:border-accent hover:text-accent"
                  >
                    {product.sellerPhone}
                  </a>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      <section className="mt-12 border-t border-border pt-8">
        <h2 className="font-display text-lg font-bold">
          Avis clients {product.reviewCount > 0 && `(${product.reviewCount})`}
        </h2>

        {reviews.length === 0 ? (
          <p className="mt-4 text-sm text-muted">
            Aucun avis pour le moment — un avis nécessite un achat livré.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-border">
            {reviews.map((review) => (
              <li key={review.id} className="py-4">
                <div className="flex items-center justify-between">
                  <span className="font-medium">{review.authorName}</span>
                  <span className="text-sm text-accent">
                    {'★'.repeat(review.rating)}
                    {'☆'.repeat(5 - review.rating)}
                  </span>
                </div>
                <p className="mt-1 text-xs text-muted">
                  {new Date(review.createdAt).toLocaleDateString('fr-FR')}
                </p>
                {review.body && <p className="mt-2 text-sm">{review.body}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
