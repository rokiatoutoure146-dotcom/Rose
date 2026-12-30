'use client'

import Image from 'next/image'
import { Flame, Heart, Pencil, Plus, Search, Sparkles, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { effectivePrice, formatPrice, totalStock } from '@/lib/catalog'
import { deleteProduct, patchProduct, saveProduct, useVesta } from '@/lib/store'
import type { Product } from '@/lib/types'
import { btn } from '@/lib/ui'
import { cn } from '@/lib/utils'
import { ProductForm } from './admin-product-form'
import { GhostButton, PrimaryButton, TextInput } from './shared'

const FEATURE_FLAGS = [
  { key: 'isNew' as const, label: 'Nouveauté', icon: Sparkles },
  { key: 'trending' as const, label: 'Tendance', icon: Flame },
  { key: 'coupDeCoeur' as const, label: 'Coup de cœur', icon: Heart },
]

export function AdminProducts() {
  const { products, categories } = useVesta()
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState<Product | null | 'new'>(null)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = [...products].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    if (!q) return list
    return list.filter((p) => `${p.name} ${p.ref} ${p.categories.join(' ')}`.toLowerCase().includes(q))
  }, [products, query])

  const openNew = () => setEditing('new')
  const openEdit = (product: Product) => setEditing(product)

  const remove = (product: Product) => {
    if (!window.confirm(`Supprimer définitivement « ${product.name} » ?\n\nLe produit sera retiré de la boutique, des favoris et du panier.`)) return
    deleteProduct(product.id)
    toast.success('Produit supprimé.')
  }

  const save = (product: Product) => {
    const res = saveProduct(product)
    if (!res.ok) {
      toast.error(res.message)
      return
    }
    toast.success(product.published ? 'Produit enregistré et publié.' : 'Produit enregistré (masqué).')
    setEditing(null)
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-border bg-card p-4 shadow-sm">
        <div className="relative w-full max-w-md">
          <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <TextInput value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Rechercher par nom, référence ou catégorie…" className="pl-11" />
        </div>
        <PrimaryButton type="button" onClick={openNew}>
          <Plus aria-hidden="true" /> Nouveau produit
        </PrimaryButton>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">
          Aucun produit ne correspond à cette recherche.
        </div>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((product) => {
            const image = product.images[0] ?? product.colors.find((c) => c.images?.length)?.images?.[0] ?? '/images/vesta-logo-sm.jpg'
            const stock = totalStock(product)
            return (
              <li key={product.id} className="flex gap-3 rounded-2xl border border-border bg-card p-3 shadow-sm">
                <div className="relative size-20 shrink-0 overflow-hidden rounded-xl bg-muted">
                  <Image src={image} alt="" fill sizes="80px" className="object-cover" unoptimized={image.startsWith('data:')} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="truncate text-sm font-bold">{product.name}</h3>
                      <p className="text-xs text-muted-foreground">{product.ref}</p>
                    </div>
                    <span className={cn('shrink-0 rounded-full px-2 py-1 text-[10px] font-bold uppercase', product.published ? 'bg-secondary/10 text-secondary' : 'bg-muted text-muted-foreground')}>
                      {product.published ? 'Publié' : 'Masqué'}
                    </span>
                  </div>
                  <p className="mt-1 text-sm font-extrabold text-primary">{formatPrice(effectivePrice(product))}</p>
                  <p className="text-xs text-muted-foreground">
                    Stock {stock} · {product.colors.length} couleur{product.colors.length > 1 ? 's' : ''} · {product.variants.length} variante{product.variants.length > 1 ? 's' : ''}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {product.categories.slice(0, 3).map((slug) => (
                      <span key={slug} className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                        {categories.find((c) => c.slug === slug)?.name ?? slug}
                      </span>
                    ))}
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label={`Mise en avant de ${product.name}`}>
                    {FEATURE_FLAGS.map(({ key, label: flagLabel, icon: FlagIcon }) => {
                      const active = product[key]
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => {
                            patchProduct(product.id, { [key]: !active })
                            toast.success(active ? `${flagLabel} retiré.` : `${flagLabel} activé.`)
                          }}
                          aria-pressed={active}
                          className={cn(
                            'inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[10px] font-bold uppercase tracking-wide transition',
                            active ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-background text-muted-foreground hover:border-primary hover:text-primary',
                          )}
                        >
                          <FlagIcon className="size-3" aria-hidden="true" />
                          {flagLabel}
                        </button>
                      )
                    })}
                  </div>
                  <div className="mt-3 flex gap-2">
                    <button type="button" onClick={() => openEdit(product)} className={cn(btn.sm, 'h-8 px-3')}>
                      <Pencil aria-hidden="true" /> Modifier
                    </button>
                    <button type="button" onClick={() => remove(product)} className={cn(btn.danger, 'h-8 px-3')} aria-label={`Supprimer ${product.name}`}>
                      <Trash2 aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      {editing !== null && (
        <div className="fixed inset-0 z-[90] flex items-start justify-center overflow-y-auto bg-foreground/60 p-3 backdrop-blur-sm md:p-6" role="dialog" aria-modal="true" aria-label={editing === 'new' ? 'Nouveau produit' : 'Modifier le produit'}>
          <div className="my-4 w-full max-w-5xl rounded-3xl border border-border bg-background p-4 shadow-2xl md:p-6">
            <div className="mb-5 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-extrabold">{editing === 'new' ? 'Nouveau produit' : 'Modifier le produit'}</h2>
                <p className="text-sm text-muted-foreground">Renseignez les informations, importez les photos puis publiez.</p>
              </div>
              <GhostButton type="button" onClick={() => setEditing(null)}>Fermer</GhostButton>
            </div>
            <ProductForm
              key={editing === 'new' ? 'new' : editing.id}
              product={editing === 'new' ? null : editing}
              categories={categories}
              onClose={() => setEditing(null)}
              onSaved={save}
            />
          </div>
        </div>
      )}
    </div>
  )
}
