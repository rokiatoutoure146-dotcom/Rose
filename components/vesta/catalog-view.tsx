'use client'

import { useParams } from 'next/navigation'
import { PackageX } from 'lucide-react'
import { COLLECTION_GROUPS, GROUP_LABELS } from '@/lib/catalog'
import type { CategoryGroup } from '@/lib/types'
import { useHydrated, useVesta } from '@/lib/store'
import { EmptyState } from './empty-state'
import { ShopView } from './shop-view'

const GROUP_DESCRIPTIONS: Partial<Record<CategoryGroup, string>> = {
  vetements: 'Robes, ensembles, chemises, pantalons, jupes, vestes et t-shirts sélectionnés pour toutes les silhouettes.',
  chaussures: 'Escarpins, baskets et sandales disponibles en pointures 36 à 45, selon les modèles.',
  accessoires: 'Sacs, bijoux, montres et pièces tendance pour parfaire chaque tenue.',
}

function CatalogSkeleton() {
  return <div className="h-96 animate-pulse rounded-3xl bg-muted" />
}

export function CategoryView() {
  const { slug } = useParams<{ slug: string }>()
  const { categories } = useVesta()
  const hydrated = useHydrated()

  if (!hydrated) return <CatalogSkeleton />

  const category = categories.find((c) => c.slug === slug)
  if (!category || !category.visible) {
    return (
      <EmptyState
        icon={PackageX}
        title="Catégorie introuvable"
        text="Cette catégorie n'existe pas ou n'est plus disponible pour le moment."
        actionLabel="Retour à la boutique"
      />
    )
  }

  return (
    <ShopView
      categorySlug={category.slug}
      eyebrow="Catégorie"
      title={category.name}
      description={`Découvrez tous les articles ${category.name.toLowerCase()} disponibles chez VESTA.`}
    />
  )
}

export function CollectionView() {
  const { group } = useParams<{ group: string }>()
  const { categories } = useVesta()
  const hydrated = useHydrated()

  if (!hydrated) return <CatalogSkeleton />

  const isCollection = (COLLECTION_GROUPS as string[]).includes(group)
  if (!isCollection) {
    return (
      <EmptyState
        icon={PackageX}
        title="Collection introuvable"
        text="Cette collection n'existe pas ou n'est plus disponible pour le moment."
        actionLabel="Retour à la boutique"
      />
    )
  }

  const groupSlug = group as CategoryGroup
  const productsCount = categories.filter((c) => c.group === groupSlug && c.visible).length
  if (productsCount === 0) {
    return (
      <EmptyState
        icon={PackageX}
        title="Collection vide"
        text="Aucun article n'est encore référencé dans cette collection."
        actionLabel="Retour à la boutique"
      />
    )
  }

  return (
    <ShopView
      groupSlug={groupSlug}
      eyebrow="Collection"
      title={GROUP_LABELS[groupSlug]}
      description={GROUP_DESCRIPTIONS[groupSlug]}
    />
  )
}
