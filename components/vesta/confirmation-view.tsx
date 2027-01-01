'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'
import { CheckCircle2, MessageCircle, PackageSearch } from 'lucide-react'
import { PAYMENT_LABELS, formatDate, formatPrice } from '@/lib/catalog'
import { useHydrated, useVesta } from '@/lib/store'
import { btn } from '@/lib/ui'
import { cn } from '@/lib/utils'
import { EmptyState } from './empty-state'
import { OrderDetail, orderMessage, waLink } from './order-detail'

export function ConfirmationView() {
  const { id } = useParams<{ id: string }>()
  const { orders, settings, session } = useVesta()
  const hydrated = useHydrated()
  const order = orders.find((o) => o.id === id)

  if (!hydrated) return <div className="h-96 animate-pulse rounded-3xl bg-muted" />
  if (!order) return <EmptyState icon={PackageSearch} title="Commande introuvable" text="Ce numéro de commande n'existe pas sur cet appareil." />

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col items-center gap-4 rounded-3xl bg-vesta-gradient px-6 py-10 text-center text-primary-foreground">
        <span className="flex size-16 animate-rise items-center justify-center rounded-full bg-background text-primary">
          <CheckCircle2 className="size-9" aria-hidden="true" />
        </span>
        <h1 className="text-balance text-3xl md:text-4xl">Merci {order.customer.fullName.split(' ')[0]}, votre commande est enregistrée !</h1>
        <p className="text-sm text-primary-foreground/85">
          Commande n° <strong className="font-heading text-lg text-primary-foreground">{order.id}</strong> · {formatDate(order.createdAt, true)} · {formatPrice(order.total)}
        </p>
        <p className="max-w-lg text-pretty text-sm leading-relaxed text-primary-foreground/85">
          {order.paymentMethod && order.paymentMethod !== 'especes'
            ? `Réglez ${formatPrice(order.total)} par ${PAYMENT_LABELS[order.paymentMethod]}, puis envoyez la capture du paiement sur WhatsApp avec vos informations.`
            : 'Envoyez-nous le récapitulatif sur WhatsApp pour accélérer la confirmation. Le paiement se fait à la livraison ou au retrait.'}
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <a href={waLink(settings.whatsapp, orderMessage(order))} target="_blank" rel="noopener noreferrer" className={cn(btn.primary, 'h-12 bg-background text-foreground hover:bg-background/90')}>
            <MessageCircle aria-hidden="true" />
            {order.paymentMethod && order.paymentMethod !== 'especes' ? 'Envoyer commande + capture' : 'Envoyer sur WhatsApp'}
          </a>
          <Link href="/boutique" className={cn(btn.outline, 'h-12 border-background/40 bg-transparent text-primary-foreground hover:border-background hover:text-primary-foreground')}>
            Continuer mes achats
          </Link>
        </div>
        {session.userId && <Link href="/compte" className="text-sm font-semibold underline underline-offset-4">Suivre mes commandes</Link>}
      </section>
      <OrderDetail order={order} settings={settings} />
    </div>
  )
}
