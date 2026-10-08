'use server';

import { randomUUID } from 'node:crypto';
import { and, eq, inArray, isNull } from 'drizzle-orm';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireSeller } from '@/lib/auth-guards';
import { logAuditEvent } from '@/lib/audit/log';
import { isCategorySlug } from '@/lib/catalog/categories';
import { assertXof } from '@/lib/core/money';
import { db, schema } from '@/lib/db';
import { notifyOrderStatus, type OrderNotificationType } from '@/lib/sms/notify';
import { deleteProductImage, saveProductImage } from './upload';

const NOTIFICATION_TYPE_BY_ORDER_STATUS: Partial<Record<string, OrderNotificationType>> = {
  confirmee: 'commande_confirmee',
  expediee: 'commande_expediee',
  livree: 'commande_livree',
};

function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '') // diacritiques (é -> e + accent combinant)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

async function uniqueSlug(base: string): Promise<string> {
  const root = slugify(base) || 'produit';
  let candidate = root;
  let suffix = 1;

  while (true) {
    const [existing] = await db
      .select({ id: schema.product.id })
      .from(schema.product)
      .where(eq(schema.product.slug, candidate))
      .limit(1);
    if (!existing) return candidate;
    suffix += 1;
    candidate = `${root}-${suffix}`;
  }
}

// Le contenu et le statut sont validés séparément : modifier une fiche ne
// doit jamais changer son statut de modération en douce (voir
// `submitForModerationAction` / `archiveProductAction` / `republishProductAction`).
const productContentSchema = z.object({
  name: z.string().trim().min(3, 'Nom trop court.').max(200),
  category: z.string().refine(isCategorySlug, 'Catégorie invalide.'),
  priceXof: z.coerce.number(),
  priceNegotiable: z.boolean(),
  description: z.string().trim().min(20, 'Description trop courte (20 caractères minimum).').max(5000),
  returnPolicy: z.string().trim().max(1000, 'Politique de retour trop longue (1000 caractères maximum).').optional(),
  stock: z.coerce.number().int().min(0).max(1_000_000),
});

// Un vendeur ne peut jamais choisir directement « publié » : toute mise en
// ligne passe par la file de modération admin (`/admin/moderation`).
const initialStatusSchema = z.enum(['brouillon', 'en_attente_moderation']);

function readAttributes(formData: FormData): { label: string; value: string }[] {
  const labels = formData.getAll('attribute_label');
  const values = formData.getAll('attribute_value');
  const attributes: { label: string; value: string }[] = [];

  for (let i = 0; i < labels.length; i++) {
    const label = String(labels[i] ?? '').trim();
    const value = String(values[i] ?? '').trim();
    if (label && value) attributes.push({ label, value });
  }
  return attributes;
}

function readImageFiles(formData: FormData): File[] {
  return formData
    .getAll('images')
    .filter((entry): entry is File => entry instanceof File && entry.size > 0);
}

export async function createProductAction(formData: FormData): Promise<void> {
  const session = await requireSeller();

  const fields = await productContentSchema.parseAsync({
    name: formData.get('name'),
    category: formData.get('category'),
    priceXof: formData.get('priceXof'),
    priceNegotiable: formData.get('priceNegotiable') === 'on',
    description: formData.get('description'),
    returnPolicy: formData.get('returnPolicy') || undefined,
    stock: formData.get('stock') || 0,
  });
  const status = initialStatusSchema.parse(formData.get('status') || 'brouillon');
  assertXof(fields.priceXof, 'Prix');

  const imageFiles = readImageFiles(formData);
  if (imageFiles.length === 0) {
    throw new Error('Au moins une image est requise.');
  }
  const attributes = readAttributes(formData);
  const slug = await uniqueSlug(fields.name);

  const [product] = await db
    .insert(schema.product)
    .values({
      sellerId: session.user.id,
      slug,
      name: fields.name,
      description: fields.description,
      returnPolicy: fields.returnPolicy ?? null,
      category: fields.category,
      priceXof: fields.priceXof,
      priceNegotiable: fields.priceNegotiable,
      stock: fields.stock,
      status,
    })
    .returning({ id: schema.product.id });

  if (!product) throw new Error('Échec de création du produit.');

  const imageUrls = await Promise.all(imageFiles.map((file) => saveProductImage(file)));
  await db.insert(schema.productImage).values(
    imageUrls.map((url, position) => ({ productId: product.id, url, position })),
  );

  if (attributes.length > 0) {
    await db.insert(schema.productAttribute).values(
      attributes.map((attr) => ({ productId: product.id, label: attr.label, value: attr.value })),
    );
  }

  await logAuditEvent(session.user.id, 'product.create', 'product', product.id, { name: fields.name, status });

  redirect('/vendeur/produits');
}

