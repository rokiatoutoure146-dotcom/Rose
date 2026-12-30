'use client'

import { Heart, ShoppingBag, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { toggleFavorite, useHydrated, useVesta } from '@/lib/store'
import { btn } from '@/lib/ui'
import { EmptyState } from './empty-state'
import { ProductGrid, quickAdd } from './product-card'

export function FavoritesView() {
  const { favorites, products } = useVesta()
  const hydrated = useHydrated()
  const list = hydrated ? favorites.map((id) => products.find((p) => p.id === id && p.published)).filter((p) => !!p) : []

  if (!hydrated) return <div className="h-96 animate-pulse rounded-3xl bg-muted" />

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl md:text-4xl">Mes favoris</h1>
          <p className="text-sm text-muted-foreground">{list.length} article{list.length > 1 ? 's' : ''} sauvegardé{list.length > 1 ? 's' : ''} sur cet appareil</p>
        </div>
        {list.length > 0 && (
          <div className="flex gap-2">
            <button
              type="button"
              className={btn.primary}
              onClick={() => list.forEach((p) => quickAdd(p))}
            >
              <ShoppingBag aria-hidden="true" />
              Tout ajouter au panier
            </button>
            <button
              type="button"
              className={btn.danger}
              onClick={() => {
                list.forEach((p) => toggleFavorite(p.id))
                toast.success('Liste de favoris vidée')
              }}
            >
              <Trash2 aria-hidden="true" />
              Vider
            </button>
          </div>
        )}
      </div>
      {list.length === 0 ? (
        <EmptyState
          icon={Heart}
          title="Votre liste de favoris est vide"
          text="Touchez le cœur sur un article pour le garder de côté. Vos coups de cœur restent enregistrés, même après fermeture de l'application."
        />
      ) : (
        <ProductGrid products={list} />
      )}
    </div>
  )
}
