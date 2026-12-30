'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'
import { Clock, Mail, MapPin, MessageCircle, Phone } from 'lucide-react'
import { contactLinks } from './site-footer'
import { useHydrated, useVesta } from '@/lib/store'
import type { Settings } from '@/lib/types'
import { btn, card } from '@/lib/ui'
import { EmptyState } from './empty-state'
import { PackageSearch } from 'lucide-react'

const INFO_PAGES = {
  livraison: { title: 'Informations de livraison', getText: (s: Settings) => s.deliveryInfo },
  conditions: { title: 'Conditions générales', getText: (s: Settings) => s.cgv },
  confidentialite: { title: 'Politique de confidentialité', getText: (s: Settings) => s.privacy },
  retours: { title: 'Politique de retour', getText: (s: Settings) => s.returns },
} as const

type InfoSlug = keyof typeof INFO_PAGES

export function InfoView() {
  const { slug } = useParams<{ slug: string }>()
  const { settings } = useVesta()
  const hydrated = useHydrated()
  const page = INFO_PAGES[slug as InfoSlug]

  if (!hydrated) return <div className="h-96 animate-pulse rounded-3xl bg-muted" />
  if (!page) {
    return <EmptyState icon={PackageSearch} title="Page introuvable" text="Cette page d'information n'existe pas." actionLabel="Retour à l'accueil" actionHref="/" />
  }

  const links = contactLinks(settings.phone, settings.whatsapp, settings.email)

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="flex flex-col gap-2">
        <span className="text-xs font-bold uppercase tracking-[0.2em] text-primary">VESTA · Informations</span>
        <h1 className="text-3xl md:text-4xl">{page.title}</h1>
      </div>
      <section className={card}>
        <div className="whitespace-pre-line p-6 text-sm leading-7 text-muted-foreground md:p-8">{page.getText(settings)}</div>
      </section>
      <section className="grid gap-4 rounded-3xl bg-muted/70 p-6 sm:grid-cols-3">
        <a href={links.tel} className="flex items-center gap-3 text-sm font-semibold transition hover:text-primary">
          <span className="flex size-10 items-center justify-center rounded-full bg-primary text-primary-foreground"><Phone className="size-4" aria-hidden="true" /></span>
          Appeler la boutique
        </a>
        <a href={links.wa} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 text-sm font-semibold transition hover:text-primary">
          <span className="flex size-10 items-center justify-center rounded-full bg-secondary text-secondary-foreground"><MessageCircle className="size-4" aria-hidden="true" /></span>
          WhatsApp
        </a>
        <a href={links.mail} className="flex items-center gap-3 text-sm font-semibold transition hover:text-primary">
          <span className="flex size-10 items-center justify-center rounded-full bg-soft text-foreground"><Mail className="size-4" aria-hidden="true" /></span>
          Envoyer un e-mail
        </a>
      </section>
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <Clock className="size-4" aria-hidden="true" />{settings.hours}
      </p>
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <MapPin className="size-4" aria-hidden="true" />{settings.address}
      </p>
      <Link href="/boutique" className={`${btn.primary} w-fit`}>Continuer mes achats</Link>
    </div>
  )
}
