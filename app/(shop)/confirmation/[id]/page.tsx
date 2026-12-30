import type { Metadata } from 'next'
import { ConfirmationView } from '@/components/vesta/confirmation-view'

export const metadata: Metadata = { title: 'Commande confirmée' }

export default function ConfirmationPage() {
  return <ConfirmationView />
}
