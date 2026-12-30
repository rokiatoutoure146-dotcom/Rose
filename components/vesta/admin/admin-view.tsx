'use client'

import Link from 'next/link'
import { ArrowLeft, Image as ImageIcon, LayoutDashboard, LogOut, Package, Settings, ShoppingBag, Star, Tags, TicketPercent, Users } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { loginAdmin, logoutAdmin, useHydrated, useVesta } from '@/lib/store'
import { btn, label } from '@/lib/ui'
import { cn } from '@/lib/utils'
import { Logo } from '../logo'
import { AdminBanners } from './admin-banners'
import { AdminCategories } from './admin-categories'
import { AdminCustomers } from './admin-customers'
import { AdminDashboard } from './admin-dashboard'
import { AdminOrders } from './admin-orders'
import { AdminProducts } from './admin-products'
import { AdminPromos } from './admin-promos'
import { AdminReviews } from './admin-reviews'
import { AdminSettings } from './admin-settings'
import { TextInput } from './shared'

const TABS = [
  { id: 'tableau-de-bord', label: 'Tableau de bord', icon: LayoutDashboard },
  { id: 'produits', label: 'Produits', icon: Package },
  { id: 'categories', label: 'Catégories', icon: Tags },
  { id: 'commandes', label: 'Commandes', icon: ShoppingBag },
  { id: 'clients', label: 'Clients', icon: Users },
  { id: 'promotions', label: 'Promotions', icon: TicketPercent },
  { id: 'bannieres', label: 'Bannières', icon: ImageIcon },
  { id: 'avis', label: 'Avis', icon: Star },
  { id: 'parametres', label: 'Paramètres', icon: Settings },
] as const

type TabId = (typeof TABS)[number]['id']

function AdminLogin() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)

  return (
    <div className="flex min-h-dvh items-center justify-center px-4 py-10">
      <form
        className="w-full max-w-md rounded-3xl border border-border bg-card p-6 shadow-xl md:p-8"
        onSubmit={async (e) => {
          e.preventDefault()
          setBusy(true)
          const res = await loginAdmin(email, password)
          setBusy(false)
          if (!res.ok) toast.error(res.message)
        }}
      >
        <div className="mb-6 flex flex-col items-center gap-3 text-center">
          <Logo size={48} />
          <div>
            <h1 className="text-2xl font-extrabold">Espace administrateur</h1>
            <p className="mt-1 text-sm text-muted-foreground">Connectez-vous pour gérer la boutique VESTA.</p>
          </div>
        </div>
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="admin-email" className={label}>E-mail administrateur</label>
            <TextInput id="admin-email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="admin-password" className={label}>Mot de passe</label>
            <TextInput id="admin-password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </div>
          <button type="submit" disabled={busy} className={cn(btn.gradient, 'h-12 w-full')}>
            {busy ? 'Connexion…' : 'Se connecter'}
          </button>
          <Link href="/" className={cn(btn.ghost, 'w-full')}>
            <ArrowLeft aria-hidden="true" /> Retour à la boutique
          </Link>
        </div>
      </form>
    </div>
  )
}

export function AdminView() {
  const { session } = useVesta()
  const hydrated = useHydrated()
  const [tab, setTab] = useState<TabId>('tableau-de-bord')

  if (!hydrated) {
    return <div className="mx-auto max-w-7xl px-4 py-10 md:px-6"><div className="h-96 animate-pulse rounded-3xl bg-card" /></div>
  }
  if (!session.admin) return <AdminLogin />

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-7xl flex-col px-4 py-5 md:px-6 md:py-8">
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-border bg-card px-4 py-3 shadow-sm md:px-5">
        <div className="flex items-center gap-3">
          <Logo size={36} />
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">Administration</p>
            <h1 className="text-lg font-extrabold leading-tight">Boutique VESTA</h1>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/" className={cn(btn.sm, 'hidden sm:inline-flex')}>
            <ArrowLeft aria-hidden="true" /> Voir le site
          </Link>
          <button
            type="button"
            onClick={() => {
              logoutAdmin()
              toast.success('Vous avez quitté l’espace administrateur.')
            }}
            className={btn.danger}
          >
            <LogOut aria-hidden="true" /> Déconnexion
          </button>
        </div>
      </header>

      <nav aria-label="Sections administrateur" className="scrollbar-none -mx-4 mt-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0">
        {TABS.map(({ id, label: tabLabel, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            aria-current={tab === id ? 'page' : undefined}
            className={cn(
              'inline-flex h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition',
              tab === id ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card text-foreground hover:border-primary hover:text-primary',
            )}
          >
            <Icon className="size-4" aria-hidden="true" />
            {tabLabel}
          </button>
        ))}
      </nav>

      <main className="mt-5 flex-1">
        {tab === 'tableau-de-bord' && <AdminDashboard />}
        {tab === 'produits' && <AdminProducts />}
        {tab === 'categories' && <AdminCategories />}
        {tab === 'commandes' && <AdminOrders />}
        {tab === 'clients' && <AdminCustomers />}
        {tab === 'promotions' && <AdminPromos />}
        {tab === 'bannieres' && <AdminBanners />}
        {tab === 'avis' && <AdminReviews />}
        {tab === 'parametres' && <AdminSettings />}
      </main>

      <footer className="mt-8 flex items-center gap-2 text-xs text-muted-foreground">
        <LayoutDashboard className="size-4" aria-hidden="true" />
        Les modifications sont enregistrées dans ce navigateur. Pour une boutique en ligne partagée, il faudra brancher une base de données et un hébergement.
      </footer>
    </div>
  )
}
