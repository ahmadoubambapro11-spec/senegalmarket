import { cookies } from 'next/headers';
import { z } from 'zod';

/**
 * Le panier ne contient QUE des identifiants produit et des quantités —
 * jamais de prix. Au moment de la commande, chaque prix est relu en base :
 * un cookie modifié à la main ne peut pas faire baisser une facture.
 */

export const CART_COOKIE = 'sm_cart';
export const MAX_CART_LINE_QTY = 99;

export interface CartLine {
  productId: string;
  qty: number;
}

export const cartLineSchema = z.object({
  productId: z.uuid(),
  qty: z.number().int().min(1).max(MAX_CART_LINE_QTY),
});

export const cartSchema = z.array(cartLineSchema).max(200);

export async function getCart(): Promise<CartLine[]> {
  const store = await cookies();
  const raw = store.get(CART_COOKIE)?.value;
  if (!raw) return [];

  try {
    return cartSchema.parse(JSON.parse(raw));
  } catch {
    return [];
  }
}
