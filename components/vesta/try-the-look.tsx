'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  useVelocity,
} from 'motion/react'
import { ChevronLeft, ChevronRight, Plus, X } from 'lucide-react'
import { toast } from 'sonner'
import {
  colorHasStock,
  effectivePrice,
  formatPrice,
  productColorImage,
  productSizes,
  variantStock,
} from '@/lib/catalog'
import { buildMannequinSections, type MannequinLook, type MannequinSectionData, type MannequinWearable } from '@/lib/mannequins'
import { addToCart } from '@/lib/store'
import type { MannequinSection, MannequinSlot, Product } from '@/lib/types'
import { cn } from '@/lib/utils'

const SLOT_META: Record<MannequinSlot, { label: string; x: number; y: number; chip: string }> = {
  dress: { label: 'Robe / Ensemble', x: 50, y: 52, chip: 'size-16 md:size-20' },
  top: { label: 'Haut / Veste', x: 50, y: 28, chip: 'size-14 md:size-16' },
  bottom: { label: 'Bas / Jupe', x: 50, y: 74, chip: 'size-14 md:size-16' },
  shoes: { label: 'Chaussures', x: 50, y: 90, chip: 'size-12 md:size-14' },
  bag: { label: 'Sac', x: 84, y: 56, chip: 'size-12 md:size-14' },
  jewelry: { label: 'Bijoux', x: 16, y: 38, chip: 'size-10 md:size-12' },
  accessory: { label: 'Accessoire', x: 80, y: 22, chip: 'size-10 md:size-12' },
}

const SECTION_STYLE: Record<MannequinSection, { eyebrow: string; title: string; bar: string }> = {
  hommes: {
    eyebrow: 'Hommes',
    title: 'text-secondary',
    bar: 'from-accent/60 via-secondary/50 to-primary/50',
  },
  femmes: {
    eyebrow: 'Femmes',
    title: 'text-primary',
    bar: 'from-primary/60 via-soft/60 to-secondary/60',
  },
  enfants: {
    eyebrow: 'Enfants',
    title: 'text-secondary',
    bar: 'from-soft/60 via-accent/60 to-primary/50',
  },
}

function firstColor(product: Product) {
  return product.colors.find((c) => colorHasStock(product, c.name))?.name ?? product.colors[0]?.name ?? ''
}

function categoryHref(product: Product) {
  const slug = product.categories[0] ?? product.audience[0] ?? 'vetements'
  return `/categorie/${slug}`
}

function primaryWearable(look: MannequinLook) {
  return look.wearables.find((w) => w.slot === 'dress') ?? look.wearables.find((w) => w.slot === 'top') ?? look.wearables[0]
}

function defaultVariant(product: Product, preferredColor: string) {
  const color = colorHasStock(product, preferredColor)
    ? preferredColor
    : product.colors.find((c) => colorHasStock(product, c.name))?.name
  if (!color) return null
  const size = productSizes(product).find((s) => variantStock(product, color, s) > 0)
  return size ? { color, size } : null
}

/* ---------- Figure du look (visuel mannequin) ---------- */

