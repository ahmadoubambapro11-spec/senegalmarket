import type { ReactNode } from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AccessError, requireSeller } from '@/lib/auth-guards';
import { VerificationBanner } from '@/components/seller/verification-banner';
import { getSellerVerificationStatus } from '@/lib/seller/queries';

const NAV = [
  { href: '/vendeur', label: 'Tableau de bord' },
  { href: '/vendeur/produits', label: 'Produits' },
  { href: '/vendeur/commandes', label: 'Commandes' },
  { href: '/vendeur/remboursements', label: 'Remboursements' },
  { href: '/vendeur/avis', label: 'Avis' },
  { href: '/vendeur/analytiques', label: 'Analytiques' },
] as const;

export default async function SellerLayout({ children }: { children: ReactNode }) {
  let sellerId: string;
  try {
    const session = await requireSeller();
    sellerId = session.user.id;
  } catch (error) {
    if (error instanceof AccessError && error.status === 401) redirect('/connexion?next=/vendeur');
    redirect('/');
  }

  const verification = await getSellerVerificationStatus(sellerId);

  return (
    <div className="mx-auto max-w-6xl px-6 py-8">
      <nav className="flex flex-wrap gap-2 border-b border-border pb-4" aria-label="Espace vendeur">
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
      <div className="mt-8">
        <VerificationBanner status={verification} />
        {children}
      </div>
    </div>
  );
}
