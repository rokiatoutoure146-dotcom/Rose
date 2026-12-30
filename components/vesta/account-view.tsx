'use client'

import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { LogOut, ShoppingBag, User as UserIcon } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { formatDate, formatPrice } from '@/lib/catalog'
import { loginUser, logoutUser, registerUser, updateProfile, useHydrated, useVesta } from '@/lib/store'
import type { User } from '@/lib/types'
import { btn, card, field, label } from '@/lib/ui'
import { cn } from '@/lib/utils'
import { StatusBadge } from './order-detail'

export function AccountView() {
  const hydrated = useHydrated()
  if (!hydrated) return <div className="h-96 animate-pulse rounded-3xl bg-muted" />
  return <AccountContent />
}

function AccountContent() {
  const { users, session } = useVesta()
  const user = users.find((u) => u.id === session.userId)
  if (!user) return <AuthCard />
  return <AccountDashboard user={user} />
}

function AuthCard() {
  const router = useRouter()
  const params = useSearchParams()
  const redirectParam = params.get('redirect')
  const redirect = redirectParam?.startsWith('/') ? redirectParam : '/compte'
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [form, setForm] = useState({ fullName: '', email: '', phone: '', password: '', confirm: '' })
  const [busy, setBusy] = useState(false)

  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [key]: e.target.value })

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const email = form.email.trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return toast.error('Adresse e-mail invalide.')
    if (form.password.length < 8) return toast.error('Le mot de passe doit contenir au moins 8 caractères.')
    if (mode === 'register') {
      if (form.fullName.trim().length < 3) return toast.error('Indiquez votre nom et prénom.')
      if (form.phone.replace(/\D/g, '').length < 8) return toast.error('Numéro de téléphone invalide.')
      if (form.password !== form.confirm) return toast.error('Les deux mots de passe ne correspondent pas.')
    }

    setBusy(true)
    const res =
      mode === 'login'
        ? await loginUser(email, form.password)
        : await registerUser({
            fullName: form.fullName.trim(),
            email,
            phone: form.phone.trim(),
            city: '',
            quarter: '',
            address: '',
            password: form.password,
          })
    setBusy(false)

    if (!res.ok) return toast.error(res.message)
    toast.success(mode === 'login' ? 'Connexion réussie.' : 'Compte créé avec succès.')
    router.push(redirect)
  }

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-5">
      <div className="flex flex-col gap-1 text-center">
        <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-vesta-gradient text-primary-foreground">
          <UserIcon className="size-6" aria-hidden="true" />
        </span>
        <h1 className="text-3xl">Mon compte</h1>
        <p className="text-sm text-muted-foreground">Connectez-vous pour suivre vos commandes et retrouver vos informations.</p>
      </div>

      <div className="grid grid-cols-2 rounded-full bg-muted p-1" role="tablist" aria-label="Compte client">
        {(['login', 'register'] as const).map((value) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={mode === value}
            onClick={() => setMode(value)}
            className={cn('h-10 rounded-full text-sm font-bold transition', mode === value ? 'bg-background text-primary shadow-sm' : 'text-muted-foreground hover:text-foreground')}
          >
            {value === 'login' ? 'Connexion' : 'Créer un compte'}
          </button>
        ))}
      </div>

      <form onSubmit={submit} className={cn(card, 'flex flex-col gap-4 p-5')}>
        {mode === 'register' && (
          <>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="account-name" className={label}>Nom et prénom</label>
              <input id="account-name" value={form.fullName} onChange={set('fullName')} autoComplete="name" className={field} />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="account-phone" className={label}>Téléphone</label>
              <input id="account-phone" value={form.phone} onChange={set('phone')} type="tel" inputMode="tel" autoComplete="tel" placeholder="+223 ..." className={field} />
            </div>
          </>
        )}
        <div className="flex flex-col gap-1.5">
          <label htmlFor="account-email" className={label}>Adresse e-mail</label>
          <input id="account-email" value={form.email} onChange={set('email')} type="email" autoComplete="email" className={field} />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="account-password" className={label}>Mot de passe</label>
          <input id="account-password" value={form.password} onChange={set('password')} type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} className={field} />
        </div>
        {mode === 'register' && (
          <div className="flex flex-col gap-1.5">
            <label htmlFor="account-confirm" className={label}>Confirmer le mot de passe</label>
            <input id="account-confirm" value={form.confirm} onChange={set('confirm')} type="password" autoComplete="new-password" className={field} />
          </div>
        )}
        <button type="submit" disabled={busy} className={cn(btn.gradient, 'h-12 w-full')}>
          {busy ? 'Veuillez patienter…' : mode === 'login' ? 'Se connecter' : 'Créer mon compte'}
        </button>
      </form>
      <p className="text-center text-xs leading-relaxed text-muted-foreground">
        Vos informations sont enregistrées localement sur cet appareil dans cette version de VESTA.
      </p>
    </div>
  )
}

