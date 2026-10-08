import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth-guards';
import { becomeSellerAction } from '@/lib/seller/onboarding';

export const metadata: Metadata = { title: 'Vendre sur Senegal Market', robots: { index: false } };

export default async function BecomeSellerPage() {
  const session = await getSession();
  if (!session) redirect('/connexion?next=/vendre');
  if (session.user.role === 'vendeur' || session.user.role === 'admin') redirect('/vendeur');

  return (
    <main className="mx-auto max-w-lg px-6 py-12">
      <h1 className="font-display text-2xl font-extrabold">Vendre sur Senegal Market</h1>
      <p className="mt-2 text-sm text-muted">
        Deux façons de vendre : en tant que particulier, pour écouler des affaires que vous
        n'utilisez plus, ou en tant que boutique, pour une activité commerciale régulière.
      </p>

      <form action={becomeSellerAction} className="mt-8 grid gap-6">
        <fieldset className="grid gap-3">
          <legend className="text-sm font-medium">Vous vendez en tant que…</legend>

          <label className="flex items-start gap-3 rounded-[--radius-card] border border-border p-4 text-sm has-[:checked]:border-accent">
            <input type="radio" name="sellerType" value="particulier" defaultChecked className="mt-0.5" />
            <span>
              <span className="block font-medium">Particulier</span>
              <span className="block text-muted">
                Vous revendez ponctuellement des articles personnels — pas de nom de boutique
                requis, pas de badge « Vendeur Vérifié » (réservé aux boutiques).
              </span>
            </span>
          </label>

          <label className="flex items-start gap-3 rounded-[--radius-card] border border-border p-4 text-sm has-[:checked]:border-accent">
            <input type="radio" name="sellerType" value="professionnel" className="mt-0.5" />
            <span>
              <span className="block font-medium">Boutique</span>
              <span className="block text-muted">
                Activité commerciale régulière — nom de boutique requis, éligible au badge «
                Vendeur Vérifié ».
              </span>
            </span>
          </label>
        </fieldset>

        <label className="grid gap-1 text-sm">
          <span className="text-muted">Nom de la boutique (requis si vous vendez comme boutique)</span>
          <input
            type="text"
            name="shopName"
            minLength={2}
            maxLength={200}
            className="rounded-md border border-border bg-surface px-3 py-2"
          />
        </label>

        <label className="grid gap-1 text-sm">
          <span className="text-muted">WhatsApp (facultatif — permet aux acheteurs de vous contacter)</span>
          <input
            type="tel"
            name="whatsapp"
            placeholder="+221771234567"
            className="rounded-md border border-border bg-surface px-3 py-2"
          />
        </label>

        <button
          type="submit"
          className="mt-2 w-fit rounded-md bg-accent px-6 py-2.5 font-medium text-white transition hover:opacity-90"
        >
          Commencer à vendre
        </button>
      </form>
    </main>
  );
}