export async function updateProductAction(formData: FormData): Promise<void> {
  const session = await requireSeller();
  const productId = z.uuid().parse(formData.get('productId'));

  const [existing] = await db
    .select({ id: schema.product.id })
    .from(schema.product)
    .where(and(eq(schema.product.id, productId), eq(schema.product.sellerId, session.user.id)));
  if (!existing) throw new Error('Produit introuvable.');

  const fields = await productContentSchema.parseAsync({
    name: formData.get('name'),
    category: formData.get('category'),
    priceXof: formData.get('priceXof'),
    priceNegotiable: formData.get('priceNegotiable') === 'on',
    description: formData.get('description'),
    returnPolicy: formData.get('returnPolicy') || undefined,
    stock: formData.get('stock') || 0,
  });
  assertXof(fields.priceXof, 'Prix');

  // Le statut de modération n'est JAMAIS touché ici — modifier le contenu
  // ne republie pas silencieusement une fiche archivée, ni ne contourne la
  // file de modération. Voir les actions dédiées plus bas.
  await db
    .update(schema.product)
    .set({
      name: fields.name,
      description: fields.description,
      returnPolicy: fields.returnPolicy ?? null,
      category: fields.category,
      priceXof: fields.priceXof,
      priceNegotiable: fields.priceNegotiable,
      stock: fields.stock,
      updatedAt: new Date(),
    })
    .where(eq(schema.product.id, productId));

  // Caractéristiques : remplacement complet plutôt que diff — ce sont de
  // simples paires libellé/valeur, sans identité propre à préserver.
  await db.delete(schema.productAttribute).where(eq(schema.productAttribute.productId, productId));
  const attributes = readAttributes(formData);
  if (attributes.length > 0) {
    await db.insert(schema.productAttribute).values(
      attributes.map((attr) => ({ productId, label: attr.label, value: attr.value })),
    );
  }

  const newImages = readImageFiles(formData);
  if (newImages.length > 0) {
    const [lastImage] = await db
      .select({ position: schema.productImage.position })
      .from(schema.productImage)
      .where(eq(schema.productImage.productId, productId))
      .orderBy(schema.productImage.position)
      .limit(1);
    const startPosition = (lastImage?.position ?? -1) + 1;

    const imageUrls = await Promise.all(newImages.map((file) => saveProductImage(file)));
    await db.insert(schema.productImage).values(
      imageUrls.map((url, i) => ({ productId, url, position: startPosition + i })),
    );
  }

  await logAuditEvent(session.user.id, 'product.update', 'product', productId, { name: fields.name });

  revalidatePath('/vendeur/produits');
  redirect('/vendeur/produits');
}

/**
 * Envoie (ou renvoie après rejet) un produit en file de modération admin.
 * Autorisé depuis « brouillon » ou « rejeté » uniquement — jamais depuis
 * « publié » ou « archivé », qui ont leurs propres transitions ci-dessous.
 */
