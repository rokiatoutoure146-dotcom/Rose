'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Heart, House, ShoppingBag, Store } from 'lucide-react'
import { cartCount, useHydrated, useVesta } from '@/lib/store'
import { cn } from '@/lib/utils'

export function BottomNav() {
  const pathname = usePathname()
  const state = useVesta()
  const hydrated = useHydrated()
  const count = hydrated ? cartCount(state) : 0
  const favs = hydrated ? state.favorites.length : 0

  const items = [
    { href: '/', label: 'Accueil', icon: House, badge: 0 },
    { href: '/boutique', label: 'Boutique', icon: Store, badge: 0 },
    { href: '/favoris', label: 'Favoris', icon: Heart, badge: favs },
    { href: '/panier', label: 'Panier', icon: ShoppingBag, badge: count },
  ]

  return (
    <nav
      aria-label="Navigation mobile"
      className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 backdrop-blur-lg lg:hidden"
    >
      <ul className="mx-auto grid max-w-lg grid-cols-4">
        {items.map(({ href, label, icon: Icon, badge }) => {
          const active = href === '/' ? pathname === '/' : pathname.startsWith(href)
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex flex-col items-center gap-1 py-2.5 text-[11px] font-bold uppercase tracking-wide transition',
                  active ? 'text-primary' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                <span
                  className={cn(
                    'relative flex h-8 w-14 items-center justify-center rounded-full transition',
                    active && 'bg-muted',
                  )}
                >
                  <Icon className="size-5" aria-hidden="true" fill={active && href === '/favoris' ? 'currentColor' : 'none'} />
                  {badge > 0 && (
                    <span className="absolute -top-1 right-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground ring-2 ring-background">
                      {badge}
                    </span>
                  )}
                </span>
                {label}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
