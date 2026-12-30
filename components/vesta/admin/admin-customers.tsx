'use client'

import { ChevronDown, ChevronUp, UserRound, Users } from 'lucide-react'
import { useMemo, useState } from 'react'
import { formatDate, formatPrice, statusClass, statusLabel } from '@/lib/catalog'
import { useVesta } from '@/lib/store'
import type { User } from '@/lib/types'
import { cn } from '@/lib/utils'

function CustomerCard({ user, orderCount, totalSpent, latestOrder }: { user: User; orderCount: number; totalSpent: number; latestOrder: string | null }) {
  const { orders } = useVesta()
  const [open, setOpen] = useState(false)
  const customerOrders = useMemo(
    () => orders.filter((o) => o.userId === user.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [orders, user.id],
  )

  return (
    <li className="rounded-2xl border border-border bg-card p-4 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex size-11 items-center justify-center rounded-full bg-primary/10 text-primary">
            <UserRound className="size-5" aria-hidden="true" />
          </span>
          <div>
            <h3 className="text-sm font-extrabold">{user.fullName || 'Client sans nom'}</h3>
            <p className="text-xs text-muted-foreground">{user.email}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-muted px-3 py-1 text-xs font-bold">{orderCount} commande{orderCount > 1 ? 's' : ''}</span>
          <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-extrabold text-primary">{formatPrice(totalSpent)}</span>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            className="flex size-9 items-center justify-center rounded-full border border-border text-foreground transition hover:border-primary hover:text-primary"
            aria-label={open ? 'Masquer l’historique' : 'Voir l’historique'}
          >
            {open ? <ChevronUp className="size-4" aria-hidden="true" /> : <ChevronDown className="size-4" aria-hidden="true" />}
          </button>
        </div>
      </div>

      <div className="mt-3 grid gap-1.5 text-sm text-muted-foreground sm:grid-cols-2">
        <p>Tél : {user.phone || '—'}</p>
        <p>{[user.city, user.quarter].filter(Boolean).join(' · ') || 'Ville non renseignée'}</p>
        <p className="sm:col-span-2">{user.address || 'Adresse non renseignée'}</p>
        <p>Inscrit le {formatDate(user.createdAt)}</p>
        {latestOrder && <p>Dernière commande : {formatDate(latestOrder)}</p>}
      </div>

      {open && (
        <div className="mt-4 rounded-2xl bg-muted/50 p-4">
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground">Historique des commandes</p>
          {customerOrders.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">Aucune commande enregistrée.</p>
          ) : (
            <ul className="mt-3 flex flex-col gap-2">
              {customerOrders.map((o) => (
                <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/60 bg-background px-3 py-2.5">
                  <div>
                    <p className="text-sm font-bold">{o.id}</p>
                    <p className="text-xs text-muted-foreground">{formatDate(o.createdAt, true)} · {o.items.reduce((s, i) => s + i.qty, 0)} article(s)</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={cn('rounded-full px-2 py-0.5 text-[10px] font-bold', statusClass(o.status))}>{statusLabel(o.status)}</span>
                    <span className="text-sm font-extrabold">{formatPrice(o.total)}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </li>
  )
}

export function AdminCustomers() {
  const { users, orders } = useVesta()
  const guestOrders = orders.filter((o) => !o.userId)

  const stats = useMemo(() => {
    return users
      .map((u) => {
        const customerOrders = orders.filter((o) => o.userId === u.id && o.status !== 'annulee')
        return {
          user: u,
          orderCount: orders.filter((o) => o.userId === u.id).length,
          totalSpent: customerOrders.reduce((s, o) => s + o.total, 0),
          latestOrder: orders.filter((o) => o.userId === u.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]?.createdAt ?? null,
        }
      })
      .sort((a, b) => b.user.createdAt.localeCompare(a.user.createdAt))
  }, [users, orders])

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-border bg-card p-4 shadow-sm">
        <div>
          <h2 className="text-lg font-extrabold">Clients</h2>
          <p className="text-sm text-muted-foreground">
            {users.length} compte{users.length > 1 ? 's' : ''} inscrit{users.length > 1 ? 's' : ''}
            {guestOrders.length > 0 ? ` · ${guestOrders.length} commande${guestOrders.length > 1 ? 's' : ''} sans compte` : ''}
          </p>
        </div>
      </div>

      {stats.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-3xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">
          <Users className="size-8" aria-hidden="true" />
          Aucun client inscrit pour le moment. Les comptes sont créés depuis la page « Mon compte ».
        </div>
      ) : (
        <ul className="grid gap-3">
          {stats.map(({ user, orderCount, totalSpent, latestOrder }) => (
            <CustomerCard key={user.id} user={user} orderCount={orderCount} totalSpent={totalSpent} latestOrder={latestOrder} />
          ))}
        </ul>
      )}
    </div>
  )
}
