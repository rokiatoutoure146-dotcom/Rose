'use client'

import Image from 'next/image'
import { PackageOpen } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { DELIVERY_LABELS, ORDER_STATUSES, PAYMENT_LABELS, formatDate, formatPrice, statusClass, statusLabel } from '@/lib/catalog'
import { updateOrderStatus, useVesta } from '@/lib/store'
import type { Order } from '@/lib/types'
import { btn, field } from '@/lib/ui'
import { cn } from '@/lib/utils'

function OrderCard({ order }: { order: Order }) {
  const [open, setOpen] = useState(false)
  const changeStatus = async (status: Order['status']) => {
    const res = await updateOrderStatus(order.id, status)
    if (!res.ok) toast.error(res.message)
    else toast.success(`Commande ${order.id} : ${statusLabel(status)}.`)
  }

  return (
    <li className="rounded-2xl border border-border bg-card p-4 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">{order.id}</p>
          <h3 className="text-base font-extrabold">{order.customer.fullName || 'Client'}</h3>
          <p className="text-xs text-muted-foreground">{formatDate(order.createdAt, true)} · {DELIVERY_LABELS[order.deliveryMethod]}{order.paymentMethod ? ` · Paiement : ${PAYMENT_LABELS[order.paymentMethod]}` : ''}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className={cn('rounded-full px-3 py-1 text-xs font-bold', statusClass(order.status))}>{statusLabel(order.status)}</span>
          <span className="rounded-full bg-muted px-3 py-1 text-xs font-extrabold text-primary">{formatPrice(order.total)}</span>
        </div>
      </div>

      <div className="mt-3 grid gap-2 text-sm text-muted-foreground sm:grid-cols-2">
        <p>Tél : {order.customer.phone || '—'}</p>
        <p>{order.customer.city}{order.customer.quarter ? ` · ${order.customer.quarter}` : ''}</p>
        <p className="sm:col-span-2">{order.customer.address || 'Adresse non renseignée'}</p>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-2 text-sm font-semibold">
          Statut
          <select value={order.status} onChange={(e) => changeStatus(e.target.value as Order['status'])} className={cn(field, 'h-9 w-auto')}>
            {ORDER_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
        </label>
        <button type="button" onClick={() => setOpen((v) => !v)} className={cn(btn.sm, 'h-9')} aria-expanded={open}>
          {open ? 'Masquer le détail' : `Voir ${order.items.length} article${order.items.length > 1 ? 's' : ''}`}
        </button>
      </div>

      {open && (
        <div className="mt-4 rounded-2xl bg-muted/50 p-4">
          <ul className="flex flex-col gap-3">
            {order.items.map((item, i) => (
              <li key={`${item.productId}-${item.color}-${item.size}-${i}`} className="flex items-center gap-3">
                <div className="relative size-12 shrink-0 overflow-hidden rounded-lg bg-background">
                  <Image src={item.image || '/images/vesta-logo-sm.jpg'} alt="" fill sizes="48px" className="object-cover" unoptimized={item.image?.startsWith('data:')} />
                </div>
                <div className="min-w-0 flex-1 text-sm">
                  <p className="truncate font-bold">{item.name}</p>
                  <p className="text-xs text-muted-foreground">{item.ref} · {item.color} · {item.size} × {item.qty}</p>
                </div>
                <p className="text-sm font-bold">{formatPrice(item.unitPrice * item.qty)}</p>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex flex-col gap-1 border-t border-border pt-3 text-sm">
            <div className="flex justify-between"><span className="text-muted-foreground">Sous-total</span><span>{formatPrice(order.subtotal)}</span></div>
            {order.discount > 0 && <div className="flex justify-between text-secondary"><span>Promotion {order.promoCode ? `(${order.promoCode})` : ''}</span><span>-{formatPrice(order.discount)}</span></div>}
            <div className="flex justify-between"><span className="text-muted-foreground">Livraison</span><span>{order.deliveryFee === 0 ? 'Offerte' : formatPrice(order.deliveryFee)}</span></div>
            <div className="flex justify-between text-base font-extrabold"><span>Total</span><span className="text-primary">{formatPrice(order.total)}</span></div>
          </div>
          {order.customer.notes && <p className="mt-3 rounded-xl bg-background p-3 text-sm text-muted-foreground">Note client : {order.customer.notes}</p>}
          {order.history.length > 0 && (
            <div className="mt-4 border-t border-border pt-3">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground">Historique des statuts</p>
              <ol className="mt-2 flex flex-col gap-1.5">
                {[...order.history].sort((a, b) => a.date.localeCompare(b.date)).map((h, i) => (
                  <li key={`${h.status}-${h.date}-${i}`} className="flex items-center justify-between gap-2 text-sm">
                    <span className={cn('rounded-full px-2.5 py-1 text-[11px] font-bold', statusClass(h.status))}>{statusLabel(h.status)}</span>
                    <span className="text-xs text-muted-foreground">{formatDate(h.date, true)}</span>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>
      )}
    </li>
  )
}

export function AdminOrders() {
  const { orders } = useVesta()
  const [filter, setFilter] = useState<'tous' | Order['status']>('tous')
  const list = orders
    .filter((o) => filter === 'tous' || o.status === filter)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-border bg-card p-4 shadow-sm">
        <div>
          <h2 className="text-lg font-extrabold">Commandes</h2>
          <p className="text-sm text-muted-foreground">{orders.length} commande{orders.length > 1 ? 's' : ''} enregistrée{orders.length > 1 ? 's' : ''} sur cet appareil.</p>
        </div>
        <label className="flex items-center gap-2 text-sm font-semibold">
          Filtre
          <select value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)} className={cn(field, 'h-10 w-auto')}>
            <option value="tous">Toutes</option>
            {ORDER_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
        </label>
      </div>

      {list.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-3xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">
          <PackageOpen className="size-8" aria-hidden="true" />
          Aucune commande pour ce filtre.
        </div>
      ) : (
        <ul className="grid gap-3">
          {list.map((order) => <OrderCard key={order.id} order={order} />)}
        </ul>
      )}
    </div>
  )
}
