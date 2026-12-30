'use client'

import Image from 'next/image'
import Link from 'next/link'
import { ChevronLeft, ChevronRight, Plus, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { colorHasStock, productColorImage } from '@/lib/catalog'
import { buildMannequinSections, type MannequinLook, type MannequinSectionData, type MannequinWearable } from '@/lib/mannequins'
import type { MannequinSection, MannequinSlot, Product } from '@/lib/types'
import { cn } from '@/lib/utils'

const SLOT_META: Record<MannequinSlot, { label: string; x: number; y: number; chip: string }> = {
  dress: { label: 'Robe / Ensemble', x: 50, y: 56, chip: 'size-20 md:size-24' },
  top: { label: 'Haut / Veste', x: 50, y: 30, chip: 'size-16 md:size-20' },
  bottom: { label: 'Bas / Jupe', x: 50, y: 76, chip: 'size-16 md:size-20' },
  shoes: { label: 'Chaussures', x: 50, y: 91, chip: 'size-14 md:size-16' },
  bag: { label: 'Sac', x: 84, y: 58, chip: 'size-14 md:size-16' },
  jewelry: { label: 'Bijoux', x: 16, y: 40, chip: 'size-12 md:size-14' },
  accessory: { label: 'Accessoire', x: 80, y: 24, chip: 'size-12 md:size-14' },
}

const SECTION_STYLE: Record<MannequinSection, { badge: string; title: string; bar: string }> = {
  hommes: {
    badge: 'bg-accent/15 text-secondary',
    title: 'text-secondary',
    bar: 'from-accent/60 via-secondary/50 to-primary/50',
  },
  femmes: {
    badge: 'bg-primary/10 text-primary',
    title: 'text-primary',
    bar: 'from-primary/60 via-soft/60 to-secondary/60',
  },
  enfants: {
    badge: 'bg-secondary/10 text-secondary',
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

function LookCard({ look, index }: { look: MannequinLook; index: number }) {
  const [picked, setPicked] = useState<Record<string, string>>({})
  const [activeId, setActiveId] = useState<string | null>(null)
  const colorFor = (product: Product) => picked[product.id] ?? firstColor(product)
  const active = look.wearables.find((w) => w.product.id === activeId) ?? null
  const primary = look.wearables.find((w) => w.slot === 'dress') ?? look.wearables.find((w) => w.slot === 'top') ?? look.wearables[0]
  const primaryImage = primary ? productColorImage(primary.product, colorFor(primary.product)) : '/images/vesta-logo-sm.jpg'

  return (
    <article className="animate-look-in group relative w-[84%] shrink-0 snap-start overflow-hidden rounded-[28px] border border-border bg-muted shadow-sm transition duration-300 hover:shadow-2xl hover:shadow-primary/15 sm:w-[60%] lg:w-[43%]" style={{ animationDelay: `${index * 70}ms` }}>
      <div className="relative aspect-[4/5]">
        <Image
          src={primaryImage}
          alt={`${look.title} — présentation mannequin VESTA`}
          fill
          sizes="(min-width: 1024px) 43vw, (min-width: 640px) 60vw, 84vw"
          className="object-cover transition duration-700 group-hover:scale-[1.04]"
          unoptimized={primaryImage.startsWith('data:')}
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-foreground/80 via-foreground/10 to-foreground/25" />
        <div
          className="animate-runway-spot pointer-events-none absolute inset-0"
          style={{ background: 'radial-gradient(58% 42% at 50% 0%, rgba(255,255,255,0.38), transparent 72%)' }}
          aria-hidden="true"
        />
        <div className="pointer-events-none absolute left-4 top-4 flex flex-wrap gap-2">
          <span className={cn('rounded-full px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.16em] backdrop-blur', SECTION_STYLE[look.section].badge)}>
            {look.section === 'hommes' ? 'Homme' : look.section === 'femmes' ? 'Femme' : 'Enfant'}
          </span>
          <span className="rounded-full bg-background/90 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-foreground backdrop-blur">
            Look {look.id.split('-').pop()}
          </span>
        </div>

        {look.wearables.map((wearable) => {
          const meta = SLOT_META[wearable.slot]
          const selected = colorFor(wearable.product)
          const image = productColorImage(wearable.product, selected)
          const isActive = activeId === wearable.product.id
          return (
            <button
              key={`${wearable.product.id}-${wearable.slot}`}
              type="button"
              onClick={() => setActiveId(isActive ? null : wearable.product.id)}
              aria-label={`${meta.label} : ${wearable.product.name}. Choisir la couleur et voir la catégorie.`}
              aria-expanded={isActive}
              className={cn(
                'absolute z-20 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1 transition duration-200 hover:z-30 focus-visible:z-30',
              )}
              style={{ left: `${meta.x}%`, top: `${meta.y}%` }}
            >
              <span
                className={cn(
                  'relative flex items-center justify-center overflow-hidden rounded-full border-4 border-background bg-background/90 shadow-xl shadow-foreground/20 ring-2 transition group-hover:scale-105',
                  meta.chip,
                  isActive ? 'ring-primary' : 'ring-transparent',
                )}
              >
                <Image src={image} alt="" fill sizes="96px" className="object-cover" unoptimized={image.startsWith('data:')} />
                <span className="absolute inset-0 flex items-center justify-center bg-foreground/25 opacity-0 transition group-hover:opacity-100">
                  <Plus className="size-4 text-background" aria-hidden="true" />
                </span>
              </span>
              <span className="max-w-24 rounded-full bg-background/95 px-2 py-1 text-center text-[10px] font-bold uppercase tracking-wide text-foreground shadow-md backdrop-blur">
                {wearable.product.name.split(' ').slice(0, 2).join(' ')}
              </span>
            </button>
          )
        })}

        {active && (
          <div className="absolute inset-x-3 bottom-24 z-40 rounded-3xl border border-border bg-background/95 p-4 text-foreground shadow-2xl backdrop-blur">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-primary">{SLOT_META[active.slot].label}</p>
                <h3 className="truncate text-base font-bold">{active.product.name}</h3>
              </div>
              <button type="button" onClick={() => setActiveId(null)} aria-label="Fermer le sélecteur" className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-foreground transition hover:bg-primary hover:text-primary-foreground">
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label={`Couleurs disponibles pour ${active.product.name}`}>
              {active.product.colors.map((color) => {
                const inStock = colorHasStock(active.product, color.name)
                const selected = colorFor(active.product) === color.name
                return (
                  <button
                    key={color.name}
                    type="button"
                    disabled={!inStock}
                    onClick={() => setPicked((prev) => ({ ...prev, [active.product.id]: color.name }))}
                    aria-pressed={selected}
                    title={inStock ? color.name : `${color.name} — épuisé`}
                    className={cn(
                      'flex items-center gap-2 rounded-full border py-1.5 pl-1.5 pr-3 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-40',
                      selected ? 'border-primary bg-primary/10 text-primary' : 'border-border bg-background text-foreground hover:border-primary',
                    )}
                  >
                    <span className="size-5 rounded-full border border-black/10" style={{ backgroundColor: color.hex }} aria-hidden="true" />
                    {color.name}
                    {!inStock && <span className="text-[10px] uppercase text-muted-foreground">Épuisé</span>}
                  </button>
                )
              })}
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              <Link href={categoryHref(active.product)} className="inline-flex h-9 items-center rounded-full bg-muted px-4 text-xs font-bold text-foreground transition hover:bg-primary hover:text-primary-foreground">
                Voir la catégorie
              </Link>
              <Link href={`/produit/${active.product.id}`} className="inline-flex h-9 items-center rounded-full bg-primary px-4 text-xs font-bold text-primary-foreground transition hover:bg-primary/90">
                Voir l'article
              </Link>
            </div>
          </div>
        )}

        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col gap-1 bg-gradient-to-t from-foreground/90 to-transparent p-5 pt-12 text-primary-foreground">
          <h3 className="text-balance text-xl md:text-2xl">{look.title}</h3>
          <p className="line-clamp-2 max-w-md text-sm leading-relaxed text-primary-foreground/85">{look.subtitle}</p>
          <p className="mt-1 text-xs font-semibold uppercase tracking-[0.14em] text-primary-foreground/75">
            {look.wearables.length} article{look.wearables.length > 1 ? 's' : ''} cliquable{look.wearables.length > 1 ? 's' : ''}
          </p>
        </div>
      </div>
    </article>
  )
}

function MannequinSectionCarousel({ section }: { section: MannequinSectionData }) {
  const trackRef = useRef<HTMLDivElement>(null)
  const [canScrollLeft, setCanScrollLeft] = useState(false)
  const [canScrollRight, setCanScrollRight] = useState(true)
  const style = SECTION_STYLE[section.id]

  useEffect(() => {
    const el = trackRef.current
    if (!el) return
    const update = () => {
      setCanScrollLeft(el.scrollLeft > 8)
      setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 8)
    }
    update()
    el.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    return () => {
      el.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [])

  const scroll = (direction: -1 | 1) => {
    const el = trackRef.current
    if (!el) return
    el.scrollBy({ left: direction * Math.max(el.clientWidth * 0.86, 340), behavior: 'smooth' })
  }

  return (
    <section aria-labelledby={`${section.id}-title`} className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="max-w-2xl">
          <span className={cn('inline-flex rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-[0.18em]', style.badge)}>
            {section.id === 'hommes' ? 'Première section' : section.id === 'femmes' ? 'Deuxième section' : 'Troisième section'}
          </span>
          <h2 id={`${section.id}-title`} className={cn('mt-2 text-balance text-2xl md:text-3xl', style.title)}>
            {section.title}
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{section.subtitle}</p>
        </div>
        <div className="flex items-center gap-2" aria-label={`Contrôles du carrousel ${section.title}`}>
          <button type="button" onClick={() => scroll(-1)} disabled={!canScrollLeft} aria-label={`Défiler ${section.title} vers la gauche`} className="flex size-11 items-center justify-center rounded-full border border-border bg-background text-foreground shadow-sm transition hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-40">
            <ChevronLeft className="size-5" aria-hidden="true" />
          </button>
          <button type="button" onClick={() => scroll(1)} disabled={!canScrollRight} aria-label={`Défiler ${section.title} vers la droite`} className="flex size-11 items-center justify-center rounded-full border border-border bg-background text-foreground shadow-sm transition hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-40">
            <ChevronRight className="size-5" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className={cn('h-1.5 w-full rounded-full bg-gradient-to-r opacity-70', style.bar)} aria-hidden="true" />

      {section.looks.length ? (
        <div className="relative">
          <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-8 bg-gradient-to-r from-background to-transparent md:w-14" aria-hidden="true" />
          <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-8 bg-gradient-to-l from-background to-transparent md:w-14" aria-hidden="true" />
          <div
            ref={trackRef}
            className="scrollbar-none -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 md:mx-0 md:px-0"
            role="list"
            aria-label={`Présentations ${section.title}`}
          >
            {section.looks.map((look, index) => (
              <div key={look.id} role="listitem">
                <LookCard look={look} index={index} />
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="rounded-3xl border border-dashed border-border bg-muted/50 p-8 text-center text-sm text-muted-foreground">
          Aucun look publié pour cette section pour le moment. Publiez des produits et associez-les aux mannequins depuis l'espace admin.
        </div>
      )}
    </section>
  )
}

export function MannequinCarousel({ products }: { products: Product[] }) {
  const sections = buildMannequinSections(products)
  return (
    <div className="flex flex-col gap-12 md:gap-16" aria-label="Mannequins virtuels VESTA">
      {sections.map((section) => (
        <MannequinSectionCarousel key={section.id} section={section} />
      ))}
    </div>
  )
}
