import type { Metadata } from 'next'
import { CheckoutView } from '@/components/vesta/checkout-view'

export const metadata: Metadata = { title: 'Finaliser ma commande' }

export default function CommandePage() {
  return <CheckoutView />
}
