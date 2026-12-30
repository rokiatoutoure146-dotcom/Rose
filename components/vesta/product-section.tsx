import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import type { Product } from '@/lib/types'
import { ProductCard } from './product-card'

export function ProductSection({
  id,
  title,
  eyebrow,
  href,
  products,
}: {
  id: string
  title: string
  eyebrow?: string
  href: string
  products: Product[]
}) {
  if (products.length === 0) return null
  return (
    <section aria-labelledby={id} className="flex flex-col gap-5">
      <div className="flex items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          {eyebrow && <span className="text-xs font-bold uppercase tracking-[0.2em] text-primary">{eyebrow}</span>}
          <h2 id={id} className="text-balance text-2xl md:text-3xl">
            {title}
          </h2>
        </div>
        <Link href={href} className="group flex shrink-0 items-center gap-1 text-sm font-semibold text-secondary hover:text-primary">
          Tout voir
          <ArrowRight className="size-4 transition group-hover:translate-x-0.5" aria-hidden="true" />
        </Link>
      </div>
      <div className="scrollbar-none -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 md:mx-0 md:grid md:grid-cols-3 md:gap-5 md:overflow-visible md:px-0 lg:grid-cols-4">
        {products.slice(0, 8).map((p) => (
          <div key={p.id} className="w-[46%] shrink-0 snap-start sm:w-[31%] md:w-auto">
            <ProductCard product={p} />
          </div>
        ))}
      </div>
    </section>
  )
}
