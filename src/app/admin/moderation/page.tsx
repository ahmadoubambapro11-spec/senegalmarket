import type { Metadata } from 'next';
import Image from 'next/image';
import { approveProductAction, rejectProductAction } from '@/lib/admin/actions';
import { getModerationQueue } from '@/lib/admin/queries';
import { formatXof } from '@/lib/core/money';

export const metadata: Metadata = { title: 'Modération', robots: { index: false } };

export default async function AdminModerationPage() {
  const queue = await getModerationQueue();

  return (
    <div>
      <h1 className="font-display text-2xl font-extrabold">Modération des produits ({queue.length})</h1>
      <p className="mt-1 text-sm text-muted">
        Tout nouveau produit soumis par un vendeur reste invisible du catalogue public tant qu'il
        n'est pas approuvé ici.
      </p>

      {queue.length === 0 ? (
        <p className="mt-8 text-muted">Aucun produit en attente de modération.</p>
      ) : (
        <ul className="mt-8 divide-y divide-border border-y border-border">
          {queue.map((product) => (
            <li key={product.id} className="grid gap-3 py-5 sm:grid-cols-[80px_1fr] sm:gap-4">
              <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-[--radius-card] bg-surface-alt">
                {product.image && (
                  <Image src={product.image} alt={product.name} fill sizes="80px" className="object-cover" />
                )}
              </div>

              <div className="grid gap-2 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium">{product.name}</span>
                  <span>{formatXof(product.priceXof)}</span>
                </div>
                <p className="text-muted">
                  {product.shopName} · {product.category}
                </p>
                <p className="line-clamp-3 text-muted">{product.description}</p>

                <div className="mt-1 flex flex-wrap items-center gap-3">
                  <form action={approveProductAction}>
                    <input type="hidden" name="productId" value={product.id} />
                    <button
                      type="submit"
                      className="rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-white hover:opacity-90"
                    >
                      Approuver
                    </button>
                  </form>

                  <details className="inline-block">
                    <summary className="cursor-pointer rounded-md border border-border px-3 py-1.5 text-xs hover:border-accent hover:text-accent">
                      Rejeter
                    </summary>
                    <form action={rejectProductAction} className="mt-2 flex max-w-sm flex-col gap-2">
                      <input type="hidden" name="productId" value={product.id} />
                      <textarea
                        name="note"
                        required
                        minLength={5}
                        maxLength={1000}
                        rows={2}
                        placeholder="Motif du rejet, visible par le vendeur"
                        className="rounded-md border border-border bg-surface px-2 py-1.5 text-xs"
                      />
                      <button
                        type="submit"
                        className="w-fit rounded-md border border-border px-3 py-1.5 text-xs hover:border-accent hover:text-accent"
                      >
                        Confirmer le rejet
                      </button>
                    </form>
                  </details>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