export async function submitForModerationAction(formData: FormData): Promise<void> {
  const session = await requireSeller();
  const productId = z.uuid().parse(formData.get('productId'));

  const [updated] = await db
    .update(schema.product)
    .set({ status: 'en_attente_moderation', moderationNote: null, updatedAt: new Date() })
    .where(
      and(
        eq(schema.product.id, productId),
        eq(schema.product.sellerId, session.user.id),
        inArray(schema.product.status, ['brouillon', 'rejete']),
      ),
    )
    .returning({ id: schema.product.id, name: schema.product.name });

  if (updated) {
    await logAuditEvent(session.user.id, 'product.submit_moderation', 'product', updated.id, {
      name: updated.name,
    });
  }

  revalidatePath('/vendeur/produits');
}

/** Retire un produit publié de la vente. Réversible via `republishProductAction`. */
export async function archiveProductAction(formData: FormData): Promise<void> {
  const session = await requireSeller();
  const productId = z.uuid().parse(formData.get('productId'));

  const [updated] = await db
    .update(schema.product)
    .set({ status: 'archive', updatedAt: new Date() })
    .where(
      and(
        eq(schema.product.id, productId),
        eq(schema.product.sellerId, session.user.id),
        eq(schema.product.status, 'publie'),
      ),
    )
    .returning({ id: schema.product.id, name: schema.product.name });

  if (updated) {
    await logAuditEvent(session.user.id, 'product.archive', 'product', updated.id, { name: updated.name });
  }

  revalidatePath('/vendeur/produits');
}

/**
 * Remet un produit archivé en file de modération plutôt que de le republier
 * directement : son contenu a pu être modifié pendant l'archivage (l'édition
 * ne touche jamais au statut, voir `updateProductAction`), donc il doit
 * repasser par une revue admin comme un nouveau produit.
 */
export async function republishProductAction(formData: FormData): Promise<void> {
  const session = await requireSeller();
  const productId = z.uuid().parse(formData.get('productId'));

  const [updated] = await db
    .update(schema.product)
    .set({ status: 'en_attente_moderation', moderationNote: null, updatedAt: new Date() })
    .where(
      and(
        eq(schema.product.id, productId),
        eq(schema.product.sellerId, session.user.id),
        eq(schema.product.status, 'archive'),
      ),
    )
    .returning({ id: schema.product.id, name: schema.product.name });

  if (updated) {
    await logAuditEvent(session.user.id, 'product.republish', 'product', updated.id, { name: updated.name });
  }

  revalidatePath('/vendeur/produits');
}

export async function deleteProductAction(formData: FormData): Promise<void> {
  const session = await requireSeller();
  const productId = z.uuid().parse(formData.get('productId'));

  const images = await db
    .select({ url: schema.productImage.url })
    .from(schema.productImage)
    .innerJoin(schema.product, eq(schema.product.id, schema.productImage.productId))
    .where(and(eq(schema.productImage.productId, productId), eq(schema.product.sellerId, session.user.id)));

  const [deleted] = await db
    .delete(schema.product)
    .where(and(eq(schema.product.id, productId), eq(schema.product.sellerId, session.user.id)))
    .returning({ id: schema.product.id, name: schema.product.name });

  if (deleted) {
    await Promise.all(images.map((img) => deleteProductImage(img.url)));
    await logAuditEvent(session.user.id, 'product.delete', 'product', productId, { name: deleted.name });
  }

  revalidatePath('/vendeur/produits');
}

export async function removeProductImageAction(formData: FormData): Promise<void> {
  const session = await requireSeller();
  const imageId = z.uuid().parse(formData.get('imageId'));
  const productId = z.uuid().parse(formData.get('productId'));

  const [image] = await db
    .select({ id: schema.productImage.id, url: schema.productImage.url })
    .from(schema.productImage)
    .innerJoin(schema.product, eq(schema.product.id, schema.productImage.productId))
    .where(
      and(
        eq(schema.productImage.id, imageId),
        eq(schema.productImage.productId, productId),
        eq(schema.product.sellerId, session.user.id),
      ),
    );

  if (!image) return;

  await db.delete(schema.productImage).where(eq(schema.productImage.id, image.id));
  await deleteProductImage(image.url);

  revalidatePath(`/vendeur/produits/${productId}/modifier`);
}

