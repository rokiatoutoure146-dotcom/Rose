'use client'

import Image from 'next/image'
import { Check } from 'lucide-react'
import { DELIVERY_LABELS, ORDER_STATUSES, PAYMENT_LABELS, UNIQUE_SIZE, formatDate, formatPrice, sizeLabel, statusClass, statusLabel } from '@/lib/catalog'
import type { Order, Settings } from '@/lib/types'
import { card } from '@/lib/ui'
import { cn } from '@/lib/utils'
import { OrderTotals } from './order-totals'

export function waLink(number: string, text: string) {
  return `https://wa.me/${number.replace(/\D/g, '')}?text=${encodeURIComponent(text)}`
}

export function orderMessage(order: Order) {
  const lines = order.items
    .map((i) => `• ${i.name} (${i.color}${i.size !== UNIQUE_SIZE ? `, ${sizeLabel(i.sizeType)} ${i.size}` : ''}) × ${i.qty} = ${formatPrice(i.unitPrice * i.qty)}`)
    .join('\n')
  const addr = order.deliveryMethod === 'retrait' ? 'Retrait en boutique' : `${order.customer.address}, ${order.customer.quarter}, ${order.customer.city}`
  return `Bonjour VESTA ! 👋\nJe confirme ma commande *${order.id}* :\n\n${lines}\n\nSous-total : ${formatPrice(order.subtotal)}\nLivraison (${DELIVERY_LABELS[order.deliveryMethod]}) : ${order.deliveryFee ? formatPrice(order.deliveryFee) : 'Gratuit'}${order.discount ? `\nRéduction : -${formatPrice(order.discount)}` : ''}\n*Total : ${formatPrice(order.total)}*\n\nNom : ${order.customer.fullName}\nTéléphone : ${order.customer.phone}\nAdresse : ${addr}${order.paymentMethod ? `\nPaiement : ${PAYMENT_LABELS[order.paymentMethod]}` : ''}${order.paymentMethod && order.paymentMethod !== 'especes' ? '\nAprès paiement, envoyez la capture ici sur WhatsApp.' : ''}${order.customer.notes ? `\nInstructions : ${order.customer.notes}` : ''}`
}

export function StatusBadge({ status }: { status: Order['status'] }) {
  return <span className={cn('inline-flex rounded-full px-3 py-1 text-xs font-bold', statusClass(status))}>{statusLabel(status)}</span>
}

export function StatusTimeline({ order }: { order: Order }) {
  if (order.status === 'annulee') {
    return <p className="rounded-xl bg-muted px-4 py-3 text-sm">Cette commande a été annulée le {formatDate(order.history.at(-1)!.date, true)}.</p>
  }
  const steps = ORDER_STATUSES.filter((s) => s.value !== 'annulee')
  const current = steps.findIndex((s) => s.value === order.status)
  return (
    <ol className="grid grid-cols-5 gap-1" aria-label="Suivi de la commande">
      {steps.map((s, i) => {
        const done = i <= current
        const date = order.history.findLast((h) => h.status === s.value)?.date
        return (
          <li key={s.value} className="flex flex-col items-center gap-2 text-center" aria-current={i === current ? 'step' : undefined}>
            <div className="relative flex w-full items-center justify-center">
              {i > 0 && <span className={cn('absolute right-1/2 top-1/2 h-0.5 w-full -translate-y-1/2', i <= current ? 'bg-primary' : 'bg-border')} aria-hidden="true" />}
              <span className={cn('relative z-10 flex size-8 items-center justify-center rounded-full border-2 text-xs font-bold', done ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-background text-muted-foreground')}>
                {done ? <Check className="size-4" aria-hidden="true" /> : i + 1}
              </span>
            </div>
            <span className={cn('text-[11px] font-semibold leading-tight md:text-xs', done ? 'text-foreground' : 'text-muted-foreground')}>{s.label}</span>
            {date && <span className="hidden text-[10px] text-muted-foreground md:block">{formatDate(date)}</span>}
          </li>
        )
      })}
    </ol>
  )
}

export function OrderDetail({ order, settings }: { order: Order; settings: Settings }) {
  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
      <div className="flex flex-col gap-5">
        <section className={cn(card, 'flex flex-col gap-5 p-5')}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg">Statut de la commande</h2>
            <StatusBadge status={order.status} />
          </div>
          <StatusTimeline order={order} />
        </section>
        <section className={cn(card, 'p-5')}>
          <h2 className="mb-2 text-lg">Articles commandés</h2>
          <ul className="flex flex-col divide-y divide-border">
            {order.items.map((i) => (
              <li key={`${i.productId}-${i.color}-${i.size}`} className="flex items-center gap-3 py-3">
                <span className="relative aspect-[4/5] w-14 shrink-0 overflow-hidden rounded-lg bg-muted">
                  {i.image && <Image src={i.image} alt="" fill sizes="56px" className="object-cover" unoptimized={i.image.startsWith('data:')} />}
                </span>
                <div className="min-w-0 flex-1 text-sm">
                  <p className="truncate font-semibold">{i.name}</p>
                  <p className="text-xs text-muted-foreground">
                    Réf. {i.ref} · {i.color}{i.size !== UNIQUE_SIZE && ` · ${sizeLabel(i.sizeType)} ${i.size}`} · {i.qty} × {formatPrice(i.unitPrice)}
                  </p>
                </div>
                <span className="text-sm font-bold">{formatPrice(i.unitPrice * i.qty)}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
      <div className="flex flex-col gap-5">
        <section className={cn(card, 'flex flex-col gap-4 p-5')}>
          <h2 className="text-lg">Montant</h2>
          <OrderTotals subtotal={order.subtotal} delivery={order.deliveryFee} discount={order.discount} total={order.total} promoCode={order.promoCode} deliveryLabel={DELIVERY_LABELS[order.deliveryMethod]} />
        </section>
        <section className={cn(card, 'flex flex-col gap-2 p-5 text-sm leading-relaxed')}>
          <h2 className="text-lg">{DELIVERY_LABELS[order.deliveryMethod]}</h2>
          <p><strong>{order.customer.fullName}</strong><br />{order.customer.phone}{order.customer.email && <><br />{order.customer.email}</>}</p>
          <p className="text-muted-foreground">
            {order.deliveryMethod === 'retrait' ? `À retirer : ${settings.address}` : `${order.customer.address}, ${order.customer.quarter}, ${order.customer.city}`}
          </p>
          {order.paymentMethod && <p className="text-sm"><strong>Paiement :</strong> {PAYMENT_LABELS[order.paymentMethod]}</p>}
          {order.customer.notes && <p className="text-muted-foreground">« {order.customer.notes} »</p>}
        </section>
      </div>
    </div>
  )
}
