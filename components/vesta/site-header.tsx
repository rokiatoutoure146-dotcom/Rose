'use client'

import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { Heart, Search, ShoppingBag, User } from 'lucide-react'
import { Suspense, useState } from 'react'
import { cartCount, useHydrated, useVesta } from '@/lib/store'
import { cn } from '@/lib/utils'
import { Logo } from './logo'

const NAV = [
  { href: '/', label: 'Accueil' },
  { href: '/boutique', label: 'Boutique' },
  { href: '/favoris', label: 'Favoris' },
  { href: '/panier', label: 'Panier' },
]

function SearchForm({ className }: { className?: string }) {
  const router = useRouter()
  const params = useSearchParams()
  const pathname = usePathname()
  const [q, setQ] = useState(pathname === '/boutique' ? (params.get('q') ?? '') : '')

  return (
    <form
      role="search"
      className={cn('relative', className)}
      onSubmit={(e) => {
        e.preventDefault()
        const query = q.trim()
        router.push(query ? `/boutique?q=${encodeURIComponent(query)}` : '/boutique')
      }}
    >
      <label htmlFor="site-search" className="sr-only">
        Rechercher un produit
      </label>
      <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
      <input
        id="site-search"
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Rechercher une robe, un sac, une référence…"
        className="h-11 w-full rounded-full border border-input bg-muted/60 pl-11 pr-24 text-sm outline-none transition focus:border-primary focus:bg-background focus:ring-3 focus:ring-ring/20"
      />
      <button
        type="submit"
        className="absolute right-1.5 top-1/2 h-8 -translate-y-1/2 rounded-full bg-primary px-4 text-xs font-semibold text-primary-foreground transition hover:bg-primary/90"
      >
        Rechercher
      </button>
    </form>
  )
}

export function SiteHeader() {
  const state = useVesta()
  const hydrated = useHydrated()
  const pathname = usePathname()
  const count = hydrated ? cartCount(state) : 0
  const favCount = hydrated ? state.favorites.length : 0
  const loggedIn = hydrated && !!state.session.userId

  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-background/90 backdrop-blur-lg">
      <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-3 md:gap-8 md:px-6">
        <Logo size={40} />
        <Suspense fallback={<div className="hidden h-11 flex-1 md:block" />}>
          <SearchForm className="hidden max-w-xl flex-1 md:block" />
        </Suspense>
        <nav aria-label="Navigation principale" className="ml-auto hidden items-center gap-1 lg:flex">
          {NAV.map((item) => {
            const active = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href)
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'rounded-full px-4 py-2 text-sm font-semibold transition',
                  active ? 'bg-muted text-primary' : 'text-foreground hover:text-primary',
                )}
              >
                {item.label}
              </Link>
            )
          })}
        </nav>
        <div className="ml-auto flex items-center gap-1 lg:ml-0">
          <Link
            href="/favoris"
            className="relative hidden size-10 items-center justify-center rounded-full transition hover:bg-muted md:flex"
            aria-label={`Favoris (${favCount})`}
          >
            <Heart className="size-5" aria-hidden="true" />
            {favCount > 0 && <Badge>{favCount}</Badge>}
          </Link>
          <Link
            href="/compte"
            className="relative flex size-10 items-center justify-center rounded-full transition hover:bg-muted"
            aria-label={loggedIn ? 'Mon compte' : 'Se connecter'}
          >
            <User className="size-5" aria-hidden="true" />
            {loggedIn && <span className="absolute right-2 top-2 size-2 rounded-full bg-accent ring-2 ring-background" />}
          </Link>
          <Link
            href="/panier"
            className="relative flex size-10 items-center justify-center rounded-full bg-primary text-primary-foreground transition hover:bg-primary/90"
            aria-label={`Panier (${count} article${count > 1 ? 's' : ''})`}
          >
            <ShoppingBag className="size-5" aria-hidden="true" />
            {count > 0 && <Badge inverted>{count}</Badge>}
          </Link>
        </div>
      </div>
      <div className="px-4 pb-3 md:hidden">
        <Suspense fallback={<div className="h-11" />}>
          <SearchForm />
        </Suspense>
      </div>
    </header>
  )
}

function Badge({ children, inverted }: { children: React.ReactNode; inverted?: boolean }) {
  return (
    <span
      className={cn(
        'absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] font-bold ring-2 ring-background',
        inverted ? 'bg-secondary text-secondary-foreground' : 'bg-primary text-primary-foreground',
      )}
    >
      {children}
    </span>
  )
}
