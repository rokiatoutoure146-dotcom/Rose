'use client'

import Image from 'next/image'
import { AlertTriangle, PackageX, ShoppingBag, TrendingUp, Users, Wallet } from 'lucide-react'
import { useMemo } from 'react'
import { formatDate, formatPrice, statusClass, statusLabel, totalStock } from '@/lib/catalog'
import { useVesta } from '@/lib/store'
import type { Product } from '@/lib/types'
import { cn } from '@/lib/utils'

function productImage(p: Product) {
  return p.images[0] ?? p.colors.find((c) => c.images?.length)?.images?.[0] ?? '/images/vesta-logo-sm.jpg'
}

function StatCard({ icon: Icon, label, value, hint, tone = 'primary' }: { icon: typeof Wallet; label: string; value: string; hint?: string; tone?: 'primary' | 'warn' }) {
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm">
      <span className={cn('flex size-11 shrink-0 items-center justify-center rounded-xl', tone === 'warn' ? 'bg-accent/20 text-foreground' : 'bg-primary/10 text-primary')}>
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">{label}</p>
        <p className="mt-0.5 truncate text-xl font-extrabold">{value}</p>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </div>
    </div>
  )
}

export function AdminDashboard() {
  const { orders, products, users, promos } = useVesta()

  const stats = useMemo(() => {
    const valid = orders.filter((o) => o.status !== 'annulee')
    const revenue = valid.reduce((sum, o) => sum + o.total, 0)
    const unitsByProduct = new Map<string, number>()
    valid.forEach((o) => o.items.forEach((i) => unitsByProduct.set(i.productId, (unitsByProduct.get(i.productId) ?? 0) + i.qty)))
    const top = products
      .map((p) => ({ product: p, units: unitsByProduct.get(p.id) ?? 0 }))
      .filter((x) => x.units > 0)
      .sort((a, b) => b.units - a.units)
      .slice(0, 5)
    const published = products.filter((p) => p.published)
    const lowStock = published.filter((p) => totalStock(p) > 0 && totalStock(p) <= 5)
    const outOfStock = published.filter((p) => totalStock(p) === 0)
    const pending = orders.filter((o) => o.status === 'en_attente').length
    return { revenue, unitsSold: [...unitsByProduct.values()].reduce((a, b) => a + b, 0), top, lowStock, outOfStock, pending, publishedCount: published.length }
  }, [orders, products])

  const recent = useMemo(() => [...orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5), [orders])

  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Wallet} label="Chiffre d'affaires" value={formatPrice(stats.revenue)} hint={`${orders.filter((o) => o.status !== 'annulee').length} commande(s)`} />
        <StatCard icon={ShoppingBag} label="Articles vendus" value={String(stats.unitsSold)} hint={`${stats.pending} en attente de traitement`} />
        <StatCard icon={Users} label="Clients inscrits" value={String(users.length)} hint="Comptes créés sur la boutique" />
        <StatCard icon={TrendingUp} label="Produits publiés" value={String(stats.publishedCount)} hint={`${promos.filter((p) => p.active).length} code(s) promo actif(s)`} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-3xl border border-border bg-card p-5 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-extrabold">Produits les plus vendus</h2>
              <p className="text-xs text-muted-foreground">D’après les quantités réellement commandées.</p>
            </div>
          </div>
          {stats.top.length === 0 ? (
            <p className="mt-6 rounded-2xl border border-dashed border-border bg-muted/40 p-6 text-center text-sm text-muted-foreground">
              Aucune vente enregistrée pour le moment.
            </p>
          ) : (
            <ul className="mt-4 flex flex-col gap-2">
              {stats.top.map(({ product, units }, i) => (
                <li key={product.id} className="flex items-center gap-3 rounded-2xl border border-border/60 bg-muted/30 p-2.5">
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-extrabold text-primary">{i + 1}</span>
                  <div className="relative size-11 shrink-0 overflow-hidden rounded-lg bg-background">
                    <Image src={productImage(product)} alt="" fill sizes="44px" className="object-cover" unoptimized={productImage(product).startsWith('data:')} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold">{product.name}</p>
                    <p className="text-xs text-muted-foreground">{units} vendu{units > 1 ? 's' : ''}</p>
                  </div>
                  <p className="text-sm font-extrabold text-primary">{formatPrice(units * (product.salePrice ?? product.price))}</p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="flex flex-col gap-4">
          <section className="rounded-3xl border border-border bg-card p-5 shadow-sm">
            <h2 className="text-base font-extrabold">Commandes récentes</h2>
            {recent.length === 0 ? (
              <p className="mt-4 rounded-2xl border border-dashed border-border bg-muted/40 p-5 text-center text-sm text-muted-foreground">Aucune commande pour le moment.</p>
            ) : (
              <ul className="mt-3 flex flex-col gap-2">
                {recent.map((o) => (
                  <li key={o.id} className="flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-muted/30 px-3 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold">{o.customer.fullName || 'Client'}</p>
                      <p className="text-xs text-muted-foreground">{o.id} · {formatDate(o.createdAt)}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className={cn('rounded-full px-2 py-0.5 text-[10px] font-bold', statusClass(o.status))}>{statusLabel(o.status)}</span>
                      <span className="text-sm font-extrabold">{formatPrice(o.total)}</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-3xl border border-border bg-card p-5 shadow-sm">
            <div className="flex items-center gap-2">
              {stats.lowStock.length + stats.outOfStock.length > 0 ? (
                <AlertTriangle className="size-5 text-accent" aria-hidden="true" />
              ) : (
                <PackageX className="size-5 text-secondary" aria-hidden="true" />
              )}
              <h2 className="text-base font-extrabold">Alertes stock</h2>
            </div>
            {stats.lowStock.length === 0 && stats.outOfStock.length === 0 ? (
              <p className="mt-3 text-sm text-muted-foreground">Tous les produits publiés ont du stock.</p>
            ) : (
              <ul className="mt-3 flex flex-col gap-2 text-sm">
                {stats.outOfStock.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-2 rounded-xl bg-accent/15 px-3 py-2">
                    <span className="truncate font-semibold">{p.name}</span>
                    <span className="shrink-0 rounded-full bg-background px-2 py-0.5 text-[10px] font-bold uppercase text-foreground">Épuisé</span>
                  </li>
                ))}
                {stats.lowStock.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-2 rounded-xl bg-muted px-3 py-2">
                    <span className="truncate font-semibold">{p.name}</span>
                    <span className="shrink-0 rounded-full bg-background px-2 py-0.5 text-[10px] font-bold uppercase text-foreground">{totalStock(p)} restant{totalStock(p) > 1 ? 's' : ''}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}
