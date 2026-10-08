import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth-guards';
import { getCart } from '@/lib/cart/cart';
import { getDeliveryZonesBySeller, getProductsByIds } from '@/lib/catalog/queries';
import { formatXof } from '@/lib/core/money';
import { checkoutAction } from '@/lib/orders/actions';

export const metadata: Metadata = { title: 'Commande', robots: { index: false } };

export default async function CheckoutPage() {
  const session = await getSession();
  if (!session) redirect('/connexion?next=/commande');

  const cart = await getCart();
  if (cart.length === 0) redirect('/panier');

  const products = await getProductsByIds(cart.map((line) => line.productId));
  const productById = new Map(products.map((p) => [p.id, p]));

  const bySeller = new Map<
    string,
    { sellerId: string; shopName: string; lines: { name: string; qty: number; priceXof: number }[] }
  >();
  for (const line of cart) {
    const product = productById.get(line.productId);
    if (!product) continue;
    const group = bySeller.get(product.sellerId) ?? {
      sellerId: product.sellerId,
      shopName: product.shopName,
      lines: [],
    };
    group.lines.push({ name: product.name, qty: line.qty, priceXof: product.priceXof });
    bySeller.set(product.sellerId, group);
  }

  if (bySeller.size === 0) redirect('/panier');

  const groups = await Promise.all(
    Array.from(bySeller.values()).map(async (group) => ({
      ...group,
      zones: await getDeliveryZonesBySeller(group.sellerId),
      subtotalXof: group.lines.reduce((sum, line) => sum + line.priceXof * line.qty, 0),
    })),
  );

  return (
    <main className="mx-auto max-w-2xl px-6 py-12">
      <h1 className="font-display text-2xl font-extrabold">Commande</h1>

      <form action={checkoutAction} className="mt-8 grid gap-8">
        <div className="grid gap-4">
          <label className="grid gap-1 text-sm">
            <span className="text-muted">Téléphone</span>
            <input
              type="tel"
              name="phone"
              required
              defaultValue={session.user.phone ?? ''}
              className="rounded-md border border-border bg-surface px-3 py-2"
            />
          </label>
          <label className="grid gap-1 text-sm">
            <span className="text-muted">Adresse de livraison (optionnel)</span>
            <textarea name="address" rows={2} className="rounded-md border border-border bg-surface px-3 py-2" />
          </label>
        </div>

        {groups.map((group) => (
          <fieldset key={group.sellerId} className="rounded-[--radius-card] border border-border p-4">
            <legend className="px-1 font-display font-bold">{group.shopName}</legend>

            <ul className="mt-2 space-y-1 text-sm">
              {group.lines.map((line) => (
                <li key={line.name} className="flex justify-between gap-4">
                  <span className="truncate">
                    {line.name} × {line.qty}
                  </span>
                  <span className="shrink-0">{formatXof(line.priceXof * line.qty)}</span>
                </li>
              ))}
            </ul>
            <p className="mt-2 flex justify-between border-t border-border pt-2 text-sm font-medium">
              <span>Sous-total</span>
              <span>{formatXof(group.subtotalXof)}</span>
            </p>

            <label className="mt-4 grid gap-1 text-sm">
              <span className="text-muted">Zone de livraison</span>
              <select
                name={`zone_${group.sellerId}`}
                required
                className="rounded-md border border-border bg-surface px-3 py-2"
              >
                {group.zones.length === 0 ? (
                  <option value="">Aucune zone disponible</option>
                ) : (
                  group.zones.map((zone) => (
                    <option key={zone.id} value={zone.zone}>
                      {zone.zone} — {formatXof(zone.priceXof)} ({zone.delay})
                    </option>
                  ))
                )}
              </select>
            </label>
          </fieldset>
        ))}

        <button
          type="submit"
          className="rounded-md bg-accent px-6 py-3 font-medium text-white transition hover:opacity-90"
        >
          Confirmer la commande
        </button>
      </form>
    </main>
  );
}
