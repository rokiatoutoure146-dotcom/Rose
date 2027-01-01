'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Banknote, CheckCircle2, MessageCircle, ShoppingBag, Smartphone, Store, Truck, Zap } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { DELIVERY_LABELS, PAYMENT_LABELS, UNIQUE_SIZE, enabledPaymentMethods, evaluatePromo, formatPrice, paymentNumbers, sizeLabel } from '@/lib/catalog'
import { cartLines, placeOrder, useHydrated, useVesta } from '@/lib/store'
import type { CustomerInfo, DeliveryMethod, PaymentMethod } from '@/lib/types'
import { buildOrderMessage, whatsappLink } from '@/lib/whatsapp'
import { btn, card, field, label, textarea } from '@/lib/ui'
import { cn } from '@/lib/utils'
import { EmptyState } from './empty-state'
import { OrderTotals } from './order-totals'

const ICONS = { standard: Truck, express: Zap, retrait: Store }
const PAYMENT_ICONS: Record<PaymentMethod, typeof Banknote> = { especes: Banknote, wave: Smartphone, orange: Smartphone, moov: Smartphone }
type Errors = Partial<Record<keyof CustomerInfo, string>>

export function CheckoutView() {
  const hydrated = useHydrated()
  if (!hydrated) return <div className="h-96 animate-pulse rounded-3xl bg-muted" />
  return <CheckoutForm />
}

function validate(c: CustomerInfo, method: DeliveryMethod): Errors {
  const e: Errors = {}
  if (c.fullName.trim().length < 3) e.fullName = 'Indiquez votre nom et prénom.'
  if (c.phone.replace(/\D/g, '').length < 8) e.phone = 'Numéro de téléphone invalide (8 chiffres minimum).'
  if (c.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email)) e.email = 'Adresse e-mail invalide.'
  if (method !== 'retrait') {
    if (!c.city.trim()) e.city = 'Indiquez votre ville.'
    if (!c.quarter.trim()) e.quarter = 'Indiquez votre quartier.'
    if (c.address.trim().length < 4) e.address = 'Indiquez une adresse ou un point de repère.'
  }
  return e
}

