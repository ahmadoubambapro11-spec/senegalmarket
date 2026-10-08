import type { Metadata } from 'next';
import Link from 'next/link';
import { requireSeller } from '@/lib/auth-guards';
import { getSellerReviews } from '@/lib/seller/queries';

export const metadata: Metadata = { title: 'Avis clients', robots: { index: false } };

export default async function SellerReviewsPage() {
  const session = await requireSeller();
  const reviews = await getSellerReviews(session.user.id);

  return (
    <div>
      <h1 className="font-display text-2xl font-extrabold">Avis clients</h1>

      {reviews.length === 0 ? (
        <p className="mt-8 text-muted">
          Aucun avis pour le moment — un avis nécessite un achat livré, donc il faut d'abord des
          commandes payées et livrées.
        </p>
      ) : (
        <ul className="mt-8 divide-y divide-border border-y border-border">
          {reviews.map((review) => (
            <li key={review.id} className="py-4">
              <div className="flex items-center justify-between">
                <Link href={`/produits/${review.productSlug}`} className="font-medium hover:text-accent">
                  {review.productName}
                </Link>
                <span className="text-sm text-accent">{'★'.repeat(review.rating)}{'☆'.repeat(5 - review.rating)}</span>
              </div>
              <p className="text-sm text-muted">
                {review.authorName} · {new Date(review.createdAt).toLocaleDateString('fr-FR')}
              </p>
              {review.body && <p className="mt-2 text-sm">{review.body}</p>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
