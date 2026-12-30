import type { Metadata } from 'next'
import { Suspense } from 'react'
import { ShopView } from '@/components/vesta/shop-view'

export const metadata: Metadata = { title: 'Boutique', description: 'Tous les articles VESTA : vêtements, chaussures et accessoires.' }

export default function BoutiquePage() {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-muted" />}>
      <ShopView />
    </Suspense>
  )
}
