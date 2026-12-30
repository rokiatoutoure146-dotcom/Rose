'use client'

import { Check, Star, Trash2, X } from 'lucide-react'
import { toast } from 'sonner'
import { formatDate } from '@/lib/catalog'
import { deleteReview, setReviewApproved, useVesta } from '@/lib/store'
import { btn } from '@/lib/ui'
import { cn } from '@/lib/utils'

export function AdminReviews() {
  const { reviews, products } = useVesta()
  const productName = (id: string) => products.find((p) => p.id === id)?.name ?? 'Produit supprimé'
  const pending = reviews.filter((r) => !r.approved)
  const approved = reviews.filter((r) => r.approved)

  return (
    <div className="flex flex-col gap-5">
      <div className="rounded-3xl border border-border bg-card p-4 shadow-sm">
        <h2 className="text-lg font-extrabold">Avis clients</h2>
        <p className="text-sm text-muted-foreground">{pending.length} avis en attente de validation, {approved.length} publié{approved.length > 1 ? 's' : ''}.</p>
      </div>

      {reviews.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">Aucun avis pour le moment.</div>
      ) : (
        <ul className="grid gap-3">
          {[...pending, ...approved].map((review) => (
            <li key={review.id} className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm sm:flex-row sm:items-start">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <strong className="text-sm">{review.author}</strong>
                  <span className="flex items-center gap-0.5 text-primary" aria-label={`${review.rating} sur 5`}>
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star key={i} className="size-3.5" fill={i < review.rating ? 'currentColor' : 'none'} aria-hidden="true" />
                    ))}
                  </span>
                  <span className={cn('rounded-full px-2 py-0.5 text-[10px] font-bold uppercase', review.approved ? 'bg-secondary/10 text-secondary' : 'bg-accent/30 text-foreground')}>
                    {review.approved ? 'Publié' : 'En attente'}
                  </span>
                </div>
                <p className="mt-1 text-xs font-semibold text-primary">{productName(review.productId)}</p>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{review.comment}</p>
                <p className="mt-2 text-xs text-muted-foreground">{formatDate(review.createdAt, true)}</p>
              </div>
              <div className="flex shrink-0 flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setReviewApproved(review.id, !review.approved)
                    toast.success(review.approved ? 'Avis masqué.' : 'Avis publié.')
                  }}
                  className={cn(btn.sm, review.approved ? '' : 'border-primary bg-primary text-primary-foreground')}
                >
                  {review.approved ? <><X aria-hidden="true" /> Masquer</> : <><Check aria-hidden="true" /> Publier</>}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    deleteReview(review.id)
                    toast.success('Avis supprimé.')
                  }}
                  className={btn.danger}
                  aria-label="Supprimer l'avis"
                >
                  <Trash2 aria-hidden="true" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
