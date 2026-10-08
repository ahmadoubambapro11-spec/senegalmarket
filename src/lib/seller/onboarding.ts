'use server';

import { eq } from 'drizzle-orm';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { requireUser } from '@/lib/auth-guards';
import { logAuditEvent } from '@/lib/audit/log';
import { db, schema } from '@/lib/db';

function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

async function uniqueShopSlug(base: string): Promise<string> {
  const root = slugify(base) || 'boutique';
  let candidate = root;
  let suffix = 1;

  while (true) {
    const [existing] = await db
      .select({ userId: schema.sellerProfile.userId })
      .from(schema.sellerProfile)
      .where(eq(schema.sellerProfile.shopSlug, candidate))
      .limit(1);
    if (!existing) return candidate;
    suffix += 1;
    candidate = `${root}-${suffix}`;
  }
}

const becomeSellerSchema = z.object({
  sellerType: z.enum(['professionnel', 'particulier']),
  shopName: z.string().trim().max(200).optional(),
  whatsapp: z.string().trim().max(30).optional(),
});

/**
 * Auto-promotion d'un acheteur en vendeur — aucune approbation admin requise
 * pour créer le compte (contrairement aux fiches produit, qui elles passent
 * par la modération). `role` est `input: false` côté Better Auth : on écrit
 * directement en base, comme le fait déjà `admin/actions.ts` pour les
 * changements de rôle/statut privilégiés.
 */
export async function becomeSellerAction(formData: FormData): Promise<void> {
  const session = await requireUser();

  if (session.user.role === 'vendeur' || session.user.role === 'admin') {
    redirect('/vendeur');
  }

  const fields = becomeSellerSchema.parse({
    sellerType: formData.get('sellerType'),
    shopName: formData.get('shopName') || undefined,
    whatsapp: formData.get('whatsapp') || undefined,
  });

  if (fields.sellerType === 'professionnel' && (!fields.shopName || fields.shopName.length < 2)) {
    throw new Error('Le nom de la boutique est requis (2 caractères minimum).');
  }

  // Un particulier vend sous son propre nom, pas sous une marque — plus
  // simple et plus honnête que d'imposer un « nom de boutique » fictif.
  const displayName = fields.sellerType === 'professionnel' ? fields.shopName! : session.user.name;
  const shopSlug = await uniqueShopSlug(displayName);

  await db.transaction(async (tx) => {
    await tx.update(schema.user).set({ role: 'vendeur' }).where(eq(schema.user.id, session.user.id));

    await tx
      .insert(schema.sellerProfile)
      .values({
        userId: session.user.id,
        shopName: displayName,
        shopSlug,
        whatsapp: fields.whatsapp || null,
        sellerType: fields.sellerType,
      })
      .onConflictDoNothing({ target: schema.sellerProfile.userId });

    await tx.insert(schema.auditLog).values({
      actorId: session.user.id,
      action: 'seller.onboard',
      targetType: 'user',
      targetId: session.user.id,
      metadata: JSON.stringify({ sellerType: fields.sellerType, shopSlug }),
    });
  });

  redirect('/vendeur');
}
