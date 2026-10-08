import { requestVerificationAction } from '@/lib/seller/actions';
import type { SellerVerificationStatus } from '@/lib/seller/queries';

export function VerificationBanner({ status }: { status: SellerVerificationStatus | null }) {
  if (!status || status.verifiedAt || status.sellerType === 'particulier') return null;

  if (status.verificationRequestedAt) {
    return (
      <div className="mb-6 rounded-[--radius-card] border border-border bg-surface p-4 text-sm">
        <p className="font-medium">Demande de vérification envoyée</p>
        <p className="mt-1 text-muted">
          Votre demande de badge « Vendeur Vérifié » est en cours d'examen par notre équipe.
        </p>
      </div>
    );
  }

  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-[--radius-card] border border-accent bg-surface p-4 text-sm">
      <div>
        <p className="font-medium">Devenez Vendeur Vérifié</p>
        <p className="mt-1 text-muted">
          Le badge rassure les acheteurs et met votre boutique en avant dans le catalogue.
        </p>
      </div>
      <form action={requestVerificationAction}>
        <button
          type="submit"
          className="shrink-0 rounded-md bg-accent px-4 py-2 font-medium text-white transition hover:opacity-90"
        >
          Demander la vérification
        </button>
      </form>
    </div>
  );
}
