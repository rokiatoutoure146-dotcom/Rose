import type { Metadata } from 'next'
import { Suspense } from 'react'
import { InfoView } from '@/components/vesta/info-view'

export const dynamicParams = false

export const metadata: Metadata = { title: 'Informations' }

export function generateStaticParams() {
  return ['livraison', 'conditions', 'confidentialite', 'retours'].map((slug) => ({ slug }))
}

export default function InfoPage() {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-muted" />}>
      <InfoView />
    </Suspense>
  )
}
