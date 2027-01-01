'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { ChevronLeft, ChevronRight, Heart, Minus, PackageX, Plus, Share2, ShoppingBag, Star, X, ZoomIn, Zap } from 'lucide-react'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import {
  UNIQUE_SIZE,
  colorHasStock,
  discountPercent,
  effectivePrice,
  formatDate,
  formatPrice,
  isOnSale,
  productColorImage,
  productColorImages,
  productSizes,
  sizeLabel,
  totalStock,
  variantStock,
} from '@/lib/catalog'
import { addReview, addToCart, toggleFavorite, useHydrated, useVesta } from '@/lib/store'
import type { Product } from '@/lib/types'
import { btn, field, label, textarea } from '@/lib/ui'
import { cn } from '@/lib/utils'
import { EmptyState } from './empty-state'
import { ProductCard } from './product-card'
import { QuickOrderModal } from './quick-order'

export function ProductView() {
  const { id } = useParams<{ id: string }>()
  const { products } = useVesta()
  const hydrated = useHydrated()
  const product = products.find((p) => p.id === id && p.published)

  if (!product) {
    if (!hydrated) return <div className="h-[70vh] animate-pulse rounded-3xl bg-muted" />
    return <EmptyState icon={PackageX} title="Produit introuvable" text="Ce produit n'existe plus ou n'est plus disponible pour le moment." />
  }
  return <ProductDetail key={product.id} product={product} />
}

