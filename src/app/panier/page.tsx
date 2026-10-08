import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { removeFromCartAction, updateCartLineAction } from '@/lib/cart/actions';
import { getCart } from '@/lib/cart/cart';
import { getProductsByIds } from '@/lib/catalog/queries';
import { formatXof } from '@/lib/core/money';

export const metadata: Metadata = { title: 'Panier', robots: { index: false } };

export default async function CartPage() {
  const cart = await getCart();
  const products = await getProductsByIds(cart.map((line) => line.productId));
  const productById = new Map(products.map((p) => [p.id, p]));

  const lines = cart
    .map((line) => {
      const product = productById.get(line.productId);
      if (!product) return null;
      return { product, qty: line.qty };
    })
    .filter((line) => line !== null);

  const total = lines.reduce((sum, line) => sum + line.product.priceXof * line.qty, 0);

  return (
    <main className="mx-auto max-w-3xl px-6 py-12">
      <h1 className="font-display text-2xl font-extrabold">Panier</h1>

      {lines.length === 0 ? (
        <p className="mt-8 text-muted">
          Votre panier est vide.{' '}
          <Link href="/" className="underline hover:text-accent">
            Continuer vos achats
          </Link>
          .
        </p>
      ) : (
        <>
          <ul className="mt-8 divide-y divide-border border-y border-border">
            {lines.map(({ product, qty }) => (
              <li key={product.id} className="flex items-center gap-4 py-4">
                <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-[--radius-card] bg-surface-alt">
                  {product.images[0] && (
                    <Image src={product.images[0]} alt={product.name} fill sizes="80px" className="object-cover" />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <Link href={`/produits/${product.slug}`} className="truncate font-medium hover:text-accent">
                    {product.name}
                  </Link>
                  <p className="text-sm text-muted">{product.shopName}</p>
                  <p className="mt-1 font-semibold text-accent">{formatXof(product.priceXof)}</p>
                </div>

                <form action={updateCartLineAction} className="flex items-center gap-2">
                  <input type="hidden" name="productId" value={product.id} />
                  <input
                    type="number"
                    name="qty"
                    defaultValue={qty}
                    min={0}
                    max={Math.max(product.stock, qty)}
                    className="w-16 rounded-md border border-border bg-surface px-2 py-1.5 text-sm"
                  />
                  <button
                    type="submit"
                    className="rounded-md border border-border px-3 py-1.5 text-sm hover:border-accent hover:text-accent"
                  >
                    Mettre à jour
                  </button>
                </form>

                <form action={removeFromCartAction}>
                  <input type="hidden" name="productId" value={product.id} />
                  <button type="submit" className="text-sm text-muted hover:text-accent">
                    Retirer
                  </button>
                </form>
              </li>
            ))}
          </ul>

          <div className="mt-6 flex items-center justify-between">
            <p className="text-lg font-semibold">
              Total <span className="text-muted">(hors livraison)</span> :{' '}
              <span className="text-accent">{formatXof(total)}</span>
            </p>
            <Link
              href="/commande"
              className="rounded-md bg-accent px-6 py-3 font-medium text-white transition hover:opacity-90"
            >
              Passer commande
            </Link>
          </div>
        </>
      )}
    </main>
  );
}
