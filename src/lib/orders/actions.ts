'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { requireUser } from '@/lib/auth-guards';
import { CART_COOKIE, getCart } from '@/lib/cart/cart';
import { getProductsByIds, type CatalogProduct } from '@/lib/catalog/queries';
import { MoneyError } from '@/lib/core/money';
import { createSellerOrder } from './create-order';

const checkoutSchema = z.object({
  phone: z.string().trim().min(6, 'Numéro de téléphone invalide.').max(30),
  address: z.string().trim().max(500).optional(),
});

interface SellerGroup {
  sellerId: string;
  shopName: string;
  lines: { product: CatalogProduct; qty: number }[];
}

/**
 * Une commande = un vendeur (voir `schema.ts`, `order.sellerId`). Un panier
 * multi-vendeur donne donc plusieurs commandes, chacune créée indépendamment
 * et de façon atomique par `createSellerOrder` — voir `create-order.ts`.
 */
export async function checkoutAction(formData: FormData): Promise<void> {
  const session = await requireUser();
  const cart = await getCart();
  if (cart.length === 0) redirect('/panier');

  const { phone, address } = checkoutSchema.parse({
    phone: formData.get('phone'),
    address: formData.get('address') || undefined,
  });

  const products = await getProductsByIds(cart.map((line) => line.productId));
  const productById = new Map(products.map((p) => [p.id, p]));

  const bySeller = new Map<string, SellerGroup>();
  for (const line of cart) {
    const product = productById.get(line.productId);
    if (!product) continue; // retiré du catalogue depuis l'ajout au panier
    const group = bySeller.get(product.sellerId) ?? {
      sellerId: product.sellerId,
      shopName: product.shopName,
      lines: [],
    };
    group.lines.push({ product, qty: line.qty });
    bySeller.set(product.sellerId, group);
  }

  const createdReferences: string[] = [];
  const failures: string[] = [];

  for (const group of bySeller.values()) {
    const zoneName = formData.get(`zone_${group.sellerId}`);

    try {
      if (typeof zoneName !== 'string' || !zoneName) {
        throw new MoneyError('Zone de livraison manquante.');
      }

      const reference = await createSellerOrder({
        buyerId: session.user.id,
        sellerId: group.sellerId,
        lines: group.lines,
        zoneName,
        phone,
        address,
      });

      createdReferences.push(reference);
    } catch (error) {
      const message = error instanceof MoneyError ? error.message : 'Échec de la commande.';
      failures.push(`${group.shopName} : ${message}`);
    }
  }

  if (createdReferences.length > 0) {
    const store = await cookies();
    store.delete(CART_COOKIE);
  }

  // Une seule commande : direction le paiement tout de suite. Plusieurs
  // (panier multi-vendeur) : liste des commandes, à payer une par une.
  if (createdReferences.length === 1 && failures.length === 0) {
    redirect(`/paiement/${createdReferences[0]}`);
  }

  const params = new URLSearchParams();
  if (createdReferences.length > 0) params.set('nouvelles', createdReferences.join(','));
  if (failures.length > 0) params.set('erreurs', failures.join('|'));

  redirect(`/commandes?${params.toString()}`);
}
