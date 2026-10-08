import { NextResponse } from 'next/server';
import { getAllOrders } from '@/lib/admin/queries';
import { AccessError, requireAdmin } from '@/lib/auth-guards';
import { toCsv } from '@/lib/csv';
import { ORDER_STATUS_LABELS } from '@/lib/orders/queries';

export async function GET(): Promise<NextResponse> {
  try {
    await requireAdmin();
  } catch (error) {
    const status = error instanceof AccessError ? error.status : 500;
    return NextResponse.json({ error: 'Accès refusé.' }, { status });
  }

  const orders = await getAllOrders();
  const csv = toCsv(
    ['Référence', 'Acheteur', 'Boutique', 'Statut', 'Total (FCFA)', 'Date'],
    orders.map((o) => [
      o.reference,
      o.buyerName,
      o.shopName,
      ORDER_STATUS_LABELS[o.status] ?? o.status,
      o.totalXof,
      o.createdAt.toISOString(),
    ]),
  );

  return new NextResponse(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="commandes-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}