function Gallery({ product, color, size }: { product: Product; color: string; size: string }) {
  const images = productColorImages(product, color)
  const mannequinImage = productColorImage(product, color)
  const videos = product.videos ?? []
  const [mode, setMode] = useState<'mannequin' | 'photos' | 'video'>('mannequin')
  const [index, setIndex] = useState(0)
  const [lightbox, setLightbox] = useState(false)
  const [zoom, setZoom] = useState<{ x: number; y: number } | null>(null)
  const currentIndex = Math.min(index, images.length - 1)
  const go = (d: number) => setIndex((i) => (i + d + images.length) % images.length)
  const selectedStock = size ? variantStock(product, color, size) : totalStock(product)

  useEffect(() => {
    setIndex(0)
    setZoom(null)
  }, [color])

  const modeToggle = (
    <div className="absolute right-3 top-3 z-30 flex rounded-full bg-background/90 p-1 shadow-lg backdrop-blur" role="tablist" aria-label="Mode d'affichage">
      <button
        type="button"
        role="tab"
        aria-selected={mode === 'mannequin'}
        onClick={() => setMode('mannequin')}
        className={cn('h-8 rounded-full px-3 text-xs font-bold transition', mode === 'mannequin' ? 'bg-primary text-primary-foreground' : 'text-foreground hover:bg-muted')}
      >
        Mannequin
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={mode === 'photos'}
        onClick={() => setMode('photos')}
        className={cn('h-8 rounded-full px-3 text-xs font-bold transition', mode === 'photos' ? 'bg-primary text-primary-foreground' : 'text-foreground hover:bg-muted')}
      >
        Photos
      </button>
      {videos.length > 0 && (
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'video'}
          onClick={() => setMode('video')}
          className={cn('h-8 rounded-full px-3 text-xs font-bold transition', mode === 'video' ? 'bg-primary text-primary-foreground' : 'text-foreground hover:bg-muted')}
        >
          Vidéo
        </button>
      )}
    </div>
  )

  if (mode === 'video' && videos.length > 0) {
    return (
      <div className="relative aspect-[4/5] overflow-hidden rounded-3xl border border-border bg-foreground">
        <video src={videos[0]} controls autoPlay muted loop playsInline className="size-full object-cover" />
        {modeToggle}
      </div>
    )
  }

  if (mode === 'mannequin') {
    return (
      <div className="relative aspect-[4/5] overflow-hidden rounded-3xl border border-border bg-muted">
        <Image
          src={mannequinImage}
          alt={`${product.name} porté par un mannequin VESTA en couleur ${color}`}
          fill
          priority
          sizes="(min-width: 768px) 50vw, 100vw"
          className="object-cover"
          unoptimized={mannequinImage.startsWith('data:')}
        />
        <div
          className="animate-runway-spot pointer-events-none absolute inset-0"
          style={{ background: 'radial-gradient(58% 42% at 50% 0%, rgba(255,255,255,0.35), transparent 72%)' }}
          aria-hidden="true"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-foreground/85 via-foreground/10 to-foreground/25" />
        <div className="pointer-events-none absolute left-4 top-4">
          <span className="rounded-full bg-background/90 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-primary backdrop-blur">
            Essayage mannequin
          </span>
        </div>
        {modeToggle}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col gap-1 bg-gradient-to-t from-foreground/90 to-transparent p-5 pt-12 text-primary-foreground">
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-primary-foreground/75">
            Couleur {color}
            {size ? ` · ${sizeLabel(product.sizeType)} ${size}` : ''}
          </p>
          <h2 className="text-balance text-xl md:text-2xl">{product.name}</h2>
          <p className="text-sm leading-relaxed text-primary-foreground/85">
            {selectedStock > 0 ? `${selectedStock} disponible(s) pour cette variante` : 'Variante indisponible'}
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-3 md:flex-row-reverse">
      <div className="relative aspect-[4/5] flex-1 overflow-hidden rounded-3xl bg-muted">
        <button
          type="button"
          onClick={() => setLightbox(true)}
          className="group relative block size-full cursor-zoom-in"
          aria-label="Agrandir la photo"
          onMouseMove={(e) => {
            const r = e.currentTarget.getBoundingClientRect()
            setZoom({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 })
          }}
          onMouseLeave={() => setZoom(null)}
        >
          <Image
            src={images[currentIndex]}
            alt={`${product.name} — photo ${currentIndex + 1}`}
            fill
            priority
            sizes="(min-width: 768px) 50vw, 100vw"
            className="object-cover transition-transform duration-200 md:group-hover:scale-[1.8]"
            style={zoom ? { transformOrigin: `${zoom.x}% ${zoom.y}%` } : undefined}
            unoptimized={images[currentIndex].startsWith('data:')}
          />
          <span className="absolute bottom-3 right-3 flex items-center gap-1.5 rounded-full bg-background/90 px-3 py-1.5 text-xs font-semibold shadow">
            <ZoomIn className="size-3.5" aria-hidden="true" />
            Zoom
          </span>
        </button>
        {modeToggle}
        {images.length > 1 && (
          <>
            <button type="button" onClick={() => go(-1)} aria-label="Photo précédente" className="absolute left-3 top-1/2 flex size-9 -translate-y-1/2 items-center justify-center rounded-full bg-background/90 shadow md:hidden">
              <ChevronLeft className="size-5" aria-hidden="true" />
            </button>
            <button type="button" onClick={() => go(1)} aria-label="Photo suivante" className="absolute right-3 top-1/2 flex size-9 -translate-y-1/2 items-center justify-center rounded-full bg-background/90 shadow md:hidden">
              <ChevronRight className="size-5" aria-hidden="true" />
            </button>
          </>
        )}
      </div>
      {images.length > 1 && (
        <div className="flex gap-2 md:w-20 md:flex-col">
          {images.map((src, i) => (
            <button
              key={src + i}
              type="button"
              onClick={() => setIndex(i)}
              aria-label={`Voir la photo ${i + 1}`}
              aria-current={i === currentIndex}
              className={cn('relative aspect-square w-16 overflow-hidden rounded-xl border-2 md:w-full', i === currentIndex ? 'border-primary' : 'border-transparent opacity-70 hover:opacity-100')}
            >
              <Image src={src} alt="" fill sizes="80px" className="object-cover" unoptimized={src.startsWith('data:')} />
            </button>
          ))}
        </div>
      )}

      {lightbox && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-foreground/95" role="dialog" aria-modal="true" aria-label="Galerie photo">
          <button type="button" onClick={() => setLightbox(false)} aria-label="Fermer la galerie" className="absolute right-4 top-4 z-10 flex size-11 items-center justify-center rounded-full bg-background text-foreground">
            <X className="size-5" aria-hidden="true" />
          </button>
          <div className="relative h-[85dvh] w-full max-w-3xl">
            <Image src={images[currentIndex]} alt={`${product.name} — photo ${currentIndex + 1}`} fill sizes="100vw" className="object-contain" unoptimized={images[currentIndex].startsWith('data:')} />
          </div>
          {images.length > 1 && (
            <>
              <button type="button" onClick={() => go(-1)} aria-label="Photo précédente" className="absolute left-4 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-full bg-background text-foreground">
                <ChevronLeft className="size-5" aria-hidden="true" />
              </button>
              <button type="button" onClick={() => go(1)} aria-label="Photo suivante" className="absolute right-4 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-full bg-background text-foreground">
                <ChevronRight className="size-5" aria-hidden="true" />
              </button>
            </>
          )}
        </div>
      )}
    </div>
  )
}

