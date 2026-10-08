import type { Metadata } from 'next';
import Link from 'next/link';
import { suspendUserAction, unsuspendUserAction, verifySellerAction } from '@/lib/admin/actions';
import { getUsers, type UserFilter } from '@/lib/admin/queries';

export const metadata: Metadata = { title: 'Utilisateurs', robots: { index: false } };

const TABS: { value: UserFilter; label: string }[] = [
  { value: 'all', label: 'Tous' },
  { value: 'acheteurs', label: 'Acheteurs' },
  { value: 'vendeurs', label: 'Vendeurs' },
  { value: 'en_attente', label: 'En attente de vérification' },
];

const ROLE_LABELS: Record<string, string> = { acheteur: 'Acheteur', vendeur: 'Vendeur', admin: 'Admin' };

type Props = { searchParams: Promise<{ filtre?: string }> };

export default async function AdminUsersPage({ searchParams }: Props) {
  const { filtre } = await searchParams;
  const filter: UserFilter = TABS.some((t) => t.value === filtre) ? (filtre as UserFilter) : 'all';
  const users = await getUsers(filter);

  return (
    <div>
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl font-extrabold">Utilisateurs</h1>
        <a
          href="/admin/export/utilisateurs"
          className="rounded-md border border-border px-4 py-2 text-sm hover:border-accent hover:text-accent"
        >
          Exporter CSV
        </a>
      </div>

      <nav className="mt-6 flex flex-wrap gap-2 text-sm">
        {TABS.map((tab) => (
          <Link
            key={tab.value}
            href={tab.value === 'all' ? '/admin/utilisateurs' : `/admin/utilisateurs?filtre=${tab.value}`}
            className={`rounded-full border px-4 py-1.5 transition hover:border-accent hover:text-accent ${
              filter === tab.value ? 'border-accent text-accent' : 'border-border'
            }`}
          >
            {tab.label}
          </Link>
        ))}
      </nav>

      {users.length === 0 ? (
        <p className="mt-8 text-muted">Aucun utilisateur pour ce filtre.</p>
      ) : (
        <ul className="mt-8 divide-y divide-border border-y border-border">
          {users.map((user) => (
            <li key={user.id} className="flex flex-wrap items-center justify-between gap-3 py-4 text-sm">
              <div>
                <p className="font-medium">
                  {user.name} <span className="text-muted">({ROLE_LABELS[user.role] ?? user.role})</span>
                  {user.suspendedAt && (
                    <span className="ml-2 rounded-full bg-accent px-2 py-0.5 text-xs text-white">Suspendu</span>
                  )}
                  {user.verifiedAt && (
                    <span className="ml-2 rounded-full bg-accent-alt px-2 py-0.5 text-xs text-white">
                      ✓ Vérifié
                    </span>
                  )}
                </p>
                <p className="text-muted">
                  {user.email}
                  {user.shopName && ` · ${user.shopName}`} ·{' '}
                  {new Date(user.createdAt).toLocaleDateString('fr-FR')}
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {user.role === 'vendeur' && user.verificationRequestedAt && !user.verifiedAt && (
                  <form action={verifySellerAction}>
                    <input type="hidden" name="userId" value={user.id} />
                    <button
                      type="submit"
                      className="rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-white hover:opacity-90"
                    >
                      Valider la vérification
                    </button>
                  </form>
                )}

                {user.role !== 'admin' &&
                  (user.suspendedAt ? (
                    <form action={unsuspendUserAction}>
                      <input type="hidden" name="userId" value={user.id} />
                      <button
                        type="submit"
                        className="rounded-md border border-border px-3 py-1.5 text-xs hover:border-accent hover:text-accent"
                      >
                        Réactiver
                      </button>
                    </form>
                  ) : (
                    <form action={suspendUserAction}>
                      <input type="hidden" name="userId" value={user.id} />
                      <button
                        type="submit"
                        className="rounded-md border border-border px-3 py-1.5 text-xs text-muted hover:border-accent hover:text-accent"
                      >
                        Suspendre
                      </button>
                    </form>
                  ))}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