function LookFigure({ look, picked }: { look: MannequinLook; picked: Record<string, string> }) {
  const colorFor = (product: Product) => picked[product.id] ?? firstColor(product)
  const primary = primaryWearable(look)
  const primaryImage = primary ? productColorImage(primary.product, colorFor(primary.product)) : '/images/vesta-logo-sm.jpg'
  const chips = look.wearables.filter((w) => w.product.id !== primary?.product.id || w.slot !== primary?.slot)

  return (
    <div className="relative h-full w-full overflow-hidden rounded-[28px] border border-border bg-gradient-to-b from-muted via-background to-soft/40 shadow-sm">
      <Image
        src={primaryImage}
        alt={`${look.title} — présentation mannequin VESTA`}
        fill
        sizes="(min-width: 1024px) 36vw, (min-width: 640px) 52vw, 80vw"
        className="object-cover"
        unoptimized={primaryImage.startsWith('data:')}
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-foreground/70 via-transparent to-foreground/10" />
      <div
        className="pointer-events-none absolute inset-0"
        style={{ background: 'radial-gradient(60% 45% at 50% 0%, rgba(255,255,255,0.5), transparent 70%)' }}
        aria-hidden="true"
      />

      {chips.map((wearable) => {
        const meta = SLOT_META[wearable.slot]
        const image = productColorImage(wearable.product, colorFor(wearable.product))
        return (
          <span
            key={`${wearable.product.id}-${wearable.slot}`}
            className="pointer-events-none absolute z-10 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1"
            style={{ left: `${meta.x}%`, top: `${meta.y}%` }}
          >
            <span className={cn('relative flex items-center justify-center overflow-hidden rounded-full border-[3px] border-background bg-background/90 shadow-lg', meta.chip)}>
              <Image src={image} alt="" fill sizes="80px" className="object-cover" unoptimized={image.startsWith('data:')} />
            </span>
            <span className="max-w-24 rounded-full bg-background/90 px-2 py-1 text-center text-[10px] font-bold uppercase tracking-wide text-foreground shadow">
              {wearable.product.name.split(' ').slice(0, 2).join(' ')}
            </span>
          </span>
        )
      })}

      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-5">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-primary-foreground/80">
            Look {look.id.split('-').pop()}
          </p>
          <p className="mt-0.5 text-sm font-semibold text-primary-foreground/90">
            {look.wearables.length} pièce{look.wearables.length > 1 ? 's' : ''}
          </p>
        </div>
        <span className="rounded-full bg-background/90 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-foreground backdrop-blur">
          Toucher pour voir
        </span>
      </div>
    </div>
  )
}

/* ---------- Panneau latéral : articles de la tenue ---------- */

