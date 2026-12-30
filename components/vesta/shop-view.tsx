'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { SearchX, SlidersHorizontal, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  CLOTHING_SIZES,
  SHOE_SIZES,
  effectivePrice,
  isOnSale,
  matchesCategory,
  matchesGroup,
  matchesSearch,
  totalStock,
} from '@/lib/catalog'
import { useVesta } from '@/lib/store'
import { chip, field } from '@/lib/ui'
import { cn } from '@/lib/utils'
import { EmptyState } from './empty-state'
import { ProductGrid } from './product-card'

const SORTS = [
  { value: 'recent', label: 'Nouveautés' },
  { value: 'ventes', label: 'Meilleures ventes' },
  { value: 'prix-asc', label: 'Prix croissant' },
  { value: 'prix-desc', label: 'Prix décroissant' },
]

const QUICK = [
  { value: 'nouveautes', label: 'Nouveautés' },
  { value: 'tendances', label: 'Tendances' },
  { value: 'coups-de-coeur', label: 'Coups de cœur' },
]

type ShopViewProps = {
  categorySlug?: string
  groupSlug?: string
  title?: string
  eyebrow?: string
  description?: string
}

export function ShopView({ categorySlug, groupSlug, title, eyebrow, description }: ShopViewProps) {
  const params = useSearchParams()
  return (
    <ShopInner
      key={`${params.toString()}|${categorySlug ?? ''}|${groupSlug ?? ''}`}
      params={params}
      categorySlug={categorySlug}
      groupSlug={groupSlug}
      title={title}
      eyebrow={eyebrow}
      description={description}
    />
  )
}

function toggle(list: string[], value: string) {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value]
}

