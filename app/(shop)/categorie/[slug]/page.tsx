import type { Metadata } from 'next'
import { Suspense } from 'react'
import { CategoryView } from '@/components/vesta/catalog-view'
import { seedCategories } from '@/lib/seed'

export const dynamicParams = false

export function generateStaticParams() {
  return seedCategories.filter((c) => c.visible).map((c) => ({ slug: c.slug }))
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  const category = seedCategories.find((c) => c.slug === slug)
  return {
    title: category?.name ?? 'Catégorie',
    description: category
      ? `Découvrez tous les articles ${category.name.toLowerCase()} disponibles chez VESTA.`
      : 'Catégories de la boutique VESTA.',
  }
}

export default function CategoryPage() {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-muted" />}>
      <CategoryView />
    </Suspense>
  )
}
