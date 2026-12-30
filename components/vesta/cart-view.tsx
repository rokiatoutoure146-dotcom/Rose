'use client'

import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight, Minus, Plus, ShoppingBag, Tag, Trash2, X } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { UNIQUE_SIZE, colorHasStock, evaluatePromo, formatPrice, productSizes, sizeLabel, variantStock } from '@/lib/catalog'
import { cartLines, changeCartVariant, removeFromCart, setCartPromo, setCartQty, useHydrated, useVesta } from '@/lib/store'
import { btn, card, field } from '@/lib/ui'
import { cn } from '@/lib/utils'
import { EmptyState } from './empty-state'
import { OrderTotals } from './order-totals'

export function CartView() {
  const state = useVesta()
  const hydrated = useHydrated()
  const [code, setCode] = useState('')

  if (!hydrated) return <div className="h-96 animate-pulse rounded-3xl bg-muted" />

  const lines = cartLines(state)
  const subtotal = lines.reduce((s, l) => s + l.lineTotal, 0)
  const promo = evaluatePromo(state.cartPromo, subtotal, state.promos)
  const discount = promo.valid ? promo.discount : 0
  const overStock = lines.some((l) => l.item.qty > l.stock)

  if (lines.length === 0) {
    return (
      <div className="flex flex-col gap-6">
        <h1 className="text-3xl md:text-4xl">Mon panier</h1>
        <EmptyState icon={ShoppingBag} title="Votre panier est vide" text="Parcourez nos nouveautés et ajoutez vos pièces préférées. Votre panier reste enregistré sur cet appareil." />
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-3xl md:text-4xl">Mon panier <span className="text-lg font-semibold text-muted-foreground">({lines.reduce((s, l) => s + l.item.qty, 0)})</span></h1>
      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <ul className="flex flex-col gap-3">
          {lines.map(({ item, product, unitPrice, lineTotal, stock }) => {
            const unique = product.sizeType === 'unique'
            return (
              <li key={item.key} className={cn(card, 'flex gap-3 p-3 md:gap-5 md:p-4')}>
                <Link href={`/produit/${product.id}`} className="relative aspect-[4/5] w-24 shrink-0 overflow-hidden rounded-xl bg-muted md:w-28">
                  <Image src={product.images[0] || '/images/vesta-logo-sm.jpg'} alt={product.name} fill sizes="112px" className="object-cover" unoptimized={product.images[0]?.startsWith('data:')} />
                </Link>
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="truncate text-sm md:text-base"><Link href={`/produit/${product.id}`} className="hover:text-primary">{product.name}</Link></h2>
                      <p className="text-xs text-muted-foreground">Réf. {product.ref} · {formatPrice(unitPrice)} / unité</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        removeFromCart(item.key)
                        toast.success(`${product.name} retiré du panier`)
                      }}
                      aria-label={`Supprimer ${product.name} du panier`}
                      className="flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                    >
                      <Trash2 className="size-4" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {product.colors.length > 1 ? (
                      <label className="flex items-center gap-1.5 text-xs">
                        <span className="font-semibold">Couleur</span>
                        <select
                          value={item.color}
                          onChange={(e) => {
                            const next = e.target.value
                            const size = unique ? UNIQUE_SIZE : variantStock(product, next, item.size) > 0 ? item.size : productSizes(product).find((s) => variantStock(product, next, s) > 0)
                            if (!size) return toast.error('Couleur indisponible.')
                            const r = changeCartVariant(item.key, next, size)
                            if (!r.ok) toast.error(r.message)
                          }}
                          className={cn(field, 'h-8 w-auto rounded-lg px-2 text-xs')}
                        >
                          {product.colors.map((c) => (
                            <option key={c.name} value={c.name} disabled={!colorHasStock(product, c.name)}>{c.name}</option>
                          ))}
                        </select>
                      </label>
                    ) : (
                      <span className="rounded-lg bg-muted px-2 py-1.5 text-xs"><strong>Couleur</strong> {item.color}</span>
                    )}
                    {!unique && (
                      <label className="flex items-center gap-1.5 text-xs">
                        <span className="font-semibold">{sizeLabel(product.sizeType)}</span>
                        <select
                          value={item.size}
                          onChange={(e) => {
                            const r = changeCartVariant(item.key, item.color, e.target.value)
                            if (!r.ok) toast.error(r.message)
                          }}
                          className={cn(field, 'h-8 w-auto rounded-lg px-2 text-xs')}
                        >
                          {productSizes(product).map((s) => (
                            <option key={s} value={s} disabled={variantStock(product, item.color, s) === 0}>{s}</option>
                          ))}
                        </select>
                      </label>
                    )}
                  </div>

                  <div className="mt-auto flex items-center justify-between gap-2">
                    <div className="flex items-center rounded-full border border-border">
                      <button type="button" onClick={() => setCartQty(item.key, item.qty - 1)} aria-label="Diminuer la quantité" className="flex size-8 items-center justify-center rounded-full hover:bg-muted">
                        <Minus className="size-3.5" aria-hidden="true" />
                      </button>
                      <span className="w-8 text-center text-sm font-bold">{item.qty}</span>
                      <button
                        type="button"
                        onClick={() => {
                          const r = setCartQty(item.key, item.qty + 1)
                          if (!r.ok) toast.error(r.message)
                        }}
                        aria-label="Augmenter la quantité"
                        className="flex size-8 items-center justify-center rounded-full hover:bg-muted"
                      >
                        <Plus className="size-3.5" aria-hidden="true" />
                      </button>
                    </div>
                    <span className="font-heading font-extrabold">{formatPrice(lineTotal)}</span>
                  </div>
                  {item.qty > stock && <p className="text-xs font-semibold text-destructive">Stock insuffisant : {stock} disponible(s). Réduisez la quantité.</p>}
                </div>
              </li>
            )
          })}
        </ul>

        <aside className={cn(card, 'flex h-fit flex-col gap-5 p-5 lg:sticky lg:top-24')} aria-labelledby="summary-title">
          <h2 id="summary-title" className="text-xl">Récapitulatif</h2>
          {state.cartPromo ? (
            <div className={cn('flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-sm', promo.valid ? 'bg-accent/25' : 'bg-destructive/10')}>
              <span className="flex items-center gap-2">
                <Tag className="size-4" aria-hidden="true" />
                <span><strong>{state.cartPromo}</strong> — {promo.message}</span>
              </span>
              <button type="button" onClick={() => setCartPromo(null)} aria-label="Retirer le code promo" className="flex size-7 shrink-0 items-center justify-center rounded-full hover:bg-background">
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                const value = code.trim().toUpperCase()
                if (!value) return
                const res = evaluatePromo(value, subtotal, state.promos)
                if (!res.valid) return toast.error(res.message)
                setCartPromo(value)
                setCode('')
                toast.success(`Code ${value} appliqué : − ${formatPrice(res.discount)}`)
              }}
            >
              <label htmlFor="promo" className="sr-only">Code promotionnel</label>
              <input id="promo" value={code} onChange={(e) => setCode(e.target.value)} placeholder="Code promo (ex. BIENVENUE10)" className={cn(field, 'uppercase placeholder:normal-case')} />
              <button type="submit" className={cn(btn.outline, 'px-4')}>Appliquer</button>
            </form>
          )}
          <OrderTotals subtotal={subtotal} delivery={null} discount={discount} total={subtotal - discount} promoCode={promo.valid ? state.cartPromo : null} />
          {overStock ? (
            <button type="button" disabled className={cn(btn.gradient, 'h-12 w-full uppercase tracking-wider')}>Ajustez les quantités</button>
          ) : (
            <Link href="/commande" className={cn(btn.gradient, 'h-12 w-full uppercase tracking-wider')}>
              Valider ma commande
              <ArrowRight aria-hidden="true" />
            </Link>
          )}
          <p className="text-center text-xs text-muted-foreground">Aucun paiement en ligne : vous réglez à la livraison ou au retrait.</p>
        </aside>
      </div>
    </div>
  )
}