function Stars({ value, className }: { value: number; className?: string }) {
  return (
    <span className={cn('flex text-primary', className)} aria-label={`${value.toFixed(1)} sur 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} className="size-4" fill={n <= Math.round(value) ? 'currentColor' : 'none'} aria-hidden="true" />
      ))}
    </span>
  )
}

function ProductDetail({ product }: { product: Product }) {
  const router = useRouter()
  const { favorites, reviews, products, categories } = useVesta()
  const hydrated = useHydrated()
  const isFav = hydrated && favorites.includes(product.id)
  const sizes = productSizes(product)
  const unique = product.sizeType === 'unique'
  const firstColor = product.colors.find((c) => colorHasStock(product, c.name))?.name ?? product.colors[0]?.name ?? ''
  const [color, setColor] = useState(firstColor)
  const [size, setSize] = useState(unique ? UNIQUE_SIZE : '')
  const [qty, setQty] = useState(1)
  const [orderOpen, setOrderOpen] = useState(false)

  const stock = totalStock(product)
  const selectedStock = size ? variantStock(product, color, size) : 0
  const approved = reviews.filter((r) => r.productId === product.id && r.approved)
  const avg = approved.length ? approved.reduce((s, r) => s + r.rating, 0) / approved.length : 0
  const similar = products
    .filter((p) => p.published && p.id !== product.id && p.categories.some((c) => product.categories.includes(c)))
    .slice(0, 4)
  const catNames = categories.filter((c) => product.categories.includes(c.slug)).map((c) => c.name)
  const primaryCategory =
    categories.find((c) => product.categories.includes(c.slug)) ?? categories.find((c) => product.audience.includes(c.slug))

  const add = () => {
    if (!size) {
      toast.error(`Veuillez choisir une ${product.sizeType === 'pointure' ? 'pointure' : 'taille'}.`)
      return false
    }
    const res = addToCart(product.id, color, size, qty)
    if (!res.ok) {
      toast.error(res.message)
      return false
    }
    return true
  }

  const share = async () => {
    const url = window.location.href
    const data = { title: `${product.name} — VESTA`, text: `${product.name} à ${formatPrice(effectivePrice(product))} chez VESTA`, url }
    try {
      if (navigator.share) {
        await navigator.share(data)
        return
      }
      await navigator.clipboard.writeText(url)
      toast.success('Lien du produit copié dans le presse-papiers.')
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        window.open(`https://wa.me/?text=${encodeURIComponent(`${data.text} : ${url}`)}`, '_blank', 'noopener')
      }
    }
  }

  return (
    <div className="flex flex-col gap-14">
      <nav aria-label="Fil d'Ariane" className="-mb-8 text-xs text-muted-foreground">
        <Link href="/" className="hover:text-primary">Accueil</Link> / <Link href="/boutique" className="hover:text-primary">Boutique</Link>
        {primaryCategory && (
          <>
            {' / '}
            <Link href={`/categorie/${primaryCategory.slug}`} className="hover:text-primary">{primaryCategory.name}</Link>
          </>
        )}
        {' / '}<span className="text-foreground">{product.name}</span>
      </nav>

      <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-[1.15fr_1fr] lg:gap-14">
        <div className="lg:sticky lg:top-24 lg:self-start">
          <Gallery product={product} color={color} size={size} />
        </div>

        <div className="flex flex-col gap-6">
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap gap-2">
              {product.isNew && <span className="rounded-full bg-secondary px-3 py-1 text-xs font-bold text-secondary-foreground">Nouveau</span>}
              {isOnSale(product) && <span className="rounded-full bg-primary px-3 py-1 text-xs font-bold text-primary-foreground">−{discountPercent(product)} %</span>}
              {catNames.map((n) => (
                <span key={n} className="rounded-full bg-muted px-3 py-1 text-xs font-semibold">{n}</span>
              ))}
            </div>
            <h1 className="text-balance text-3xl leading-tight md:text-4xl">{product.name}</h1>
            {approved.length > 0 && (
              <a href="#avis" className="flex items-center gap-2 text-sm text-muted-foreground hover:text-primary">
                <Stars value={avg} /> {avg.toFixed(1)} · {approved.length} avis
              </a>
            )}
            <div className="flex items-baseline gap-3">
              <span className="font-heading text-3xl font-extrabold text-primary">{formatPrice(effectivePrice(product))}</span>
              {isOnSale(product) && <span className="text-lg text-muted-foreground line-through">{formatPrice(product.price)}</span>}
            </div>
            <dl className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
              <div className="flex gap-1.5"><dt className="text-muted-foreground">Référence :</dt><dd className="font-semibold">{product.ref}</dd></div>
              <div className="flex gap-1.5">
                <dt className="text-muted-foreground">Disponibilité :</dt>
                <dd className={cn('font-semibold', stock > 0 ? 'text-secondary' : 'text-destructive')}>
                  {stock === 0 ? 'Rupture de stock' : stock <= 5 ? `Plus que ${stock} en stock` : 'En stock'}
                </dd>
              </div>
            </dl>
          </div>

          <p className="leading-relaxed text-muted-foreground">{product.description}</p>

          {product.colors.length > 0 && (
            <fieldset>
              <legend className="mb-3 text-sm font-bold">
                Couleur : <span className="font-normal text-muted-foreground">{color}</span>
              </legend>
              <div className="flex flex-wrap gap-3">
                {product.colors.map((c) => {
                  const available = colorHasStock(product, c.name)
                  return (
                    <button
                      key={c.name}
                      type="button"
                      disabled={!available}
                      aria-pressed={color === c.name}
                      aria-label={`${c.name}${available ? '' : ' (indisponible)'}`}
                      title={c.name}
                      onClick={() => {
                        setColor(c.name)
                        if (!unique && size && variantStock(product, c.name, size) === 0) setSize('')
                        setQty(1)
                      }}
                      className={cn(
                        'relative size-11 rounded-full border-2 p-1 transition disabled:cursor-not-allowed disabled:opacity-35',
                        color === c.name ? 'border-primary' : 'border-border hover:border-foreground',
                      )}
                    >
                      <span className="block size-full rounded-full border border-border" style={{ backgroundColor: c.hex }} />
                      {!available && <span className="absolute left-1/2 top-1/2 h-0.5 w-10 -translate-x-1/2 -translate-y-1/2 -rotate-45 bg-foreground" aria-hidden="true" />}
                    </button>
                  )
                })}
              </div>
            </fieldset>
          )}

          {!unique && (
            <fieldset>
              <legend className="mb-3 text-sm font-bold">
                {sizeLabel(product.sizeType)} : <span className="font-normal text-muted-foreground">{size || 'à choisir'}</span>
              </legend>
              <div className="flex flex-wrap gap-2">
                {sizes.map((s) => {
                  const available = variantStock(product, color, s) > 0
                  return (
                    <button
                      key={s}
                      type="button"
                      disabled={!available}
                      aria-pressed={size === s}
                      onClick={() => {
                        setSize(s)
                        setQty(1)
                      }}
                      className={cn(
                        'h-11 min-w-12 rounded-xl border px-3 text-sm font-semibold transition disabled:cursor-not-allowed disabled:border-dashed disabled:text-muted-foreground disabled:line-through',
                        size === s ? 'border-primary bg-primary text-primary-foreground' : 'border-border hover:border-primary',
                      )}
                    >
                      {s}
                    </button>
                  )
                })}
              </div>
            </fieldset>
          )}

          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-4">
              <span className="text-sm font-bold">Quantité</span>
              <div className="flex items-center rounded-full border border-border">
                <button type="button" onClick={() => setQty(Math.max(1, qty - 1))} disabled={qty <= 1} aria-label="Diminuer la quantité" className="flex size-10 items-center justify-center rounded-full hover:bg-muted disabled:opacity-40">
                  <Minus className="size-4" aria-hidden="true" />
                </button>
                <span className="w-10 text-center font-bold" aria-live="polite">{qty}</span>
                <button
                  type="button"
                  onClick={() => (size && qty >= selectedStock ? toast.error(`Seulement ${selectedStock} disponible(s) pour cette variante.`) : setQty(qty + 1))}
                  aria-label="Augmenter la quantité"
                  className="flex size-10 items-center justify-center rounded-full hover:bg-muted"
                >
                  <Plus className="size-4" aria-hidden="true" />
                </button>
              </div>
              {size && selectedStock > 0 && <span className="text-xs text-muted-foreground">{selectedStock} disponible(s)</span>}
            </div>

            <div className="grid grid-cols-[1fr_auto] gap-2 sm:grid-cols-[1fr_1fr_auto]">
              <button
                type="button"
                disabled={stock === 0}
                onClick={() => {
                  if (add()) toast.success(`${product.name} ajouté au panier`, { action: { label: 'Voir le panier', onClick: () => router.push('/panier') } })
                }}
                className={cn(btn.secondary, 'h-12')}
              >
                <ShoppingBag aria-hidden="true" />
                Ajouter au panier
              </button>
              <button
                type="button"
                onClick={() => toast.success(toggleFavorite(product.id) ? 'Ajouté à vos favoris' : 'Retiré de vos favoris')}
                aria-pressed={isFav}
                aria-label={isFav ? 'Retirer des favoris' : 'Ajouter aux favoris'}
                className={cn(btn.icon, 'size-12 sm:order-last', isFav && 'border-primary text-primary')}
              >
                <Heart fill={isFav ? 'currentColor' : 'none'} aria-hidden="true" />
              </button>
              <button
                type="button"
                disabled={stock === 0}
                onClick={() => add() && setOrderOpen(true)}
                className={cn(btn.gradient, 'col-span-2 h-12 sm:col-span-1')}
              >
                <Zap aria-hidden="true" />
                Commander
              </button>
            </div>
            <button type="button" onClick={share} className={cn(btn.ghost, 'w-fit px-2')}>
              <Share2 aria-hidden="true" />
              Partager le produit
            </button>
          </div>

          {product.details.length > 0 && (
            <div className="rounded-2xl bg-muted/70 p-5">
              <h2 className="mb-3 text-base">Informations complémentaires</h2>
              <ul className="flex flex-col gap-1.5 text-sm leading-relaxed text-muted-foreground">
                {product.details.map((d) => (
                  <li key={d} className="flex gap-2"><span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />{d}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      <QuickOrderModal open={orderOpen} onClose={() => setOrderOpen(false)} />

      <Reviews productId={product.id} approved={approved} avg={avg} />

      {similar.length > 0 && (
        <section aria-labelledby="similar" className="flex flex-col gap-5">
          <h2 id="similar" className="text-2xl">Vous aimerez aussi</h2>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-5">
            {similar.map((p) => <ProductCard key={p.id} product={p} />)}
          </div>
        </section>
      )}
    </div>
  )
}

function Reviews({ productId, approved, avg }: { productId: string; approved: ReturnType<typeof useVesta>['reviews']; avg: number }) {
  const [rating, setRating] = useState(5)
  const [author, setAuthor] = useState('')
  const [comment, setComment] = useState('')

  return (
    <section id="avis" aria-labelledby="avis-title" className="grid gap-8 rounded-3xl border border-border p-6 md:grid-cols-2 md:p-8">
      <div className="flex flex-col gap-4">
        <h2 id="avis-title" className="text-2xl">Avis clients</h2>
        {approved.length === 0 ? (
          <p className="text-sm text-muted-foreground">Aucun avis pour le moment. Soyez la première personne à donner votre avis !</p>
        ) : (
          <>
            <p className="flex items-center gap-2 text-sm"><Stars value={avg} /> <strong>{avg.toFixed(1)} / 5</strong> · {approved.length} avis</p>
            <ul className="flex flex-col gap-4">
              {approved.map((r) => (
                <li key={r.id} className="border-b border-border pb-4 last:border-0">
                  <div className="flex items-center justify-between gap-2">
                    <strong className="text-sm">{r.author}</strong>
                    <span className="text-xs text-muted-foreground">{formatDate(r.createdAt)}</span>
                  </div>
                  <Stars value={r.rating} className="my-1" />
                  <p className="text-sm leading-relaxed text-muted-foreground">{r.comment}</p>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
      <form
        className="flex flex-col gap-4 rounded-2xl bg-muted/60 p-5"
        onSubmit={(e) => {
          e.preventDefault()
          if (author.trim().length < 2 || comment.trim().length < 5) {
            toast.error('Indiquez votre prénom et un commentaire d’au moins 5 caractères.')
            return
          }
          addReview({ productId, author: author.trim().slice(0, 60), rating, comment: comment.trim().slice(0, 600) })
          setAuthor('')
          setComment('')
          setRating(5)
          toast.success('Merci ! Votre avis sera publié après validation par VESTA.')
        }}
      >
        <h3 className="text-lg">Donner mon avis</h3>
        <fieldset>
          <legend className={label}>Note</legend>
          <div className="mt-2 flex gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" onClick={() => setRating(n)} aria-label={`${n} étoile${n > 1 ? 's' : ''}`} aria-pressed={rating === n} className="text-primary">
                <Star className="size-7" fill={n <= rating ? 'currentColor' : 'none'} aria-hidden="true" />
              </button>
            ))}
          </div>
        </fieldset>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="rev-author" className={label}>Prénom</label>
          <input id="rev-author" value={author} onChange={(e) => setAuthor(e.target.value)} maxLength={60} className={field} />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="rev-comment" className={label}>Commentaire</label>
          <textarea id="rev-comment" value={comment} onChange={(e) => setComment(e.target.value)} maxLength={600} className={textarea} />
        </div>
        <button type="submit" className={cn(btn.primary, 'w-fit')}>Publier mon avis</button>
      </form>
    </section>
  )
}