function CheckoutForm() {
  const router = useRouter()
  const state = useVesta()
  const user = state.users.find((u) => u.id === state.session.userId)
  const { delivery, zones } = state.settings
  const methods = (Object.keys(delivery) as DeliveryMethod[]).filter((m) => delivery[m].enabled)
  const payMethods = enabledPaymentMethods(state.settings)
  const [method, setMethod] = useState<DeliveryMethod>(methods[0] ?? 'standard')
  const [payment, setPayment] = useState<PaymentMethod>('especes')
  const pay = payMethods.includes(payment) ? payment : (payMethods[0] ?? 'especes')
  const [customer, setCustomer] = useState<CustomerInfo>({
    fullName: user?.fullName ?? '',
    phone: user?.phone ?? '',
    email: user?.email ?? '',
    city: user?.city || 'Bamako',
    quarter: user?.quarter ?? '',
    address: user?.address ?? '',
    notes: '',
  })
  const [errors, setErrors] = useState<Errors>({})
  const [step, setStep] = useState<'form' | 'review'>('form')
  const [submitting, setSubmitting] = useState(false)

  const lines = cartLines(state)
  if (lines.length === 0) {
    return <EmptyState icon={ShoppingBag} title="Aucun article à commander" text="Votre panier est vide. Ajoutez des articles avant de passer commande." />
  }

  const subtotal = lines.reduce((s, l) => s + l.lineTotal, 0)
  const promo = evaluatePromo(state.cartPromo, subtotal, state.promos)
  const discount = promo.valid ? promo.discount : 0
  const fee = method === 'retrait' ? 0 : delivery[method].price
  const total = Math.max(0, subtotal + fee - discount)

  const set = (key: keyof CustomerInfo) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setCustomer({ ...customer, [key]: e.target.value })
    if (errors[key]) setErrors({ ...errors, [key]: undefined })
  }

  const input = (key: keyof CustomerInfo, text: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={`c-${key}`} className={label}>{text}</label>
      <input id={`c-${key}`} value={customer[key]} onChange={set(key)} aria-invalid={!!errors[key]} aria-describedby={errors[key] ? `e-${key}` : undefined} className={field} {...props} />
      {errors[key] && <p id={`e-${key}`} className="text-xs font-medium text-destructive">{errors[key]}</p>}
    </div>
  )

  const confirm = async () => {
    setSubmitting(true)
    const clean = Object.fromEntries(Object.entries(customer).map(([k, v]) => [k, v.trim().slice(0, 300)])) as CustomerInfo
    const res = await placeOrder(clean, method, payMethods.length ? pay : undefined)
    if (!res.ok || !res.orderId) {
      setSubmitting(false)
      toast.error(res.message ?? 'Impossible de valider la commande.')
      return
    }
    const message = buildOrderMessage({
      orderId: res.orderId,
      customer: clean,
      lines,
      subtotal,
      deliveryFee: fee,
      discount,
      promoCode: promo.valid ? state.cartPromo : null,
      total,
      method,
      payment: payMethods.length ? pay : undefined,
    })
    window.open(whatsappLink(message), '_blank', 'noopener')
    toast.success('Commande enregistrée ! Finalisez-la sur WhatsApp.')
    router.push(`/confirmation/${res.orderId}`)
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-3xl md:text-4xl">Finaliser ma commande</h1>
        <ol className="mt-3 flex items-center gap-2 text-sm" aria-label="Étapes">
          <li className={cn('font-bold', step === 'form' ? 'text-primary' : 'text-muted-foreground')}>1. Informations</li>
          <li aria-hidden="true" className="h-px w-8 bg-border" />
          <li className={cn('font-bold', step === 'review' ? 'text-primary' : 'text-muted-foreground')}>{payMethods.length ? '2. Paiement' : '2. Récapitulatif'}</li>
        </ol>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        {step === 'form' ? (
          <form
            noValidate
            className="flex flex-col gap-6"
            onSubmit={(e) => {
              e.preventDefault()
              const errs = validate(customer, method)
              setErrors(errs)
              if (Object.keys(errs).length) {
                toast.error('Merci de compléter les champs indiqués.')
                document.getElementById(`c-${Object.keys(errs)[0]}`)?.focus()
                return
              }
              setStep('review')
              window.scrollTo({ top: 0, behavior: 'smooth' })
            }}
          >
            <section className={cn(card, 'flex flex-col gap-4 p-5')}>
              <h2 className="text-xl">Vos coordonnées</h2>
              {!user && (
                <p className="text-sm text-muted-foreground">
                  Déjà cliente ? <Link href="/compte?redirect=/commande" className="font-semibold text-primary hover:underline">Connectez-vous</Link> pour préremplir le formulaire.
                </p>
              )}
              <div className="grid gap-4 sm:grid-cols-2">
                {input('fullName', 'Nom et prénom *', { autoComplete: 'name' })}
                {input('phone', 'Numéro de téléphone *', { type: 'tel', autoComplete: 'tel', inputMode: 'tel', placeholder: '+223 ...' })}
                <div className="sm:col-span-2">{input('email', 'Adresse e-mail', { type: 'email', autoComplete: 'email' })}</div>
              </div>
            </section>

            <section className={cn(card, 'flex flex-col gap-4 p-5')}>
              <h2 className="text-xl">Mode de livraison</h2>
              <div role="radiogroup" aria-label="Mode de livraison" className="grid gap-3">
                {methods.map((m) => {
                  const Icon = ICONS[m]
                  const opt = delivery[m]
                  return (
                    <button
                      key={m}
                      type="button"
                      role="radio"
                      aria-checked={method === m}
                      onClick={() => setMethod(m)}
                      className={cn('flex items-center gap-4 rounded-2xl border-2 p-4 text-left transition', method === m ? 'border-primary bg-primary/5' : 'border-border hover:border-soft')}
                    >
                      <span className={cn('flex size-11 shrink-0 items-center justify-center rounded-full', method === m ? 'bg-primary text-primary-foreground' : 'bg-muted')}>
                        <Icon className="size-5" aria-hidden="true" />
                      </span>
                      <span className="flex-1">
                        <span className="block text-sm font-bold">{DELIVERY_LABELS[m]}</span>
                        <span className="block text-xs text-muted-foreground">{opt.delay}</span>
                      </span>
                      <span className="font-heading font-extrabold">{m === 'retrait' || opt.price === 0 ? 'Gratuit' : formatPrice(opt.price)}</span>
                    </button>
                  )
                })}
              </div>
              {method === 'retrait' && <p className="rounded-xl bg-muted px-4 py-3 text-sm">Retrait à la boutique : <strong>{state.settings.address}</strong> — {state.settings.hours}</p>}
            </section>

            <section className={cn(card, 'flex flex-col gap-4 p-5')}>
              <h2 className="text-xl">{method === 'retrait' ? 'Informations complémentaires' : 'Adresse de livraison'}</h2>
              {method !== 'retrait' && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="c-city" className={label}>Ville *</label>
                    <input id="c-city" list="zones" value={customer.city} onChange={set('city')} aria-invalid={!!errors.city} className={field} autoComplete="address-level2" />
                    <datalist id="zones">{zones.map((z) => <option key={z} value={z} />)}</datalist>
                    {errors.city && <p className="text-xs font-medium text-destructive">{errors.city}</p>}
                  </div>
                  {input('quarter', 'Quartier *', { placeholder: 'ex. ACI 2000' })}
                  <div className="sm:col-span-2">{input('address', 'Adresse de livraison *', { autoComplete: 'street-address', placeholder: 'Rue, porte, point de repère' })}</div>
                </div>
              )}
              <div className="flex flex-col gap-1.5">
                <label htmlFor="c-notes" className={label}>Instructions complémentaires</label>
                <textarea id="c-notes" value={customer.notes} onChange={set('notes')} maxLength={300} placeholder="Horaires de disponibilité, précisions pour le livreur…" className={textarea} />
              </div>
            </section>

            <button type="submit" className={cn(btn.gradient, 'h-12 uppercase tracking-wider lg:hidden')}>Continuer vers le paiement</button>
          </form>
        ) : (
          <div className="flex flex-col gap-4">
            <section className={cn(card, 'p-5')}>
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-xl">Articles ({lines.length})</h2>
                <Link href="/panier" className="text-sm font-semibold text-primary hover:underline">Modifier</Link>
              </div>
              <ul className="flex flex-col divide-y divide-border">
                {lines.map(({ item, product, unitPrice, lineTotal }) => (
                  <li key={item.key} className="flex items-center gap-3 py-3">
                    <span className="relative aspect-[4/5] w-14 shrink-0 overflow-hidden rounded-lg bg-muted">
                      <Image src={product.images[0] || '/images/vesta-logo-sm.jpg'} alt="" fill sizes="56px" className="object-cover" unoptimized={product.images[0]?.startsWith('data:')} />
                    </span>
                    <div className="min-w-0 flex-1 text-sm">
                      <p className="truncate font-semibold">{product.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {item.color}{item.size !== UNIQUE_SIZE && ` · ${sizeLabel(product.sizeType)} ${item.size}`} · {item.qty} × {formatPrice(unitPrice)}
                      </p>
                    </div>
                    <span className="text-sm font-bold">{formatPrice(lineTotal)}</span>
                  </li>
                ))}
              </ul>
            </section>
            <section className={cn(card, 'grid gap-5 p-5 sm:grid-cols-2')}>
              <div>
                <h2 className="mb-2 text-base">Client</h2>
                <p className="text-sm leading-relaxed">{customer.fullName}<br />{customer.phone}{customer.email && <><br />{customer.email}</>}</p>
              </div>
              <div>
                <h2 className="mb-2 text-base">{DELIVERY_LABELS[method]}</h2>
                <p className="text-sm leading-relaxed">
                  {method === 'retrait' ? state.settings.address : <>{customer.address}<br />{customer.quarter}, {customer.city}</>}
                  {customer.notes && <><br /><span className="text-muted-foreground">« {customer.notes} »</span></>}
                </p>
              </div>
              <button type="button" onClick={() => setStep('form')} className={cn(btn.sm, 'w-fit')}>Modifier mes informations</button>
            </section>
            {payMethods.length > 0 && (
            <section className={cn(card, 'flex flex-col gap-4 p-5')}>
              <div>
                <h2 className="text-xl">Moyen de paiement</h2>
                <p className="mt-1 text-sm text-muted-foreground">Montant à régler : {formatPrice(total)}. Après paiement, envoyez la capture sur WhatsApp.</p>
              </div>
              <div role="radiogroup" aria-label="Moyen de paiement" className="grid gap-3 sm:grid-cols-2">
                {payMethods.length === 0 && <p className="rounded-xl bg-muted px-4 py-3 text-sm text-muted-foreground sm:col-span-2">Aucun moyen de paiement n'est activé pour le moment.</p>}
                {payMethods.map((p) => {
                  const Icon = PAYMENT_ICONS[p]
                  const selected = pay === p
                  const numbers = p === 'especes' ? [] : paymentNumbers(state.settings, p)
                  return (
                    <button
                      key={p}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setPayment(p)}
                      className={cn('flex flex-col gap-1 rounded-2xl border-2 p-4 text-left transition', selected ? 'border-primary bg-primary/5' : 'border-border hover:border-soft')}
                    >
                      <span className="flex items-center gap-3">
                        <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-full', selected ? 'bg-primary text-primary-foreground' : 'bg-muted')}>
                          <Icon className="size-5" aria-hidden="true" />
                        </span>
                        <span className="text-sm font-bold">{PAYMENT_LABELS[p]}</span>
                        {selected && <CheckCircle2 className="ml-auto size-4 shrink-0 text-primary" aria-hidden="true" />}
                      </span>
                      {numbers.length > 0 && <span className="pl-13 text-xs text-muted-foreground">Envoyez au {numbers.join(' ou ')}</span>}
                      {p === 'especes' && <span className="pl-13 text-xs text-muted-foreground">{method === 'retrait' ? 'Au retrait en boutique' : 'À la livraison'}</span>}
                    </button>
                  )
                })}
              </div>
            </section>
            )}
          </div>
        )}

        <aside className={cn(card, 'flex h-fit flex-col gap-5 p-5 lg:sticky lg:top-24')} aria-labelledby="co-summary">
          <h2 id="co-summary" className="text-xl">Récapitulatif</h2>
          <OrderTotals subtotal={subtotal} delivery={fee} discount={discount} total={total} promoCode={promo.valid ? state.cartPromo : null} deliveryLabel={DELIVERY_LABELS[method]} />
          {step === 'form' ? (
            <button
              type="button"
              onClick={() => (document.querySelector('form[novalidate]') as HTMLFormElement | null)?.requestSubmit()}
              className={cn(btn.gradient, 'hidden h-12 uppercase tracking-wider lg:inline-flex')}
            >
              Continuer vers le paiement
            </button>
          ) : (
            <button type="button" onClick={confirm} disabled={submitting} className={cn(btn.gradient, 'h-12 uppercase tracking-wider')}>
              <CheckCircle2 aria-hidden="true" />
              {submitting ? 'Validation…' : 'Confirmer ma commande'}
            </button>
          )}
          <p className="flex items-center gap-2 text-center text-xs leading-relaxed text-muted-foreground">
            <MessageCircle className="size-4 shrink-0 text-secondary" aria-hidden="true" />
            Votre commande est enregistrée puis envoyée sur WhatsApp pour confirmation.{payMethods.length ? ` Paiement : ${PAYMENT_LABELS[pay]}.` : ''}
          </p>
        </aside>
      </div>
    </div>
  )
}