function ShopInner({ params, categorySlug, groupSlug, title, eyebrow, description }: ShopViewProps & { params: URLSearchParams }) {
  const router = useRouter()
  const { products, categories } = useVesta()
  const q = params.get('q') ?? ''
  const scoped = Boolean(categorySlug || groupSlug)
  const [cats, setCats] = useState<string[]>(!scoped && params.get('categorie') ? [params.get('categorie')!] : [])
  const [quick, setQuick] = useState(params.get('filtre') ?? '')
  const [promo, setPromo] = useState(params.get('promo') === '1')
  const [inStock, setInStock] = useState(false)
  const [sizes, setSizes] = useState<string[]>([])
  const [shoes, setShoes] = useState<string[]>([])
  const [colors, setColors] = useState<string[]>([])
  const [minPrice, setMinPrice] = useState('')
  const [maxPrice, setMaxPrice] = useState('')
  const [sort, setSort] = useState(params.get('tri') ?? 'recent')
  const [open, setOpen] = useState(false)

  const published = products.filter((p) => p.published)
  const allColors = useMemo(() => {
    const map = new Map<string, string>()
    published.forEach((p) => p.colors.forEach((c) => map.set(c.name, c.hex)))
    return [...map.entries()]
  }, [published])

  const results = useMemo(() => {
    const min = Number(minPrice) || 0
    const max = Number(maxPrice) || Infinity
    const list = published.filter((p) => {
      if (!matchesSearch(p, q, categories)) return false
      if (categorySlug && !matchesCategory(p, categorySlug)) return false
      if (groupSlug && !matchesGroup(p, groupSlug, categories)) return false
      if (!scoped && cats.length && !cats.some((c) => matchesCategory(p, c))) return false
      if (quick === 'nouveautes' && !p.isNew) return false
      if (quick === 'tendances' && !p.trending) return false
      if (quick === 'coups-de-coeur' && !p.coupDeCoeur) return false
      if (promo && !isOnSale(p)) return false
      if (inStock && totalStock(p) === 0) return false
      const price = effectivePrice(p)
      if (price < min || price > max) return false
      if (colors.length && !p.colors.some((c) => colors.includes(c.name))) return false
      const variantOk = (list: string[]) =>
        p.variants.some((v) => list.includes(v.size) && (!colors.length || colors.includes(v.color)) && (!inStock || v.stock > 0))
      if (sizes.length && (p.sizeType !== 'vetement' || !variantOk(sizes))) return false
      if (shoes.length && (p.sizeType !== 'pointure' || !variantOk(shoes))) return false
      return true
    })
    return list.sort((a, b) => {
      if (sort === 'ventes') return b.sold - a.sold
      if (sort === 'prix-asc') return effectivePrice(a) - effectivePrice(b)
      if (sort === 'prix-desc') return effectivePrice(b) - effectivePrice(a)
      return b.createdAt.localeCompare(a.createdAt)
    })
  }, [published, q, categories, cats, quick, promo, inStock, minPrice, maxPrice, colors, sizes, shoes, sort, categorySlug, groupSlug, scoped])

  const activeCount =
    cats.length + (quick ? 1 : 0) + (promo ? 1 : 0) + (inStock ? 1 : 0) + sizes.length + shoes.length + colors.length + (minPrice || maxPrice ? 1 : 0)

  const reset = () => {
    setCats([])
    setQuick('')
    setPromo(false)
    setInStock(false)
    setSizes([])
    setShoes([])
    setColors([])
    setMinPrice('')
    setMaxPrice('')
  }

  const filters = (
    <div className="flex flex-col gap-7">
      {!scoped && (
        <fieldset className="flex flex-col gap-3">
          <legend className="mb-3 text-sm">Catégories</legend>
          <div className="flex flex-wrap gap-2">
            {categories
              .filter((c) => c.visible)
              .map((c) => (
                <button key={c.slug} type="button" aria-pressed={cats.includes(c.slug)} onClick={() => setCats(toggle(cats, c.slug))} className={chip(cats.includes(c.slug))}>
                  {c.name}
                </button>
              ))}
          </div>
        </fieldset>
      )}
      <fieldset>
        <legend className="mb-3 text-sm">Sélections</legend>
        <div className="flex flex-wrap gap-2">
          {QUICK.map((f) => (
            <button key={f.value} type="button" aria-pressed={quick === f.value} onClick={() => setQuick(quick === f.value ? '' : f.value)} className={chip(quick === f.value)}>
              {f.label}
            </button>
          ))}
          <button type="button" aria-pressed={promo} onClick={() => setPromo(!promo)} className={chip(promo)}>
            En promotion
          </button>
          <button type="button" aria-pressed={inStock} onClick={() => setInStock(!inStock)} className={chip(inStock)}>
            Disponible
          </button>
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-3 text-sm">Prix (FCFA)</legend>
        <div className="flex items-center gap-2">
          <label className="sr-only" htmlFor="min-price">Prix minimum</label>
          <input id="min-price" inputMode="numeric" placeholder="Min" value={minPrice} onChange={(e) => setMinPrice(e.target.value.replace(/\D/g, ''))} className={field} />
          <span aria-hidden="true">–</span>
          <label className="sr-only" htmlFor="max-price">Prix maximum</label>
          <input id="max-price" inputMode="numeric" placeholder="Max" value={maxPrice} onChange={(e) => setMaxPrice(e.target.value.replace(/\D/g, ''))} className={field} />
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-3 text-sm">Tailles</legend>
        <div className="flex flex-wrap gap-2">
          {CLOTHING_SIZES.map((s) => (
            <button key={s} type="button" aria-pressed={sizes.includes(s)} onClick={() => setSizes(toggle(sizes, s))} className={cn(chip(sizes.includes(s)), 'min-w-12 px-3')}>
              {s}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-3 text-sm">Pointures</legend>
        <div className="flex flex-wrap gap-2">
          {SHOE_SIZES.map((s) => (
            <button key={s} type="button" aria-pressed={shoes.includes(s)} onClick={() => setShoes(toggle(shoes, s))} className={cn(chip(shoes.includes(s)), 'min-w-12 px-3')}>
              {s}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-3 text-sm">Couleurs</legend>
        <div className="flex flex-wrap gap-2">
          {allColors.map(([name, hex]) => (
            <button key={name} type="button" aria-pressed={colors.includes(name)} onClick={() => setColors(toggle(colors, name))} className={chip(colors.includes(name))}>
              <span className="size-3.5 rounded-full border border-border" style={{ backgroundColor: hex }} aria-hidden="true" />
              {name}
            </button>
          ))}
        </div>
      </fieldset>
    </div>
  )

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        {eyebrow && <span className="text-xs font-bold uppercase tracking-[0.2em] text-primary">{eyebrow}</span>}
        <h1 className="text-3xl md:text-4xl">{title ?? (q ? `Résultats pour « ${q} »` : 'La boutique')}</h1>
        <p className="text-sm text-muted-foreground">
          {description ? `${description} ` : ''}
          {results.length} article{results.length > 1 ? 's' : ''}
          {q && (
            <button type="button" onClick={() => router.push(categorySlug ? `/categorie/${categorySlug}` : groupSlug ? `/collection/${groupSlug}` : '/boutique')} className="ml-2 font-semibold text-primary hover:underline">
              Effacer la recherche
            </button>
          )}
        </p>
      </div>

      <div className="flex items-center gap-2">
        <button type="button" onClick={() => setOpen(true)} className={cn(chip(activeCount > 0), 'lg:hidden')}>
          <SlidersHorizontal className="size-4" aria-hidden="true" />
          Filtres{activeCount > 0 && ` (${activeCount})`}
        </button>
        {activeCount > 0 && (
          <button type="button" onClick={reset} className="text-sm font-semibold text-secondary hover:text-primary">
            Réinitialiser
          </button>
        )}
        <label htmlFor="sort" className="sr-only">Trier par</label>
        <select id="sort" value={sort} onChange={(e) => setSort(e.target.value)} className={cn(field, 'ml-auto h-9 w-auto rounded-full pr-8 text-sm font-medium')}>
          {SORTS.map((s) => (
            <option key={s.value} value={s.value}>{s.label}</option>
          ))}
        </select>
      </div>

      <div className="flex gap-8">
        <aside className="hidden w-72 shrink-0 lg:block" aria-label="Filtres">
          <div className="sticky top-24">{filters}</div>
        </aside>
        <div className="min-w-0 flex-1">
          {results.length === 0 ? (
            <EmptyState icon={SearchX} title="Aucun article trouvé" text="Essayez un autre mot-clé ou retirez quelques filtres pour élargir votre recherche." actionLabel="Voir toute la boutique" />
          ) : (
            <ProductGrid products={results} />
          )}
        </div>
      </div>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Filtres">
          <button type="button" aria-label="Fermer les filtres" className="absolute inset-0 bg-foreground/50" onClick={() => setOpen(false)} />
          <div className="absolute inset-x-0 bottom-0 flex max-h-[88dvh] flex-col rounded-t-3xl bg-background">
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <h2 className="text-lg">Filtres</h2>
              <button type="button" onClick={() => setOpen(false)} aria-label="Fermer" className="flex size-9 items-center justify-center rounded-full hover:bg-muted">
                <X className="size-5" aria-hidden="true" />
              </button>
            </div>
            <div className="overflow-y-auto px-5 py-5">{filters}</div>
            <div className="pb-safe flex gap-3 border-t border-border px-5 py-4">
              <button type="button" onClick={reset} className="h-12 flex-1 rounded-full border border-border text-sm font-semibold">Réinitialiser</button>
              <button type="button" onClick={() => setOpen(false)} className="h-12 flex-[2] rounded-full bg-primary text-sm font-bold text-primary-foreground">
                Voir {results.length} article{results.length > 1 ? 's' : ''}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
