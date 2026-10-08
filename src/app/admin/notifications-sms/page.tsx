import type { Metadata } from 'next';
import { retrySmsNotificationAction } from '@/lib/admin/actions';
import { getSmsNotificationIssues, SMS_NOTIFICATION_TYPE_LABELS } from '@/lib/admin/queries';

export const metadata: Metadata = { title: 'Notifications SMS', robots: { index: false } };

const STATUS_LABELS: Record<string, string> = {
  en_attente: 'Bloqué (aucune réponse d’Orange reçue)',
  echoue: 'Échoué',
};

export default async function AdminSmsNotificationsPage() {
  const issues = await getSmsNotificationIssues();

  return (
    <div>
      <h1 className="font-display text-2xl font-extrabold">Notifications SMS ({issues.length})</h1>
      <p className="mt-1 text-sm text-muted">
        SMS échoués, ou restés sans réponse d'Orange plus de 10 minutes — un changement de statut de
        commande n'attend jamais l'envoi du SMS, donc ces incidents n'ont bloqué aucune commande.
      </p>

      {issues.length === 0 ? (
        <p className="mt-8 text-muted">Aucun incident de notification SMS.</p>
      ) : (
        <ul className="mt-8 divide-y divide-border border-y border-border">
          {issues.map((issue) => (
            <li key={issue.id} className="grid gap-2 py-4 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium">
                  {issue.orderReference}
                  <span className="text-muted"> — {SMS_NOTIFICATION_TYPE_LABELS[issue.type] ?? issue.type}</span>
                </span>
                <span className="text-muted">{new Date(issue.createdAt).toLocaleString('fr-FR')}</span>
              </div>
              <p className="text-muted">Numéro : {issue.phone}</p>
              <p className="text-muted">{STATUS_LABELS[issue.status] ?? issue.status}</p>
              {issue.errorMessage && <p className="text-accent">{issue.errorMessage}</p>}

              <form action={retrySmsNotificationAction}>
                <input type="hidden" name="notificationId" value={issue.id} />
                <button
                  type="submit"
                  className="mt-1 w-fit rounded-md border border-border px-3 py-1.5 text-xs hover:border-accent hover:text-accent"
                >
                  Renvoyer
                </button>
              </form>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
