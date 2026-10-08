import type { Metadata } from 'next';
import { requireSeller } from '@/lib/auth-guards';
import { formatXof } from '@/lib/core/money';
import { approveRefundAction, rejectRefundAction } from '@/lib/refunds/actions';
import { getSellerRefundRequests, REFUND_STATUS_LABELS } from '@/lib/refunds/queries';

export const metadata: Metadata = { title: 'Remboursements', robots: { index: false } };

export default async function SellerRefundsPage() {
  const session = await requireSeller();
  const requests = await getSellerRefundRequests(session.user.id);

  return (
    <div>
      <h1 className="font-display text-2xl font-extrabold">Remboursements</h1>
      <p className="mt-1 text-sm text-muted">
        Vous jugez de la légitimité de la demande. Une fois approuvée, le virement est exécuté par
        la plateforme (les paiements transitent par son compte PayDunya, pas le vôtre).
      </p>

      {requests.length === 0 ? (
        <p className="mt-8 text-muted">Aucune demande de remboursement.</p>
      ) : (
        <ul className="mt-8 divide-y divide-border border-y border-border">
          {requests.map((request) => (
            <li key={request.id} className="grid gap-2 py-4 text-sm">
              <div className="flex items-center justify-between">
                <span className="font-medium">{request.orderReference}</span>
                <span>{formatXof(request.totalXof)}</span>
              </div>
              <p className="text-muted">{request.buyerName}</p>
              <p>{request.reason}</p>
              <div className="flex items-center gap-3">
                <span className="text-muted">{REFUND_STATUS_LABELS[request.status] ?? request.status}</span>
                {request.status === 'en_attente' && (
                  <>
                    <form action={approveRefundAction}>
                      <input type="hidden" name="requestId" value={request.id} />
                      <button
                        type="submit"
                        className="rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-white hover:opacity-90"
                      >
                        Approuver
                      </button>
                    </form>
                    <form action={rejectRefundAction}>
                      <input type="hidden" name="requestId" value={request.id} />
                      <button
                        type="submit"
                        className="rounded-md border border-border px-3 py-1.5 text-xs hover:border-accent hover:text-accent"
                      >
                        Rejeter
                      </button>
                    </form>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
