import type { Metadata } from 'next'
import { Suspense } from 'react'
import { CollectionView } from '@/components/vesta/catalog-view'
import { COLLECTION_GROUPS, GROUP_LABELS } from '@/lib/catalog'

export const dynamicParams = false

export function generateStaticParams() {
  return COLLECTION_GROUPS.map((group) => ({ group }))
}

export async function generateMetadata({ params }: { params: Promise<{ group: string }> }): Promise<Metadata> {
  const { group } = await params
  const title = COLLECTION_GROUPS.includes(group as keyof typeof GROUP_LABELS) ? GROUP_LABELS[group as keyof typeof GROUP_LABELS] : 'Collection'
  return {
    title,
    description: `Découvrez la collection ${title.toLowerCase()} de la boutique VESTA.`,
  }
}

export default function CollectionPage() {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-muted" />}>
      <CollectionView />
    </Suspense>
  )
}
