import Link from 'next/link';
import { AccountMenu } from '@/components/account-menu';

export function SiteHeader() {
  return (
    <header className="border-b border-border bg-surface">
      <div className="mx-auto max-w-6xl px-4 py-3 sm:px-6 sm:py-4">
        <div className="flex items-center gap-3 sm:gap-4">
          <Link href="/" className="shrink-0 font-display text-lg font-extrabold text-accent sm:text-xl">
            Senegal<span className="text-ink"> Market</span>
          </Link>

          <form action="/recherche" method="get" className="hidden flex-1 sm:block">
            <input
              type="search"
              name="q"
              placeholder="Rechercher un produit…"
              className="w-full rounded-full border border-border bg-bg px-4 py-2 text-sm focus:border-accent focus:outline-none"
            />
          </form>

          <div className="ml-auto flex flex-wrap items-center justify-end gap-3 sm:ml-0 sm:gap-4">
            <Link href="/panier" className="shrink-0 text-sm hover:text-accent">
              Panier
            </Link>
            <AccountMenu />
          </div>
        </div>

        <form action="/recherche" method="get" className="mt-3 sm:hidden">
          <input
            type="search"
            name="q"
            placeholder="Rechercher un produit…"
            className="w-full rounded-full border border-border bg-bg px-4 py-2 text-sm focus:border-accent focus:outline-none"
          />
        </form>
      </div>
    </header>
  );
}
