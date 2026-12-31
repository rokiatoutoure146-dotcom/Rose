'use client'

import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useVesta } from '@/lib/store'
import { cn } from '@/lib/utils'

export function HeroCarousel() {
  const { banners } = useVesta()
  const active = banners.filter((b) => b.active)
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const count = active.length
  const current = count ? index % count : 0

  useEffect(() => {
    if (paused || count < 2) return
    const t = setInterval(() => setIndex((i) => (i + 1) % count), 6000)
    return () => clearInterval(t)
  }, [paused, count])

  if (count === 0) return null

  return (
    <section
      aria-roledescription="carrousel"
      aria-label="Bannières promotionnelles"
      className="relative overflow-hidden rounded-3xl bg-secondary"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="relative aspect-[4/5] sm:aspect-[16/9] lg:aspect-[21/8]">
        {active.map((b, i) => (
          <div
            key={b.id}
            role="group"
            aria-roledescription="diapositive"
            aria-label={`${i + 1} sur ${count}`}
            aria-hidden={i !== current}
            className={cn('absolute inset-0 transition-opacity duration-700', i === current ? 'opacity-100' : 'pointer-events-none opacity-0')}
          >
            <Image
              src={b.image}
              alt=""
              fill
              priority={i === 0}
              sizes="100vw"
              className="object-cover object-[70%_center]"
              unoptimized={b.image?.startsWith('data:')}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-secondary/90 via-secondary/40 to-transparent sm:bg-gradient-to-r sm:from-secondary/85 sm:via-secondary/45" />
            <div className="absolute inset-x-0 bottom-0 flex flex-col items-start gap-4 p-6 sm:inset-y-0 sm:max-w-xl sm:justify-center sm:p-10 lg:p-14">
              <span className="rounded-full bg-background/15 px-3 py-1 text-xs font-bold uppercase tracking-[0.2em] text-primary-foreground backdrop-blur">
                VESTA · Collection 2026
              </span>
              <h2 className={cn('text-balance text-3xl leading-tight text-primary-foreground md:text-5xl', i === current && 'animate-rise')}>
                {b.title}
              </h2>
              <p className="text-pretty text-sm leading-relaxed text-primary-foreground/85 md:text-base">{b.subtitle}</p>
              <Link
                href={b.link || '/boutique'}
                tabIndex={i === current ? 0 : -1}
                className="inline-flex h-12 items-center gap-2 rounded-full bg-primary px-7 text-sm font-bold uppercase tracking-wider text-primary-foreground shadow-lg shadow-primary/40 transition hover:gap-3 hover:bg-primary/90"
              >
                {b.ctaLabel || 'Découvrir'}
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        ))}
      </div>
      {count > 1 && (
        <>
          <div className="absolute bottom-5 right-5 flex items-center gap-2 sm:bottom-6 sm:right-6">
            <button
              type="button"
              onClick={() => setIndex((current - 1 + count) % count)}
              aria-label="Bannière précédente"
              className="hidden size-10 items-center justify-center rounded-full bg-background/20 text-primary-foreground backdrop-blur transition hover:bg-background/35 sm:flex"
            >
              <ChevronLeft className="size-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setIndex((current + 1) % count)}
              aria-label="Bannière suivante"
              className="hidden size-10 items-center justify-center rounded-full bg-background/20 text-primary-foreground backdrop-blur transition hover:bg-background/35 sm:flex"
            >
              <ChevronRight className="size-5" aria-hidden="true" />
            </button>
          </div>
          <div className="absolute right-6 top-6 flex gap-1.5 sm:bottom-8 sm:left-10 sm:right-auto sm:top-auto lg:left-14">
            {active.map((b, i) => (
              <button
                key={b.id}
                type="button"
                onClick={() => setIndex(i)}
                aria-label={`Afficher la bannière ${i + 1}`}
                aria-current={i === current}
                className={cn('h-2 rounded-full transition-all', i === current ? 'w-7 bg-primary' : 'w-2 bg-background/60')}
              />
            ))}
          </div>
        </>
      )}
    </section>
  )
}
