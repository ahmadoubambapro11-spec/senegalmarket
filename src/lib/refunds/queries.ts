import { desc, eq } from 'drizzle-orm';
import { db, schema } from '@/lib/db';

export const REFUND_STATUS_LABELS: Record<string, string> = {
  en_attente: 'En attente',
  approuve: 'Approuvée — en attente de virement',
  rejete: 'Rejetée',
  rembourse: 'Remboursée',
};

export interface RefundRequestStatus {
  id: string;
  status: string;
}

export async function getRefundRequestByOrderId(orderId: string): Promise<RefundRequestStatus | null> {
  const [row] = await db
    .select({ id: schema.refundRequest.id, status: schema.refundRequest.status })
    .from(schema.refundRequest)
    .where(eq(schema.refundRequest.orderId, orderId));
  return row ?? null;
}

export interface RefundRequestRow {
  id: string;
  orderId: string;
  orderReference: string;
  reason: string;
  status: string;
  createdAt: Date;
  handledAt: Date | null;
  buyerName: string;
  shopName: string;
  totalXof: number;
}

/**
 * Vue admin uniquement : ajoute tout ce qu'il faut pour exécuter le virement
 * manuel (voir `docs/ROADMAP.md`, PayDunya n'expose pas d'API de
 * remboursement vérifiée) sans devoir aller chercher la commande ailleurs —
 * numéro du client, méthode et référence PayDunya du paiement d'origine.
 */
export interface AdminRefundRequestRow extends RefundRequestRow {
  buyerPhone: string;
  paymentMethod: string | null;
  paymentProviderRef: string | null;
}

const baseRefundColumns = {
  id: schema.refundRequest.id,
  orderId: schema.refundRequest.orderId,
  orderReference: schema.order.reference,
  reason: schema.refundRequest.reason,
  status: schema.refundRequest.status,
  createdAt: schema.refundRequest.createdAt,
  handledAt: schema.refundRequest.handledAt,
  buyerName: schema.user.name,
  shopName: schema.sellerProfile.shopName,
  totalXof: schema.order.totalXof,
};

export async function getBuyerRefundRequests(buyerId: string): Promise<RefundRequestRow[]> {
  return db
    .select(baseRefundColumns)
    .from(schema.refundRequest)
    .innerJoin(schema.order, eq(schema.order.id, schema.refundRequest.orderId))
    .innerJoin(schema.user, eq(schema.user.id, schema.order.buyerId))
    .innerJoin(schema.sellerProfile, eq(schema.sellerProfile.userId, schema.order.sellerId))
    .where(eq(schema.order.buyerId, buyerId))
    .orderBy(desc(schema.refundRequest.createdAt));
}

export async function getSellerRefundRequests(sellerId: string): Promise<RefundRequestRow[]> {
  return db
    .select(baseRefundColumns)
    .from(schema.refundRequest)
    .innerJoin(schema.order, eq(schema.order.id, schema.refundRequest.orderId))
    .innerJoin(schema.user, eq(schema.user.id, schema.order.buyerId))
    .innerJoin(schema.sellerProfile, eq(schema.sellerProfile.userId, schema.order.sellerId))
    .where(eq(schema.order.sellerId, sellerId))
    .orderBy(desc(schema.refundRequest.createdAt));
}

/** Vue admin : tout, avec priorité implicite aux demandes déjà approuvées (virement à faire). */
export async function getAllRefundRequests(): Promise<AdminRefundRequestRow[]> {
  return db
    .select({
      ...baseRefundColumns,
      buyerPhone: schema.order.buyerPhone,
      paymentMethod: schema.payment.method,
      paymentProviderRef: schema.payment.providerRef,
    })
    .from(schema.refundRequest)
    .innerJoin(schema.order, eq(schema.order.id, schema.refundRequest.orderId))
    .innerJoin(schema.user, eq(schema.user.id, schema.order.buyerId))
    .innerJoin(schema.sellerProfile, eq(schema.sellerProfile.userId, schema.order.sellerId))
    .innerJoin(schema.payment, eq(schema.payment.orderId, schema.refundRequest.orderId))
    .orderBy(desc(schema.refundRequest.createdAt));
}