function LookPanel({
  look,
  picked,
  onPick,
  onClose,
}: {
  look: MannequinLook
  picked: Record<string, string>
  onPick: (productId: string, color: string) => void
  onClose: () => void
}) {
  const router = useRouter()
  const colorFor = (product: Product) => picked[product.id] ?? firstColor(product)

  const addLook = () => {
    let added = 0
    for (const w of look.wearables) {
      const variant = defaultVariant(w.product, colorFor(w.product))
      if (!variant) continue
      if (addToCart(w.product.id, variant.color, variant.size, 1).ok) added += 1
    }
    if (added === 0) {
      toast.error('Cette tenue n’est plus disponible à la vente.')
      return
    }
    toast.success(`${added} article${added > 1 ? 's' : ''} ajouté${added > 1 ? 's' : ''} à votre panier`, {
      action: { label: 'Voir le panier', onClick: () => router.push('/panier') },
    })
  }

  return (
    <motion.aside
      initial={{ opacity: 0, x: 60 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 60 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className="absolute inset-y-0 right-0 z-30 flex w-full max-w-md flex-col border-l border-border bg-background shadow-2xl max-lg:inset-x-0 max-lg:top-auto max-lg:bottom-0 max-lg:max-h-[72vh] max-lg:w-full max-lg:max-w-none max-lg:rounded-t-[28px] max-lg:border-l-0 max-lg:border-t"
      role="dialog"
      aria-label={`Articles du ${look.title}`}
    >
      <div className="flex items-start justify-between gap-3 border-b border-border/60 p-5">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-primary">
            {SECTION_STYLE[look.section].eyebrow} · Look {look.id.split('-').pop()}
          </p>
          <h3 className="mt-1 text-lg font-bold leading-snug">{look.title.replace(/^Mannequins \w+ · /, '')}</h3>
          <p className="mt-1 text-xs text-muted-foreground">{look.wearables.length} articles dans cette tenue</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Revenir aux mannequins"
          className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-foreground transition hover:bg-foreground hover:text-background"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>

      <ul className="flex-1 space-y-3 overflow-y-auto p-4">
        {look.wearables.map((wearable) => (
          <WearableRow key={`${wearable.product.id}-${wearable.slot}`} wearable={wearable} picked={picked} onPick={onPick} />
        ))}
      </ul>

      <div className="border-t border-border/60 p-4">
        <button
          type="button"
          onClick={addLook}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-foreground text-sm font-bold uppercase tracking-[0.12em] text-background transition hover:bg-foreground/85 active:scale-[0.98]"
        >
          <Plus className="size-4" aria-hidden="true" />
          Ajouter la tenue au panier
        </button>
      </div>
    </motion.aside>
  )
}

function WearableRow({
  wearable,
  picked,
  onPick,
}: {
  wearable: MannequinWearable
  picked: Record<string, string>
  onPick: (productId: string, color: string) => void
}) {
  const { product, slot } = wearable
  const selected = picked[product.id] ?? firstColor(product)
  const image = productColorImage(product, selected)

  return (
    <li className="rounded-2xl border border-border/70 bg-muted/30 p-3">
      <div className="flex items-center gap-3">
        <Link href={`/produit/${product.id}`} className="relative size-16 shrink-0 overflow-hidden rounded-xl border border-border bg-background" aria-label={`Voir ${product.name}`}>
          <Image src={image} alt="" fill sizes="64px" className="object-cover" unoptimized={image.startsWith('data:')} />
        </Link>
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">{SLOT_META[slot].label}</p>
          <Link href={`/produit/${product.id}`} className="block truncate text-sm font-bold hover:text-primary">
            {product.name}
          </Link>
          <p className="mt-0.5 text-sm font-semibold text-foreground">{formatPrice(effectivePrice(product))}</p>
        </div>
        <Link
          href={categoryHref(product)}
          className="shrink-0 rounded-full border border-border px-3 py-1.5 text-[11px] font-bold text-foreground transition hover:border-primary hover:text-primary"
        >
          Catégorie
        </Link>
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label={`Couleurs pour ${product.name}`}>
        {product.colors.map((color) => {
          const inStock = colorHasStock(product, color.name)
          const isSelected = selected === color.name
          return (
            <button
              key={color.name}
              type="button"
              disabled={!inStock}
              onClick={() => onPick(product.id, color.name)}
              aria-pressed={isSelected}
              title={inStock ? color.name : `${color.name} — épuisé`}
              className={cn(
                'flex items-center gap-1.5 rounded-full border py-1 pl-1 pr-2.5 text-[11px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-40',
                isSelected ? 'border-primary bg-primary/10 text-primary' : 'border-border bg-background text-foreground hover:border-primary',
              )}
            >
              <span className="size-4 rounded-full border border-black/10" style={{ backgroundColor: color.hex }} aria-hidden="true" />
              {color.name}
            </button>
          )
        })}
      </div>
    </li>
  )
}

/* ---------- Section : carrousel + focus ---------- */

function LookSection({ section }: { section: MannequinSectionData }) {
  const [activeId, setActiveId] = useState<string | null>(null)
  const [picked, setPicked] = useState<Record<string, string>>({})
  const [canScrollLeft, setCanScrollLeft] = useState(false)
  const [canScrollRight, setCanScrollRight] = useState(true)
  const trackRef = useRef<HTMLDivElement>(null)
  const cardRefs = useRef(new Map<string, HTMLElement>())
  const style = SECTION_STYLE[section.id]
  const reduceMotion = useReducedMotion()

  const scrollX = useMotionValue(0)
  const velocity = useVelocity(scrollX)
  const smoothVelocity = useSpring(velocity, { damping: 55, stiffness: 380, mass: 0.4 })
  const blur = useTransform(smoothVelocity, (v) => `blur(${Math.min(6, Math.abs(v) / 90)}px)`)
  const active = section.looks.find((l) => l.id === activeId) ?? null

  useEffect(() => {
    const el = trackRef.current
    if (!el) return
    const update = () => {
      setCanScrollLeft(el.scrollLeft > 8)
      setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 8)
    }
    const onScroll = () => {
      scrollX.set(el.scrollLeft)
      update()
    }
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return
      el.scrollLeft += e.deltaY
      e.preventDefault()
    }
    update()
    el.addEventListener('scroll', onScroll, { passive: true })
    el.addEventListener('wheel', onWheel, { passive: false })
    window.addEventListener('resize', update)
    return () => {
      el.removeEventListener('scroll', onScroll)
      el.removeEventListener('wheel', onWheel)
      window.removeEventListener('resize', update)
    }
  }, [scrollX])

  useEffect(() => {
    if (!activeId) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveId(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [activeId])

  const scroll = (direction: -1 | 1) => {
    const el = trackRef.current
    if (!el) return
    el.scrollBy({ left: direction * Math.max(el.clientWidth * 0.85, 340), behavior: reduceMotion ? 'auto' : 'smooth' })
  }

  const openLook = (look: MannequinLook) => {
    setActiveId(look.id)
    requestAnimationFrame(() => {
      cardRefs.current.get(look.id)?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: reduceMotion ? 'auto' : 'smooth' })
    })
  }

  const pickColor = (productId: string, color: string) => {
    setPicked((prev) => ({ ...prev, [productId]: color }))
  }

  return (
    <section aria-labelledby={`${section.id}-title`} className="relative flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-primary">Essayez le look · {style.eyebrow}</p>
          <h2 id={`${section.id}-title`} className={cn('mt-1.5 text-balance text-2xl md:text-4xl font-bold', style.title)}>
            {section.title.replace(/^Mannequins /, '')}
          </h2>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground md:text-base">{section.subtitle}</p>
        </div>
        <div className="flex items-center gap-2" aria-label={`Contrôles du carrousel ${section.title}`}>
          <button
            type="button"
            onClick={() => scroll(-1)}
            disabled={!canScrollLeft}
            aria-label={`Défiler ${section.title} vers la gauche`}
            className="flex size-11 items-center justify-center rounded-full border border-border bg-background text-foreground shadow-sm transition hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronLeft className="size-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => scroll(1)}
            disabled={!canScrollRight}
            aria-label={`Défiler ${section.title} vers la droite`}
            className="flex size-11 items-center justify-center rounded-full border border-border bg-background text-foreground shadow-sm transition hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronRight className="size-5" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className={cn('h-1 w-full rounded-full bg-gradient-to-r opacity-60', style.bar)} aria-hidden="true" />

      {section.looks.length ? (
        <div className="relative">
          <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-6 bg-gradient-to-r from-background to-transparent md:w-12" aria-hidden="true" />
          <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-6 bg-gradient-to-l from-background to-transparent md:w-12" aria-hidden="true" />
          <div
            ref={trackRef}
            className="scrollbar-none -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-3 pt-1 md:mx-0 md:px-0"
            role="list"
            aria-label={`Présentations ${section.title}`}
          >
            <motion.div className="flex w-max gap-4" style={reduceMotion ? undefined : { filter: blur }}>
              {section.looks.map((look, index) => {
                const isActive = active?.id === look.id
                return (
                  <motion.div
                    key={look.id}
                    ref={(el) => {
                      if (el) cardRefs.current.set(look.id, el)
                      else cardRefs.current.delete(look.id)
                    }}
                    role="listitem"
                    initial={{ opacity: 0, y: 24 }}
                    animate={
                      active
                        ? { opacity: isActive ? 1 : 0.15, scale: isActive ? 1.02 : 0.96, y: 0 }
                        : { opacity: 1, scale: 1, y: 0 }
                    }
                    transition={{ duration: reduceMotion ? 0 : 0.45, delay: reduceMotion ? 0 : index * 0.05, ease: [0.22, 1, 0.36, 1] }}
                    className="w-[78vw] shrink-0 snap-center sm:w-[52vw] lg:w-[34vw] lg:max-w-[400px]"
                  >
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => (active ? (isActive ? setActiveId(null) : openLook(look)) : openLook(look))}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          if (active && isActive) setActiveId(null)
                          else openLook(look)
                        }
                      }}
                      aria-label={`Voir les articles du ${look.title}`}
                      className="relative block h-[58vh] max-h-[540px] min-h-[360px] cursor-pointer outline-none transition focus-visible:ring-2 focus-visible:ring-primary"
                    >
                      <LookFigure look={look} picked={picked} />
                    </div>
                  </motion.div>
                )
              })}
            </motion.div>
          </div>

          <AnimatePresence>
            {active && (
              <LookPanel
                key={active.id}
                look={active}
                picked={picked}
                onPick={pickColor}
                onClose={() => setActiveId(null)}
              />
            )}
          </AnimatePresence>
        </div>
      ) : (
        <div className="rounded-3xl border border-dashed border-border bg-muted/50 p-8 text-center text-sm text-muted-foreground">
          Aucun look publié pour cette section pour le moment. Publiez des produits et associez-les aux mannequins depuis l'espace admin.
        </div>
      )}
    </section>
  )
}

export function TryTheLook({ products }: { products: Product[] }) {
  const sections = buildMannequinSections(products)
  return (
    <div className="flex flex-col gap-12 md:gap-16" aria-label="Essayage des looks VESTA">
      {sections.map((section) => (
        <LookSection key={section.id} section={section} />
      ))}
    </div>
  )
}