const zoneSchema = z.object({
  zone: z.string().trim().min(2).max(100),
  priceXof: z.coerce.number(),
  delay: z.string().trim().min(2).max(50),
});

export async function addDeliveryZoneAction(formData: FormData): Promise<void> {
  const session = await requireSeller();
  const fields = zoneSchema.parse({
    zone: formData.get('zone'),
    priceXof: formData.get('priceXof'),
    delay: formData.get('delay'),
  });
  assertXof(fields.priceXof, 'Frais de livraison');

  await db
    .insert(schema.deliveryZone)
    .values({ sellerId: session.user.id, zone: fields.zone, priceXof: fields.priceXof, delay: fields.delay })
    .onConflictDoUpdate({
      target: [schema.deliveryZone.sellerId, schema.deliveryZone.zone],
      set: { priceXof: fields.priceXof, delay: fields.delay },
    });

  revalidatePath('/vendeur/produits');
}

export async function removeDeliveryZoneAction(formData: FormData): Promise<void> {
  const session = await requireSeller();
  const zoneId = z.uuid().parse(formData.get('zoneId'));

  await db
    .delete(schema.deliveryZone)
    .where(and(eq(schema.deliveryZone.id, zoneId), eq(schema.deliveryZone.sellerId, session.user.id)));

  revalidatePath('/vendeur/produits');
}

const ORDER_STATUS_VALUES = ['en_attente', 'confirmee', 'expediee', 'livree', 'annulee'] as const;
const orderStatusSchema = z.object({
  orderId: z.uuid(),
  status: z.enum(ORDER_STATUS_VALUES),
});

export async function updateOrderStatusAction(formData: FormData): Promise<void> {
  const session = await requireSeller();
  const fields = orderStatusSchema.parse({
    orderId: formData.get('orderId'),
    status: formData.get('status'),
  });

  const [updated] = await db
    .update(schema.order)
    .set({ status: fields.status, updatedAt: new Date() })
    .where(and(eq(schema.order.id, fields.orderId), eq(schema.order.sellerId, session.user.id)))
    .returning({ id: schema.order.id, reference: schema.order.reference });

  if (updated) {
    await logAuditEvent(session.user.id, 'order.status_update', 'order', updated.id, {
      reference: updated.reference,
      status: fields.status,
    });

    // Hors de toute transaction, après l'écriture, jamais attendu (`void`) :
    // ne doit jamais ralentir ni faire échouer le changement de statut si
    // Orange est indisponible. Note pour un futur déploiement serverless :
    // une promesse non attendue peut être coupée après la réponse — prévoir
    // `waitUntil` (Vercel) ou équivalent le cas échéant.
    const notificationType = NOTIFICATION_TYPE_BY_ORDER_STATUS[fields.status];
    if (notificationType) void notifyOrderStatus(updated.id, notificationType);
  }

  revalidatePath('/vendeur/commandes');
}

/**
 * Enregistre la demande côté vendeur uniquement. `verifiedAt` reste `null` :
 * seule une action admin peut l'accorder — voir `src/lib/admin/actions.ts`
 * (`verifySellerAction`) et le commentaire dans schema.ts sur `sellerProfile`.
 */
export async function requestVerificationAction(): Promise<void> {
  const session = await requireSeller();

  const [updated] = await db
    .update(schema.sellerProfile)
    .set({ verificationRequestedAt: new Date() })
    .where(
      and(
        eq(schema.sellerProfile.userId, session.user.id),
        eq(schema.sellerProfile.sellerType, 'professionnel'),
        isNull(schema.sellerProfile.verificationRequestedAt),
      ),
    )
    .returning({ userId: schema.sellerProfile.userId });

  if (updated) {
    await logAuditEvent(session.user.id, 'seller.verification_request', 'seller_profile', session.user.id);
  }

  revalidatePath('/vendeur');
}
