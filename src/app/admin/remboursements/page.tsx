import type { Metadata } from 'next';
import { formatXof } from '@/lib/core/money';
import { approveRefundAction, markRefundedAction, rejectRefundAction } from '@/lib/refunds/actions';
import { getAllRefundRequests, REFUND_STATUS_LABELS } from '@/lib/refunds/queries';

export const metadata: Metadata = { title: 'Remboursements', robots: { index: false } };

function whatsappLink(rawNumber: string, message: string): string {
  const digits = rawNumber.replace(/[^0-9]/g, '');
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export default async function AdminRefundsPage() {
  const requests = await getAllRefundRequests();

  return (
    <div>
      <h1 className="font-display text-2xl font-extrabold">Remboursements</h1>
      <p className="mt-1 text-sm text-muted">
        PayDunya n'expose pas d'API de remboursement vérifiée pour l'instant (voir
        docs/ROADMAP.md) — le virement au client se fait manuellement via le dashboard PayDunya.
        « Marquer comme remboursé » confirme que ce virement a bien été effectué.
      </p>

      {requests.length === 0 ? (
        <p className="mt-8 text-muted">Aucune demande de remboursement.</p>
      ) : (
        <ul className="mt-8 divide-y divide-border border-y border-border">
          {requests.map((request) => (
            <li key={request.id} className="grid gap-2 py-4 text-sm">
              <div className="flex items-center justify-between">
                <span className="font-medium">
                  {request.orderReference} <span className="text-muted">— {request.shopName}</span>
                </span>
                <span>{formatXof(request.totalXof)}</span>
              </div>
              <p className="text-muted">{request.buyerName}</p>
              <p>{request.reason}</p>

              {request.status === 'approuve' && (
                <div className="grid gap-2 rounded-[--radius-card] border border-accent bg-accent/5 p-4">
                  <p className="font-medium">Virement manuel à effectuer</p>
                  <ul className="grid gap-1 text-sm">
                    <li>
                      Montant exact : <strong>{formatXof(request.totalXof)}</strong>
                    </li>
                    <li>
                      Client à rembourser :{' '}
                      <a
                        href={whatsappLink(
                          request.buyerPhone,
                          `Bonjour, votre remboursement pour la commande ${request.orderReference} (${formatXof(request.totalXof)}) est en cours de traitement.`,
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-accent hover:underline"
                      >
                        {request.buyerPhone} (WhatsApp)
                      </a>
                    </li>
                    <li>Méthode de paiement d'origine : {request.paymentMethod ?? 'non renseignée'}</li>
                    <li>Référence PayDunya : {request.paymentProviderRef ?? 'non renseignée'}</li>
                  </ul>
                  <p className="text-xs text-muted">
                    1. Effectuer le virement manuellement au numéro ci-dessus, pour le montant exact, via le
                    dashboard PayDunya (référence ci-dessus pour retrouver la transaction). 2. Une fois le
                    virement confirmé reçu par le client, cliquer « Marquer comme remboursé ».
                  </p>
                </div>
              )}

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

                {request.status === 'approuve' && (
                  <form action={markRefundedAction}>
                    <input type="hidden" name="requestId" value={request.id} />
                    <button
                      type="submit"
                      className="rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-white hover:opacity-90"
                    >
                      Marquer comme remboursé
                    </button>
                  </form>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
