'use server';

import { and, eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireAdmin } from '@/lib/auth-guards';
import { logAuditEvent } from '@/lib/audit/log';
import { deleteProductImage } from '@/lib/seller/upload';
import { retrySmsNotification } from '@/lib/sms/notify';
import { db, schema } from '@/lib/db';

export async function retrySmsNotificationAction(formData: FormData): Promise<void> {
  const session = await requireAdmin();
  const notificationId = z.uuid().parse(formData.get('notificationId'));

  // Réutilise la ligne existante — la contrainte unique (commande, étape)
  // empêcherait de toute façon d'en créer une seconde.
  await retrySmsNotification(notificationId);
  await logAuditEvent(session.user.id, 'sms.retry', 'sms_notification', notificationId);

  revalidatePath('/admin/notifications-sms');
  revalidatePath('/admin');
}

export async function verifySellerAction(formData: FormData): Promise<void> {
  const session = await requireAdmin();
  const userId = z.string().min(1).parse(formData.get('userId'));

  await db
    .update(schema.sellerProfile)
    .set({ verifiedAt: new Date() })
    .where(eq(schema.sellerProfile.userId, userId));

  await logAuditEvent(session.user.id, 'seller.verify', 'seller_profile', userId);

  revalidatePath('/admin/utilisateurs');
  revalidatePath('/admin');
}

const suspendSchema = z.object({ userId: z.string().min(1) });

export async function suspendUserAction(formData: FormData): Promise<void> {
  const session = await requireAdmin();
  const { userId } = suspendSchema.parse({ userId: formData.get('userId') });

  if (userId === session.user.id) {
    throw new Error('Impossible de suspendre son propre compte.');
  }

  const [target] = await db.select({ role: schema.user.role }).from(schema.user).where(eq(schema.user.id, userId));
  if (target?.role === 'admin') {
    throw new Error('Impossible de suspendre un compte administrateur.');
  }

  await db.update(schema.user).set({ suspendedAt: new Date() }).where(eq(schema.user.id, userId));

  await logAuditEvent(session.user.id, 'user.suspend', 'user', userId);

  revalidatePath('/admin/utilisateurs');
}

export async function unsuspendUserAction(formData: FormData): Promise<void> {
  const session = await requireAdmin();
  const { userId } = suspendSchema.parse({ userId: formData.get('userId') });

  await db.update(schema.user).set({ suspendedAt: null }).where(eq(schema.user.id, userId));

  await logAuditEvent(session.user.id, 'user.unsuspend', 'user', userId);

  revalidatePath('/admin/utilisateurs');
}

export async function adminDeleteProductAction(formData: FormData): Promise<void> {
  const session = await requireAdmin();
  const productId = z.uuid().parse(formData.get('productId'));

  const images = await db
    .select({ url: schema.productImage.url })
    .from(schema.productImage)
    .where(eq(schema.productImage.productId, productId));

  const [deleted] = await db
    .delete(schema.product)
    .where(eq(schema.product.id, productId))
    .returning({ id: schema.product.id, name: schema.product.name });

  if (deleted) {
    await Promise.all(images.map((img) => deleteProductImage(img.url)));
    await logAuditEvent(session.user.id, 'product.delete', 'product', productId, { name: deleted.name });
  }

  revalidatePath('/admin/produits');
}

export async function approveProductAction(formData: FormData): Promise<void> {
  const session = await requireAdmin();
  const productId = z.uuid().parse(formData.get('productId'));

  const [updated] = await db
    .update(schema.product)
    .set({ status: 'publie', moderationNote: null, updatedAt: new Date() })
    .where(and(eq(schema.product.id, productId), eq(schema.product.status, 'en_attente_moderation')))
    .returning({ id: schema.product.id, name: schema.product.name });

  if (updated) {
    await logAuditEvent(session.user.id, 'product.approve', 'product', updated.id, { name: updated.name });
  }

  revalidatePath('/admin/moderation');
  revalidatePath('/admin');
}

const rejectSchema = z.object({
  productId: z.uuid(),
  note: z.string().trim().min(5, 'Merci de préciser le motif du rejet.').max(1000),
});

export async function rejectProductAction(formData: FormData): Promise<void> {
  const session = await requireAdmin();
  const fields = rejectSchema.parse({
    productId: formData.get('productId'),
    note: formData.get('note'),
  });

  const [updated] = await db
    .update(schema.product)
    .set({ status: 'rejete', moderationNote: fields.note, updatedAt: new Date() })
    .where(and(eq(schema.product.id, fields.productId), eq(schema.product.status, 'en_attente_moderation')))
    .returning({ id: schema.product.id, name: schema.product.name });

  if (updated) {
    await logAuditEvent(session.user.id, 'product.reject', 'product', updated.id, {
      name: updated.name,
      note: fields.note,
    });
  }

  revalidatePath('/admin/moderation');
  revalidatePath('/admin');
}

const slugPattern = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const categorySchema = z.object({
  slug: z.string().trim().min(2).max(60).regex(slugPattern, 'Slug invalide (minuscules, chiffres, tirets).'),
  label: z.string().trim().min(2).max(80),
  position: z.coerce.number().int().min(0).max(1000),
});

export async function createCategoryAction(formData: FormData): Promise<void> {
  const session = await requireAdmin();
  const fields = categorySchema.parse({
    slug: formData.get('slug'),
    label: formData.get('label'),
    position: formData.get('position') || 0,
  });

  await db.insert(schema.category).values(fields);
  await logAuditEvent(session.user.id, 'category.create', 'category', fields.slug, { label: fields.label });

  revalidatePath('/admin/categories');
}

const updateCategorySchema = z.object({
  slug: z.string().trim().min(2).max(60),
  label: z.string().trim().min(2).max(80),
  position: z.coerce.number().int().min(0).max(1000),
});

export async function updateCategoryAction(formData: FormData): Promise<void> {
  const session = await requireAdmin();
  const fields = updateCategorySchema.parse({
    slug: formData.get('slug'),
    label: formData.get('label'),
    position: formData.get('position') || 0,
  });

  await db
    .update(schema.category)
    .set({ label: fields.label, position: fields.position })
    .where(eq(schema.category.slug, fields.slug));

  await logAuditEvent(session.user.id, 'category.update', 'category', fields.slug, { label: fields.label });

  revalidatePath('/admin/categories');
}

export async function deleteCategoryAction(formData: FormData): Promise<void> {
  const session = await requireAdmin();
  const slug = z.string().min(1).parse(formData.get('slug'));

  try {
    await db.delete(schema.category).where(eq(schema.category.slug, slug));
  } catch (error) {
    // Contrainte FK product.category -> category.slug (ON DELETE RESTRICT) :
    // le garde-fou est en base, pas seulement applicatif. drizzle-orm enveloppe
    // l'erreur postgres.js dans DrizzleQueryError — le vrai code est sur `.cause`.
    const pgCode =
      error instanceof Error && 'cause' in error && error.cause instanceof Object && 'code' in error.cause
        ? (error.cause as { code: unknown }).code
        : undefined;
    if (pgCode === '23503') {
      throw new Error('Catégorie utilisée par des produits — reclassez-les avant de la supprimer.');
    }
    throw error;
  }

  await logAuditEvent(session.user.id, 'category.delete', 'category', slug);

  revalidatePath('/admin/categories');
}
