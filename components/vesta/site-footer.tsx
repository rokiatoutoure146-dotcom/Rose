'use client'

import Link from 'next/link'
import { Clock, Mail, MapPin, MessageCircle, Phone } from 'lucide-react'
import { useVesta } from '@/lib/store'
import { Logo } from './logo'
import { InstallButton } from './install-button'

export function contactLinks(phone: string, whatsapp: string, email: string) {
  return {
    tel: `tel:+${phone.replace(/\D/g, '')}`,
    wa: `https://wa.me/${whatsapp.replace(/\D/g, '')}`,
    mail: `mailto:${email}`,
  }
}

export function SiteFooter() {
  const { settings, categories } = useVesta()
  const links = contactLinks(settings.phone, settings.whatsapp, settings.email)
  const cats = categories.filter((c) => c.visible).slice(0, 9)

  return (
    <footer className="mt-16 bg-foreground text-background">
      <div className="h-1.5 bg-vesta-gradient" />
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 md:grid-cols-2 md:px-6 lg:grid-cols-4">
        <div className="flex flex-col gap-4">
          <Logo size={44} className="[&>span]:text-background" />
          <p className="text-sm leading-relaxed text-background/70">{settings.description}</p>
          <InstallButton variant="footer" />
        </div>

        <div>
          <h2 className="mb-4 text-base text-background">Nos catégories</h2>
          <ul className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm text-background/70">
            {cats.map((c) => (
              <li key={c.slug}>
                <Link href={`/categorie/${c.slug}`} className="transition hover:text-soft">
                  {c.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h2 className="mb-4 text-base text-background">Informations</h2>
          <ul className="flex flex-col gap-2 text-sm text-background/70">
            <li><Link href="/infos/livraison" className="transition hover:text-soft">Informations de livraison</Link></li>
            <li><Link href="/infos/conditions" className="transition hover:text-soft">Conditions générales</Link></li>
            <li><Link href="/infos/confidentialite" className="transition hover:text-soft">Politique de confidentialité</Link></li>
            <li><Link href="/infos/retours" className="transition hover:text-soft">Politique de retour</Link></li>
            <li><Link href="/compte" className="transition hover:text-soft">Mon compte & suivi de commande</Link></li>
            <li><Link href="/admin" className="transition hover:text-soft">Espace administrateur</Link></li>
          </ul>
          <p className="mt-5 flex items-start gap-2 text-sm text-background/70">
            <Clock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            {settings.hours}
          </p>
        </div>

        <div>
          <h2 className="mb-4 text-base text-background">Contact — {settings.shopName} Boutique de mode</h2>
          <ul className="flex flex-col gap-2 text-sm text-background/80">
            <li className="flex items-center gap-2"><Phone className="size-4" aria-hidden="true" />Téléphone / WhatsApp : <a href={links.tel} aria-label={`Appeler la boutique au ${settings.phone}`} className="font-semibold hover:text-soft">{settings.phone}</a></li>
            <li className="flex items-center gap-2 break-all"><Mail className="size-4 shrink-0" aria-hidden="true" /><a href={links.mail} className="font-semibold hover:text-soft">{settings.email}</a></li>
            <li className="flex items-center gap-2"><MapPin className="size-4" aria-hidden="true" />{settings.address}</li>
          </ul>
          <div className="mt-5 flex flex-wrap gap-2">
            <a href={links.tel} className="inline-flex h-10 items-center gap-2 rounded-full bg-background px-4 text-sm font-semibold text-foreground transition hover:bg-soft">
              <Phone className="size-4" aria-hidden="true" />Appeler VESTA
            </a>
            <a href={links.wa} target="_blank" rel="noopener noreferrer" className="inline-flex h-10 items-center gap-2 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90">
              <MessageCircle className="size-4" aria-hidden="true" />WhatsApp
            </a>
            <a href={links.mail} className="inline-flex h-10 items-center gap-2 rounded-full border border-background/30 px-4 text-sm font-semibold text-background transition hover:border-soft hover:text-soft">
              <Mail className="size-4" aria-hidden="true" />Envoyer un e-mail
            </a>
          </div>
          <div className="mt-5 flex flex-wrap gap-2 text-xs font-semibold">
            {(
              [
                ['Facebook', settings.socials.facebook],
                ['Instagram', settings.socials.instagram],
                ['TikTok', settings.socials.tiktok],
              ] as const
            )
              .filter(([, url]) => url)
              .map(([name, url]) => (
                <a key={name} href={url} target="_blank" rel="noopener noreferrer" className="rounded-full bg-background/10 px-3 py-1.5 transition hover:bg-background/20">
                  {name}
                </a>
              ))}
          </div>
        </div>
      </div>
      <div className="border-t border-background/10">
        <p className="mx-auto max-w-7xl px-4 py-5 text-center text-xs text-background/60 md:px-6">
          © 2026 VESTA — Tous droits réservés.
          <Link href="/admin" className="ml-2 text-background/30 transition-colors hover:text-background/70" aria-label="Espace administrateur">
            Admin
          </Link>
        </p>
      </div>
    </footer>
  )
}
