import { formatXof } from '@/lib/core/money';
import { computeOrderTotals } from '@/lib/core/pricing';

// Démonstration du socle : le calcul s'exécute côté serveur, au rendu.
// Cette page sera remplacée par le catalogue en phase 2.
const demo = computeOrderTotals(
  [
    { unitPriceXof: 12_000, qty: 2 },
    { unitPriceXof: 3_500, qty: 1 },
  ],
  2_000,
);

export default function Home() {
  return (
    <main className="mx-auto max-w-2xl px-6 py-16">
      <h1 className="font-display text-3xl font-extrabold text-accent">
        Senegal<span className="text-ink"> Market</span>
      </h1>
      <p className="mt-2 text-muted">Socle technique en place. Le catalogue arrive en phase 2.</p>

      <section className="mt-10 rounded-[--radius-card] border border-border bg-surface p-6">
        <h2 className="font-display text-lg font-bold">Calcul serveur — exemple</h2>
        <dl className="mt-4 space-y-1 text-sm">
          <div className="flex justify-between">
            <dt className="text-muted">Sous-total</dt>
            <dd>{formatXof(demo.subtotalXof)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted">Livraison</dt>
            <dd>{formatXof(demo.deliveryFeeXof)}</dd>
          </div>
          <div className="flex justify-between border-t border-border pt-1 font-semibold">
            <dt>Total</dt>
            <dd>{formatXof(demo.totalXof)}</dd>
          </div>
          <div className="flex justify-between pt-2 text-muted">
            <dt>Commission plateforme</dt>
            <dd>{formatXof(demo.commissionXof)}</dd>
          </div>
          <div className="flex justify-between text-muted">
            <dt>Net vendeur</dt>
            <dd>{formatXof(demo.sellerNetXof)}</dd>
          </div>
        </dl>
      </section>
    </main>
  );
}
