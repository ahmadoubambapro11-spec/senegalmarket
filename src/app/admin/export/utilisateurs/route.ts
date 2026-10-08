import { NextResponse } from 'next/server';
import { getUsers } from '@/lib/admin/queries';
import { AccessError, requireAdmin } from '@/lib/auth-guards';
import { toCsv } from '@/lib/csv';

const ROLE_LABELS: Record<string, string> = { acheteur: 'Acheteur', vendeur: 'Vendeur', admin: 'Admin' };

export async function GET(): Promise<NextResponse> {
  try {
    await requireAdmin();
  } catch (error) {
    const status = error instanceof AccessError ? error.status : 500;
    return NextResponse.json({ error: 'Accès refusé.' }, { status });
  }

  const users = await getUsers('all');
  const csv = toCsv(
    ['Nom', 'Email', 'Rôle', 'Boutique', 'Suspendu', 'Vérifié', 'Créé le'],
    users.map((u) => [
      u.name,
      u.email,
      ROLE_LABELS[u.role] ?? u.role,
      u.shopName ?? '',
      u.suspendedAt ? 'Oui' : 'Non',
      u.verifiedAt ? 'Oui' : 'Non',
      u.createdAt.toISOString(),
    ]),
  );

  return new NextResponse(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="utilisateurs-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}
