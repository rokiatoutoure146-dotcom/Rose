'use client'

import Image from 'next/image'
import Link from 'next/link'
import { RotateCcw, ShieldCheck, Truck } from 'lucide-react'
import { ACCESSOIRES, VETEMENTS, isOnSale, matchesCategory } from '@/lib/catalog'
import { useVesta } from '@/lib/store'
import { HeroCarousel } from './hero-carousel'
import { MannequinCarousel } from './mannequin-carousel'
import { ProductSection } from './product-section'

export function HomeView() {
  const { products, categories, settings } = useVesta()
  const visible = products.filter((p) => p.published)
  const byDate = [...visible].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  const cats = categories.filter((c) => c.visible)
  const inGroup = (slugs: string[]) => visible.filter((p) => slugs.some((s) => matchesCategory(p, s)))

  return (
    <div className="flex flex-col gap-12 md:gap-16">
      <HeroCarousel />
      <MannequinCarousel products={products} />

      <section aria-labelledby="cat-title" className="flex flex-col gap-4">
        <h2 id="cat-title" className="sr-only">
          Catégories
        </h2>
        <ul className="scrollbar-none -mx-4 flex gap-4 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:justify-center md:px-0">
          {cats.map((c) => (
            <li key={c.slug} className="shrink-0">
              <Link href={`/categorie/${c.slug}`} className="group flex w-[76px] flex-col items-center gap-2 text-center">
                <span className="relative size-[72px] overflow-hidden rounded-full p-[3px] bg-vesta-gradient">
                  <span className="relative block size-full overflow-hidden rounded-full border-2 border-background">
                    <Image src={c.image || '/images/vesta-logo-sm.jpg'} alt="" fill sizes="72px" className="object-cover transition group-hover:scale-110" unoptimized={c.image.startsWith('data:')} />
                  </span>
                </span>
                <span className="text-xs font-bold group-hover:text-primary">{c.name}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <ProductSection id="new" eyebrow="Fraîchement arrivé" title="Nouvelle collection" href="/boutique?filtre=nouveautes" products={byDate.filter((p) => p.isNew)} />
      <ProductSection id="best" eyebrow="Plébiscités" title="Meilleures ventes" href="/boutique?tri=ventes" products={[...visible].sort((a, b) => b.sold - a.sold)} />

      <section className="grid gap-4 overflow-hidden rounded-3xl bg-vesta-gradient p-6 text-primary-foreground md:grid-cols-3 md:p-10">
        {[
          { icon: Truck, title: 'Livraison à Bamako', text: `Standard ${settings.delivery.standard.delay}, express ${settings.delivery.express.delay.toLowerCase()}.` },
          { icon: ShieldCheck, title: 'Paiement à la livraison', text: 'Confirmez votre commande, réglez à la réception.' },
          { icon: RotateCcw, title: 'Échange sous 7 jours', text: 'Un souci de taille ? Nous échangeons votre article.' },
        ].map(({ icon: Icon, title, text }) => (
          <div key={title} className="flex items-start gap-3">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-background/15">
              <Icon className="size-5" aria-hidden="true" />
            </span>
            <div>
              <h3 className="text-base">{title}</h3>
              <p className="text-sm leading-relaxed text-primary-foreground/80">{text}</p>
            </div>
          </div>
        ))}
      </section>

      <ProductSection id="trend" eyebrow="On en parle" title="Tendances du moment" href="/boutique?filtre=tendances" products={visible.filter((p) => p.trending)} />
      <ProductSection id="promo" eyebrow="Prix doux" title="Promotions" href="/boutique?promo=1" products={visible.filter(isOnSale)} />
      <ProductSection id="vet" title="Vêtements" href="/collection/vetements" products={inGroup(VETEMENTS)} />
      <ProductSection id="shoes" title="Chaussures" href="/collection/chaussures" products={inGroup(['chaussures'])} />
      <ProductSection id="acc" title="Accessoires" href="/collection/accessoires" products={inGroup(ACCESSOIRES)} />
      <ProductSection id="love" eyebrow="Sélection VESTA" title="Nos coups de cœur" href="/boutique?filtre=coups-de-coeur" products={visible.filter((p) => p.coupDeCoeur)} />
    </div>
  )
}
