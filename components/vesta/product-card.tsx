'use client'

import Image from 'next/image'
import Link from 'next/link'
import { Heart, ShoppingBag } from 'lucide-react'
import { toast } from 'sonner'
import { discountPercent, effectivePrice, formatPrice, isOnSale, sizeLabel, totalStock, UNIQUE_SIZE } from '@/lib/catalog'
import { addToCart, toggleFavorite, useHydrated, useVesta } from '@/lib/store'
import type { Product } from '@/lib/types'
import { cn } from '@/lib/utils'

export function FavoriteButton({ productId, className }: { productId: string; className?: string }) {
  const { favorites } = useVesta()
  const hydrated = useHydrated()
  const active = hydrated && favorites.includes(productId)
  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={active ? 'Retirer des favoris' : 'Ajouter aux favoris'}
      onClick={(e) => {
        e.preventDefault()
        const added = toggleFavorite(productId)
        toast.success(added ? 'Ajouté à vos favoris' : 'Retiré de vos favoris')
      }}
      className={cn(
        'flex size-9 items-center justify-center rounded-full bg-background/90 shadow-sm backdrop-blur transition hover:scale-105',
        active ? 'text-primary' : 'text-foreground',
        className,
      )}
    >
      <Heart className="size-[18px]" fill={active ? 'currentColor' : 'none'} aria-hidden="true" />
    </button>
  )
}

export function quickAdd(product: Product) {
  const variant = product.variants.find((v) => v.stock > 0)
  if (!variant) {
    toast.error('Ce produit est en rupture de stock.')
    return
  }
  const res = addToCart(product.id, variant.color, variant.size, 1)
  if (!res.ok) {
    toast.error(res.message)
    return
  }
  const detail =
    variant.size === UNIQUE_SIZE ? variant.color : `${variant.color} · ${sizeLabel(product.sizeType)} ${variant.size}`
  toast.success(`${product.name} ajouté au panier`, {
    description: `${detail} — modifiable dans le panier.`,
    action: { label: 'Voir le panier', onClick: () => (window.location.href = '/panier') },
  })
}

export function ProductCard({ product, priority }: { product: Product; priority?: boolean }) {
  const stock = totalStock(product)
  const sale = isOnSale(product)

  return (
    <article className="group relative flex flex-col overflow-hidden rounded-2xl border border-border bg-card transition duration-300 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-primary/10">
      <Link href={`/produit/${product.id}`} className="relative block aspect-[4/5] overflow-hidden bg-muted">
        <Image
          src={product.images[0] || '/images/vesta-logo-sm.jpg'}
          alt={product.name}
          fill
          sizes="(min-width: 1280px) 22vw, (min-width: 768px) 30vw, 48vw"
          className="object-cover transition duration-500 group-hover:scale-105"
          priority={priority}
          unoptimized={product.images[0]?.startsWith('data:')}
        />
        <div className="absolute left-2.5 top-2.5 flex flex-col items-start gap-1.5">
          {sale && <span className="rounded-full bg-primary px-2.5 py-1 text-xs font-bold text-primary-foreground">−{discountPercent(product)} %</span>}
          {product.isNew && <span className="rounded-full bg-secondary px-2.5 py-1 text-xs font-bold text-secondary-foreground">Nouveau</span>}
          {stock === 0 && <span className="rounded-full bg-foreground px-2.5 py-1 text-xs font-bold text-background">Rupture</span>}
        </div>
      </Link>
      <FavoriteButton productId={product.id} className="absolute right-2.5 top-2.5" />
      <div className="flex flex-1 flex-col gap-2 p-3 md:p-4">
        <h3 className="line-clamp-2 text-sm leading-snug md:text-[15px]">
          <Link href={`/produit/${product.id}`} className="hover:text-primary">
            {product.name}
          </Link>
        </h3>
        <div className="mt-auto flex flex-wrap items-baseline gap-x-2">
          <span className="font-heading text-base font-extrabold text-primary">{formatPrice(effectivePrice(product))}</span>
          {sale && <span className="text-xs text-muted-foreground line-through">{formatPrice(product.price)}</span>}
        </div>
        <button
          type="button"
          onClick={() => quickAdd(product)}
          disabled={stock === 0}
          className="flex h-10 w-full items-center justify-center gap-2 rounded-full bg-foreground text-xs font-semibold text-background transition hover:bg-primary disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground"
        >
          <ShoppingBag className="size-4" aria-hidden="true" />
          {stock === 0 ? 'Indisponible' : 'Ajouter au panier'}
        </button>
      </div>
    </article>
  )
}

export function ProductGrid({ products }: { products: Product[] }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-5 lg:grid-cols-4">
      {products.map((p, i) => (
        <ProductCard key={p.id} product={p} priority={i < 2} />
      ))}
    </div>
  )
}
