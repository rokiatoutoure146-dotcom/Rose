'use client'

import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { Banknote, CheckCircle2, ChevronLeft, ChevronRight, MessageCircle, Smartphone, Store, Truck, X } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { PAYMENT_LABELS, UNIQUE_SIZE, enabledPaymentMethods, formatPrice, paymentNumbers, sizeLabel } from '@/lib/catalog'
import { cartLines, placeOrder, useVesta } from '@/lib/store'
import type { CustomerInfo, DeliveryMethod, PaymentMethod } from '@/lib/types'
import { btn, field, label } from '@/lib/ui'
import { cn } from '@/lib/utils'
import { buildOrderMessage, whatsappLink } from '@/lib/whatsapp'

const PAYMENT_ICONS: Record<PaymentMethod, typeof Banknote> = { especes: Banknote, wave: Smartphone, orange: Smartphone, moov: Smartphone }

type Step = 'livraison' | 'coordonnees' | 'paiement'
const STEPS: { id: Step; title: string }[] = [
  { id: 'livraison', title: 'Mode de réception' },
  { id: 'coordonnees', title: 'Vos coordonnées' },
  { id: 'paiement', title: 'Paiement' },
]

export function QuickOrderModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter()
  const state = useVesta()
  const [step, setStep] = useState<Step>('livraison')
  const [method, setMethod] = useState<DeliveryMethod>('standard')
  const [payment, setPayment] = useState<PaymentMethod>('wave')
  const [customer, setCustomer] = useState({ fullName: '', phone: '', quarter: '', address: '', notes: '' })
  const [errors, setErrors] = useState<Partial<Record<keyof typeof customer, string>>>({})
  const [submitting, setSubmitting] = useState(false)

  if (!open) return null

  const lines = cartLines(state)
  const { delivery } = state.settings
  const deliveryOption = delivery.standard
  const payMethods = enabledPaymentMethods(state.settings)
  const hasPayments = payMethods.length > 0
  const pay = payMethods.includes(payment) ? payment : (payMethods[0] ?? 'especes')
  const effectiveSteps = hasPayments ? STEPS : STEPS.filter((s) => s.id !== 'paiement')
  const fee = method === 'retrait' ? 0 : deliveryOption.price
  const subtotal = lines.reduce((s, l) => s + l.lineTotal, 0)
  const total = Math.max(0, subtotal + fee)
  const stepIndex = effectiveSteps.findIndex((s) => s.id === step)

  const set = (key: keyof typeof customer) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setCustomer({ ...customer, [key]: e.target.value })
    if (errors[key]) setErrors({ ...errors, [key]: undefined })
  }

  const validate = () => {
    const e: typeof errors = {}
    if (customer.fullName.trim().length < 3) e.fullName = 'Indiquez votre nom et prénom.'
    if (customer.phone.replace(/\D/g, '').length < 8) e.phone = 'Numéro de téléphone invalide.'
    if (method !== 'retrait') {
      if (!customer.quarter.trim()) e.quarter = 'Indiquez votre quartier.'
      if (customer.address.trim().length < 4) e.address = 'Indiquez une adresse ou un point de repère.'
    }
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const confirm = async () => {
    if (!validate()) {
      toast.error('Merci de compléter les champs indiqués.')
      setStep('coordonnees')
      return
    }
    setSubmitting(true)
    const clean: CustomerInfo = {
      fullName: customer.fullName.trim().slice(0, 300),
      phone: customer.phone.trim().slice(0, 300),
      email: '',
      city: 'Bamako',
      quarter: method === 'retrait' ? '' : customer.quarter.trim().slice(0, 300),
      address: method === 'retrait' ? '' : customer.address.trim().slice(0, 300),
      notes: customer.notes.trim().slice(0, 300),
    }
    const res = await placeOrder(clean, method, hasPayments ? pay : undefined)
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
      discount: 0,
      promoCode: null,
      total,
      method,
      payment: hasPayments ? pay : undefined,
    })
    window.open(whatsappLink(message), '_blank', 'noopener')
    onClose()
    toast.success('Commande envoyée sur WhatsApp !')
    router.push(`/confirmation/${res.orderId}`)
  }

  const input = (key: keyof typeof customer, text: string, props: React.InputHTMLAttributes<HTMLInputElement | HTMLTextAreaElement> = {}) => (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={`qo-${key}`} className={label}>{text}</label>
      <input id={`qo-${key}`} value={customer[key]} onChange={set(key)} aria-invalid={!!errors[key]} className={field} {...props} />
      {errors[key] && <p className="text-xs font-medium text-destructive">{errors[key]}</p>}
    </div>
  )

  const cartSummary = (
    <div className="rounded-2xl bg-muted/60 p-4">
      <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Récapitulatif</p>
      <ul className="mt-2 flex flex-col gap-1.5">
        {lines.slice(0, 4).map((l) => (
          <li key={l.item.key} className="flex items-center gap-2 text-sm">
            <span className="relative aspect-[4/5] w-8 shrink-0 overflow-hidden rounded bg-muted">
              <Image src={l.product.images[0] || '/images/vesta-logo-sm.jpg'} alt="" fill sizes="32px" className="object-cover" unoptimized={l.product.images[0]?.startsWith('data:')} />
            </span>
            <span className="min-w-0 flex-1 truncate">{l.product.name} · {l.item.color}{l.item.size !== UNIQUE_SIZE && ` · ${sizeLabel(l.product.sizeType)} ${l.item.size}`} ×{l.item.qty}</span>
            <span className="font-semibold">{formatPrice(l.lineTotal)}</span>
          </li>
        ))}
        {lines.length > 4 && <li className="text-xs text-muted-foreground">+ {lines.length - 4} autre(s) article(s)</li>}
      </ul>
      <div className="mt-3 flex items-center justify-between border-t border-border pt-3 text-sm">
        <span className="text-muted-foreground">Sous-total</span>
        <span className="font-bold">{formatPrice(subtotal)}</span>
      </div>
    </div>
  )

  return (
    <div className="fixed inset-0 z-[90] flex items-end justify-center bg-foreground/70 p-0 backdrop-blur-sm sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="Commander">
      <div className="flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-background shadow-2xl sm:rounded-3xl">
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div>
            <h2 className="text-lg font-extrabold">{effectiveSteps[stepIndex].title}</h2>
            <p className="text-xs text-muted-foreground">Étape {stepIndex + 1} sur {effectiveSteps.length}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Fermer" className="flex size-10 items-center justify-center rounded-full hover:bg-muted">
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-5">
          {lines.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Votre panier est vide.</p>
          ) : step === 'livraison' ? (
            <>
              <div className="flex flex-col gap-3">
                <button
                  type="button"
                  onClick={() => setMethod('standard')}
                  className={cn('flex items-center gap-4 rounded-2xl border-2 p-4 text-left transition', method === 'standard' ? 'border-primary bg-primary/5' : 'border-border hover:border-soft')}
                >
                  <span className={cn('flex size-11 shrink-0 items-center justify-center rounded-full', method === 'standard' ? 'bg-primary text-primary-foreground' : 'bg-muted')}>
                    <Truck className="size-5" aria-hidden="true" />
                  </span>
                  <span className="flex-1">
                    <span className="block text-sm font-bold">Livraison à Bamako</span>
                    <span className="block text-xs text-muted-foreground">{deliveryOption.delay}</span>
                  </span>
                  <span className="font-heading font-extrabold">{formatPrice(deliveryOption.price)}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setMethod('retrait')}
                  className={cn('flex items-center gap-4 rounded-2xl border-2 p-4 text-left transition', method === 'retrait' ? 'border-primary bg-primary/5' : 'border-border hover:border-soft')}
                >
                  <span className={cn('flex size-11 shrink-0 items-center justify-center rounded-full', method === 'retrait' ? 'bg-primary text-primary-foreground' : 'bg-muted')}>
                    <Store className="size-5" aria-hidden="true" />
                  </span>
                  <span className="flex-1">
                    <span className="block text-sm font-bold">Retrait en boutique</span>
                    <span className="block text-xs text-muted-foreground">{state.settings.address} — {state.settings.hours}</span>
                  </span>
                  <span className="font-heading font-extrabold text-secondary">Gratuit</span>
                </button>
              </div>
              {cartSummary}
            </>
          ) : step === 'coordonnees' ? (
            <div className="grid gap-4">
              <div className="grid gap-4 sm:grid-cols-2">
                {input('fullName', 'Nom et prénom *', { autoComplete: 'name' })}
                {input('phone', 'Téléphone *', { type: 'tel', inputMode: 'tel', autoComplete: 'tel', placeholder: '+223 ...' })}
                {method !== 'retrait' && (
                  <>
                    {input('quarter', 'Quartier *', { placeholder: 'ex. ACI 2000' })}
                    {input('address', 'Adresse / point de repère *', { placeholder: 'Rue, porte, repère' })}
                  </>
                )}
                <div className={cn(method === 'retrait' && 'sm:col-span-2')}>
                  <label htmlFor="qo-notes" className={label}>Instructions</label>
                  <textarea id="qo-notes" value={customer.notes} onChange={set('notes')} maxLength={300} placeholder="Optionnel" className={field} />
                </div>
              </div>
              {cartSummary}
            </div>
          ) : (
            <div className="flex flex-col gap-5">
              <div className="rounded-2xl border-2 border-primary/30 bg-primary/5 p-4 text-center">
                <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                  {method === 'retrait' ? 'Total à payer au retrait' : 'Total à payer'}
                </p>
                <p className="font-heading text-3xl font-extrabold text-primary">{formatPrice(total)}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {formatPrice(subtotal)}{fee > 0 ? ` + livraison ${formatPrice(fee)}` : ' · retrait gratuit'}
                </p>
              </div>

              <div>
                <p className="mb-2 text-sm font-bold">Moyen de paiement</p>
                <div role="radiogroup" aria-label="Moyen de paiement" className="grid gap-2">
                  {payMethods.length === 0 && <p className="rounded-xl bg-muted px-4 py-3 text-sm text-muted-foreground">Aucun moyen de paiement n'est activé pour le moment.</p>}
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
                        className={cn('flex flex-col gap-1 rounded-2xl border-2 p-3.5 text-left transition', selected ? 'border-primary bg-primary/5' : 'border-border hover:border-soft')}
                      >
                        <span className="flex items-center gap-3">
                          <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-full', selected ? 'bg-primary text-primary-foreground' : 'bg-muted')}>
                            <Icon className="size-5" aria-hidden="true" />
                          </span>
                          <span className="flex-1 text-sm font-bold">{PAYMENT_LABELS[p]}</span>
                          {selected && <CheckCircle2 className="size-4 shrink-0 text-primary" aria-hidden="true" />}
                        </span>
                        {numbers.length > 0 && <span className="pl-13 text-xs text-muted-foreground">Envoyez au {numbers.join(' ou ')}</span>}
                        {p === 'especes' && <span className="pl-13 text-xs text-muted-foreground">{method === 'retrait' ? 'Au retrait en boutique' : 'À la livraison'}</span>}
                      </button>
                    )
                  })}
                </div>
                {pay !== 'especes' && <p className="mt-2 text-xs text-muted-foreground">Après paiement, envoyez la capture sur WhatsApp pour confirmer votre commande.</p>}
              </div>
            </div>
          )}
        </div>

        {lines.length > 0 && (
          <div className="flex gap-2 border-t border-border p-4">
            {step !== 'livraison' && (
              <button type="button" onClick={() => setStep(step === 'paiement' ? 'coordonnees' : 'livraison')} className={cn(btn.ghost, 'h-12 w-12 shrink-0')} aria-label="Retour">
                <ChevronLeft className="size-5" aria-hidden="true" />
              </button>
            )}
            {step === 'livraison' && (
              <button type="button" onClick={() => setStep('coordonnees')} className={cn(btn.gradient, 'h-12 flex-1 uppercase tracking-wider')}>
                Continuer <ChevronRight className="size-4" aria-hidden="true" />
              </button>
            )}
            {step === 'coordonnees' && hasPayments && (
              <button type="button" onClick={() => (validate() ? setStep('paiement') : toast.error('Merci de compléter les champs indiqués.'))} className={cn(btn.gradient, 'h-12 flex-1 uppercase tracking-wider')}>
                Continuer vers le paiement <ChevronRight className="size-4" aria-hidden="true" />
              </button>
            )}
            {step === 'coordonnees' && !hasPayments && (
              <button type="button" onClick={() => (validate() ? void confirm() : toast.error('Merci de compléter les champs indiqués.'))} disabled={submitting} className={cn(btn.gradient, 'h-12 flex-1 uppercase tracking-wider')}>
                <MessageCircle aria-hidden="true" />
                {submitting ? 'Envoi…' : `Confirmer via WhatsApp — ${formatPrice(total)}`}
              </button>
            )}
            {step === 'paiement' && (
              <button type="button" onClick={confirm} disabled={submitting} className={cn(btn.gradient, 'h-12 flex-1 uppercase tracking-wider')}>
                <MessageCircle aria-hidden="true" />
                {submitting ? 'Envoi…' : `Confirmer — ${formatPrice(total)}`}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
