import type { ReactNode } from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AccessError, requireAdmin } from '@/lib/auth-guards';

const NAV = [
  { href: '/admin', label: 'Vue globale' },
  { href: '/admin/utilisateurs', label: 'Utilisateurs' },
  { href: '/admin/moderation', label: 'Modération' },
  { href: '/admin/notifications-sms', label: 'Notifications SMS' },
  { href: '/admin/produits', label: 'Produits' },
  { href: '/admin/categories', label: 'Catégories' },
  { href: '/admin/commandes', label: 'Commandes' },
  { href: '/admin/remboursements', label: 'Remboursements' },
  { href: '/admin/analytiques', label: 'Statistiques' },
] as const;

export default async function AdminLayout({ children }: { children: ReactNode }) {
  try {
    await requireAdmin();
  } catch (error) {
    if (error instanceof AccessError && error.status === 401) redirect('/connexion?next=/admin');
    redirect('/');
  }

  return (
    <div className="mx-auto max-w-6xl px-6 py-8">
      <nav className="flex flex-wrap gap-2 border-b border-border pb-4" aria-label="Administration">
        {NAV.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="rounded-full border border-border bg-surface px-4 py-1.5 text-sm transition hover:border-accent hover:text-accent"
          >
            {item.label}
          </Link>
        ))}
      </nav>
      <div className="mt-8">{children}</div>
    </div>
  );
}
