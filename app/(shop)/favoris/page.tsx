import type { Metadata } from 'next'
import { FavoritesView } from '@/components/vesta/favorites-view'

export const metadata: Metadata = { title: 'Mes favoris' }

export default function FavorisPage() {
  return <FavoritesView />
}
