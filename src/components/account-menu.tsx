'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { authClient } from '@/lib/auth-client';

export function AccountMenu() {
  const router = useRouter();
  const { data: session, isPending } = authClient.useSession();

  if (isPending) return <span className="w-16 text-sm text-muted" aria-hidden />;

  if (!session) {
    return (
      <Link href="/connexion" className="shrink-0 text-sm hover:text-accent">
        Connexion
      </Link>
    );
  }

  async function handleSignOut() {
    await authClient.signOut();
    router.push('/');
    router.refresh();
  }

  return (
    <div className="flex shrink-0 items-center gap-3 text-sm">
      {session.user.role === 'acheteur' && (
        <Link href="/vendre" className="hover:text-accent">
          Vendre
        </Link>
      )}
      {(session.user.role === 'vendeur' || session.user.role === 'admin') && (
        <Link href="/vendeur" className="hover:text-accent">
          Espace vendeur
        </Link>
      )}
      {session.user.role === 'admin' && (
        <Link href="/admin" className="hover:text-accent">
          Administration
        </Link>
      )}
      <Link href="/commandes" className="hover:text-accent">
        {session.user.name}
      </Link>
      <button type="button" onClick={handleSignOut} className="text-muted hover:text-accent">
        Déconnexion
      </button>
    </div>
  );
}