function AccountDashboard({ user }: { user: User }) {
  const router = useRouter()
  const { orders, session } = useVesta()
  const myOrders = orders
    .filter((o) => o.userId === user.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl md:text-4xl">Bonjour {user.fullName.split(' ')[0]}</h1>
          <p className="text-sm text-muted-foreground">{user.email} · {user.phone || 'Téléphone non renseigné'}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {session.admin && (
            <Link href="/admin" className={cn(btn.outline, 'h-10 px-4 text-sm')}>
              Espace admin
            </Link>
          )}
          <button
            type="button"
            onClick={() => {
              logoutUser()
              toast.success('Vous êtes déconnecté.e')
              router.push('/')
            }}
            className={cn(btn.outline, 'h-10 px-4 text-sm')}
          >
            <LogOut aria-hidden="true" />
            Se déconnecter
          </button>
        </div>
      </div>

      <ProfileForm key={user.id} user={user} />

      <section className={cn(card, 'flex flex-col gap-4 p-5')} aria-labelledby="orders-title">
        <div className="flex items-center justify-between gap-3">
          <h2 id="orders-title" className="text-xl">Mes commandes</h2>
          <span className="rounded-full bg-muted px-3 py-1 text-xs font-bold">{myOrders.length}</span>
        </div>
        {myOrders.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-soft bg-muted/50 px-4 py-8 text-center">
            <ShoppingBag className="size-8 text-primary" aria-hidden="true" />
            <p className="text-sm text-muted-foreground">Vous n'avez pas encore passé de commande avec ce compte.</p>
            <Link href="/boutique" className={btn.primary}>Découvrir la boutique</Link>
          </div>
        ) : (
          <ul className="flex flex-col divide-y divide-border">
            {myOrders.map((order) => (
              <li key={order.id}>
                <Link href={`/confirmation/${order.id}`} className="flex flex-wrap items-center justify-between gap-3 py-4 transition hover:text-primary">
                  <div>
                    <p className="font-heading font-extrabold">{order.id}</p>
                    <p className="text-xs text-muted-foreground">{formatDate(order.createdAt, true)} · {order.items.reduce((s, i) => s + i.qty, 0)} article(s)</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <StatusBadge status={order.status} />
                    <span className="font-heading font-extrabold">{formatPrice(order.total)}</span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

function ProfileForm({ user }: { user: User }) {
  const [form, setForm] = useState({
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    city: user.city,
    quarter: user.quarter,
    address: user.address,
  })
  const [busy, setBusy] = useState(false)

  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [key]: e.target.value })
  const input = (key: keyof typeof form, text: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={`profile-${key}`} className={label}>{text}</label>
      <input id={`profile-${key}`} value={form[key]} onChange={set(key)} className={field} {...props} />
    </div>
  )

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    if (form.fullName.trim().length < 3) return toast.error('Indiquez votre nom et prénom.')
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) return toast.error('Adresse e-mail invalide.')
    if (form.phone.replace(/\D/g, '').length < 8) return toast.error('Numéro de téléphone invalide.')
    setBusy(true)
    const res = updateProfile(user.id, {
      fullName: form.fullName.trim(),
      email: form.email.trim().toLowerCase(),
      phone: form.phone.trim(),
      city: form.city.trim(),
      quarter: form.quarter.trim(),
      address: form.address.trim(),
    })
    setBusy(false)
    if (!res.ok) return toast.error(res.message)
    toast.success('Profil mis à jour.')
  }

  return (
    <form onSubmit={save} className={cn(card, 'flex flex-col gap-4 p-5')}>
      <h2 className="text-xl">Mes informations</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        {input('fullName', 'Nom et prénom', { autoComplete: 'name' })}
        {input('phone', 'Téléphone', { type: 'tel', inputMode: 'tel', autoComplete: 'tel' })}
        <div className="sm:col-span-2">{input('email', 'Adresse e-mail', { type: 'email', autoComplete: 'email' })}</div>
        {input('city', 'Ville', { autoComplete: 'address-level2' })}
        {input('quarter', 'Quartier', { placeholder: 'ex. ACI 2000' })}
        <div className="sm:col-span-2">{input('address', 'Adresse', { autoComplete: 'street-address' })}</div>
      </div>
      <button type="submit" disabled={busy} className={cn(btn.primary, 'w-fit px-6')}>{busy ? 'Enregistrement…' : 'Enregistrer mes informations'}</button>
    </form>
  )
}
