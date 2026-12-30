import type { Metadata } from 'next'
import { CartView } from '@/components/vesta/cart-view'

export const metadata: Metadata = { title: 'Mon panier' }

export default function PanierPage() {
  return <CartView />
}
