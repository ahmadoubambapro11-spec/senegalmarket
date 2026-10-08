'use server';

import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { CART_COOKIE, MAX_CART_LINE_QTY, cartSchema, type CartLine } from './cart';

async function readCart(): Promise<CartLine[]> {
  const store = await cookies();
  const raw = store.get(CART_COOKIE)?.value;
  if (!raw) return [];

  try {
    return cartSchema.parse(JSON.parse(raw));
  } catch {
    return [];
  }
}

async function writeCart(lines: CartLine[]): Promise<void> {
  const store = await cookies();
  store.set(CART_COOKIE, JSON.stringify(lines), {
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
    sameSite: 'lax',
  });
}

const addSchema = z.object({
  productId: z.uuid(),
  qty: z.coerce.number().int().min(1).max(MAX_CART_LINE_QTY),
});

export async function addToCartAction(formData: FormData): Promise<void> {
  const parsed = addSchema.parse({
    productId: formData.get('productId'),
    qty: formData.get('qty') ?? 1,
  });

  const cart = await readCart();
  const existing = cart.find((line) => line.productId === parsed.productId);
  if (existing) {
    existing.qty = Math.min(existing.qty + parsed.qty, MAX_CART_LINE_QTY);
  } else {
    cart.push({ productId: parsed.productId, qty: parsed.qty });
  }

  await writeCart(cart);
  redirect('/panier');
}

const updateSchema = z.object({
  productId: z.uuid(),
  qty: z.coerce.number().int().min(0).max(MAX_CART_LINE_QTY),
});

export async function updateCartLineAction(formData: FormData): Promise<void> {
  const parsed = updateSchema.parse({
    productId: formData.get('productId'),
    qty: formData.get('qty'),
  });

  const cart = await readCart();
  const next =
    parsed.qty === 0
      ? cart.filter((line) => line.productId !== parsed.productId)
      : cart.map((line) => (line.productId === parsed.productId ? { ...line, qty: parsed.qty } : line));

  await writeCart(next);
  revalidatePath('/panier');
}

const removeSchema = z.object({ productId: z.uuid() });

export async function removeFromCartAction(formData: FormData): Promise<void> {
  const { productId } = removeSchema.parse({ productId: formData.get('productId') });
  const cart = await readCart();
  await writeCart(cart.filter((line) => line.productId !== productId));
  revalidatePath('/panier');
}

export async function clearCartAction(): Promise<void> {
  await writeCart([]);
  revalidatePath('/panier');
}
