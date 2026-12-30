import type { Metadata } from 'next'
import { Suspense } from 'react'
import { AccountView } from '@/components/vesta/account-view'

export const metadata: Metadata = { title: 'Mon compte' }

export default function ComptePage() {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-muted" />}>
      <AccountView />
    </Suspense>
  )
}
