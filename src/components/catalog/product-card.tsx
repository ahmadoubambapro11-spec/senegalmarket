import Image from 'next/image';
import Link from 'next/link';
import type { CatalogProduct } from '@/lib/catalog/queries';
import { formatXof } from '@/lib/core/money';

export function ProductCard({ product }: { product: CatalogProduct }) {
  const image = product.images[0];

  return (
    <Link
      href={`/produits/${product.slug}`}
      className="group block overflow-hidden rounded-[--radius-card] border border-border bg-surface transition hover:border-accent"
    >
      <div className="relative aspect-square overflow-hidden bg-surface-alt">
        {image && (
          <Image
            src={image}
            alt={product.name}
            fill
            sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
            className="object-cover transition group-hover:scale-105"
          />
        )}
        {product.sellerVerified && (
          <span className="absolute left-2 top-2 rounded-full bg-accent-alt px-2 py-0.5 text-xs font-medium text-white">
            ✓ Vérifié
          </span>
        )}
        {product.sellerType === 'particulier' && (
          <span className="absolute right-2 top-2 rounded-full bg-ink/80 px-2 py-0.5 text-xs font-medium text-white">
            Particulier
          </span>
        )}
      </div>
      <div className="p-3">
        <p className="truncate text-sm font-medium">{product.name}</p>
        <p className="mt-1 font-semibold text-accent">
          {formatXof(product.priceXof)}
          {product.priceNegotiable && <span className="ml-1 text-xs text-muted">(négociable)</span>}
        </p>
        <p className="truncate text-xs text-muted">{product.shopName}</p>
        <div className="mt-1 flex items-center justify-between text-xs text-muted">
          <span>
            {product.avgRating !== null
              ? `★ ${product.avgRating.toFixed(1)} (${product.reviewCount})`
              : 'Pas encore noté'}
          </span>
          {product.fastestDeliveryDelay && <span>Livraison {product.fastestDeliveryDelay}</span>}
        </div>
      </div>
    </Link>
  );
}
