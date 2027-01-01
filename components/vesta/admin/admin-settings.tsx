'use client'

import { Save, ShieldCheck } from 'lucide-react'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { changeAdminPassword, saveSettings, useVesta } from '@/lib/store'
import { PAYMENT_LABELS, PAYMENT_METHODS } from '@/lib/catalog'
import type { DeliveryMethod, PaymentMethod, Settings } from '@/lib/types'
import { field, label } from '@/lib/ui'
import { cn } from '@/lib/utils'
import { Checkbox, GhostButton, PrimaryButton, TextArea, TextInput } from './shared'

const DELIVERY_METHODS: { value: DeliveryMethod; label: string }[] = [
  { value: 'standard', label: 'Livraison standard' },
  { value: 'express', label: 'Livraison express' },
  { value: 'retrait', label: 'Retrait en boutique' },
]

export function AdminSettings() {
  const { settings } = useVesta()
  const [s, setS] = useState<Settings>(settings)
  const [zonesText, setZonesText] = useState(settings.zones.join('\n'))
  const [currentPassword, setCurrentPassword] = useState('')
  const [nextPassword, setNextPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  useEffect(() => {
    setS(settings)
    setZonesText(settings.zones.join('\n'))
  }, [settings])

  const set = <K extends keyof Settings>(key: K, value: Settings[K]) => setS((prev) => ({ ...prev, [key]: value }))
  const setDelivery = (method: DeliveryMethod, patch: Partial<Settings['delivery'][DeliveryMethod]>) =>
    setS((prev) => ({
      ...prev,
      delivery: {
        ...prev.delivery,
        [method]: { enabled: prev.delivery[method]?.enabled ?? false, price: prev.delivery[method]?.price ?? 0, delay: prev.delivery[method]?.delay ?? '', ...patch },
      },
    }))
  const setSocial = (key: keyof Settings['socials'], value: string) => setS((prev) => ({ ...prev, socials: { ...prev.socials, [key]: value } }))
  const setPayment = (method: PaymentMethod, patch: Partial<Settings['payments'][PaymentMethod]>) =>
    setS((prev) => ({
      ...prev,
      payments: {
        ...prev.payments,
        [method]: { enabled: prev.payments?.[method]?.enabled ?? true, number: prev.payments?.[method]?.number ?? '', ...patch },
      },
    }))

  const save = () => {
    const zones = zonesText.split('\n').map((z) => z.trim()).filter(Boolean)
    saveSettings({ ...s, zones })
    toast.success('Paramètres de la boutique enregistrés.')
  }

  const changePassword = async () => {
    if (nextPassword.length < 8) return toast.error('Le nouveau mot de passe doit contenir au moins 8 caractères.')
    if (nextPassword !== confirmPassword) return toast.error('La confirmation ne correspond pas au nouveau mot de passe.')
    const res = await changeAdminPassword(currentPassword, nextPassword)
    if (!res.ok) return toast.error(res.message)
    setCurrentPassword('')
    setNextPassword('')
    setConfirmPassword('')
    toast.success('Mot de passe administrateur modifié.')
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-border bg-card p-4 shadow-sm">
        <div>
          <h2 className="text-lg font-extrabold">Paramètres de la boutique</h2>
          <p className="text-sm text-muted-foreground">Coordonnées, livraisons, textes légaux et accès administrateur.</p>
        </div>
        <PrimaryButton type="button" onClick={save}><Save aria-hidden="true" /> Enregistrer</PrimaryButton>
      </div>

      <section className="grid gap-4 rounded-3xl border border-border bg-card p-5 md:grid-cols-2">
        <TextInput label="Nom de la boutique" value={s.shopName} onChange={(e) => set('shopName', e.target.value)} aria-label="Nom de la boutique" />
        <TextInput label="Téléphone" value={s.phone} onChange={(e) => set('phone', e.target.value)} aria-label="Téléphone" />
        <TextInput label="WhatsApp (format international sans +)" value={s.whatsapp} onChange={(e) => set('whatsapp', e.target.value)} aria-label="WhatsApp" />
        <TextInput label="E-mail de contact" type="email" value={s.email} onChange={(e) => set('email', e.target.value)} aria-label="E-mail" />
        <TextInput label="Adresse" value={s.address} onChange={(e) => set('address', e.target.value)} aria-label="Adresse" />
        <TextInput label="Horaires" value={s.hours} onChange={(e) => set('hours', e.target.value)} aria-label="Horaires" />
        <TextInput label="Devise" value={s.currency} onChange={(e) => set('currency', e.target.value)} aria-label="Devise" />
        <TextInput label="E-mail administrateur" type="email" value={s.adminEmail} onChange={(e) => set('adminEmail', e.target.value)} aria-label="E-mail administrateur" />
      </section>

      <section className="rounded-3xl border border-border bg-card p-5">
        <label htmlFor="set-desc" className={label}>Description publique</label>
        <TextArea id="set-desc" className="mt-1.5" value={s.description} onChange={(e) => set('description', e.target.value)} />
      </section>

      <section className="rounded-3xl border border-border bg-card p-5">
        <h3 className="text-base font-extrabold">Livraisons</h3>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          {DELIVERY_METHODS.map((method) => {
            const option = s.delivery[method.value]
            return (
              <div key={method.value} className="flex flex-col gap-3 rounded-2xl border border-border bg-muted/40 p-4">
                <Checkbox checked={option?.enabled ?? false} onChange={(v) => setDelivery(method.value, { enabled: v })} label={method.label} />
                <label className="flex flex-col gap-1 text-xs font-semibold text-muted-foreground">
                  Prix (FCFA)
                  <input type="number" min={0} value={option?.price ?? 0} onChange={(e) => setDelivery(method.value, { price: Number(e.target.value) })} className={cn(field, 'h-10')} disabled={!option?.enabled} />
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold text-muted-foreground">
                  Délai annoncé
                  <input value={option?.delay ?? ''} onChange={(e) => setDelivery(method.value, { delay: e.target.value })} className={cn(field, 'h-10')} disabled={!option?.enabled} />
                </label>
              </div>
            )
          })}
        </div>
        <div className="mt-4">
          <label htmlFor="set-zones" className={label}>Zones desservies</label>
          <TextArea id="set-zones" className="mt-1.5" value={zonesText} onChange={(e) => setZonesText(e.target.value)} />
          <p className="mt-1 text-xs text-muted-foreground">Une zone par ligne.</p>
        </div>
      </section>

      <section className="rounded-3xl border border-border bg-card p-5">
        <h3 className="text-base font-extrabold">Moyens de paiement</h3>
        <p className="mt-1 text-sm text-muted-foreground">Activez ou désactivez chaque moyen de paiement proposé aux clients. Le numéro sert aux paiements Wave, Orange Money et Moov Money.</p>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {PAYMENT_METHODS.map((method) => {
            const option = s.payments?.[method]
            const enabled = option?.enabled ?? true
            return (
              <div key={method} className="flex flex-col gap-3 rounded-2xl border border-border bg-muted/40 p-4">
                <Checkbox checked={enabled} onChange={(v) => setPayment(method, { enabled: v })} label={PAYMENT_LABELS[method]} />
                {method !== 'especes' && (
                  <label className="flex flex-col gap-1 text-xs font-semibold text-muted-foreground">
                    Numéros à créditer
                    <input value={option?.number ?? ''} onChange={(e) => setPayment(method, { number: e.target.value })} placeholder="Ex. 22373463608, 22370000000" className={cn(field, 'h-10')} disabled={!enabled} />
                    <span className="font-normal">Plusieurs numéros séparés par des virgules.</span>
                  </label>
                )}
              </div>
            )
          })}
        </div>
      </section>

      <section className="grid gap-4 rounded-3xl border border-border bg-card p-5 md:grid-cols-3">
        <TextInput label="Facebook" value={s.socials.facebook} onChange={(e) => setSocial('facebook', e.target.value)} placeholder="https://…" />
        <TextInput label="Instagram" value={s.socials.instagram} onChange={(e) => setSocial('instagram', e.target.value)} placeholder="https://…" />
        <TextInput label="TikTok" value={s.socials.tiktok} onChange={(e) => setSocial('tiktok', e.target.value)} placeholder="https://…" />
      </section>

      <section className="grid gap-4 rounded-3xl border border-border bg-card p-5 md:grid-cols-2">
        <div><label htmlFor="set-cgv" className={label}>Conditions générales</label><TextArea id="set-cgv" className="mt-1.5" value={s.cgv} onChange={(e) => set('cgv', e.target.value)} /></div>
        <div><label htmlFor="set-privacy" className={label}>Confidentialité</label><TextArea id="set-privacy" className="mt-1.5" value={s.privacy} onChange={(e) => set('privacy', e.target.value)} /></div>
        <div><label htmlFor="set-returns" className={label}>Retours</label><TextArea id="set-returns" className="mt-1.5" value={s.returns} onChange={(e) => set('returns', e.target.value)} /></div>
        <div><label htmlFor="set-delivery-info" className={label}>Informations de livraison</label><TextArea id="set-delivery-info" className="mt-1.5" value={s.deliveryInfo} onChange={(e) => set('deliveryInfo', e.target.value)} /></div>
      </section>

      <section className="rounded-3xl border border-border bg-card p-5">
        <div className="mb-4 flex items-center gap-2">
          <ShieldCheck className="size-5 text-primary" aria-hidden="true" />
          <h3 className="text-base font-extrabold">Sécurité administrateur</h3>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          <label className="flex flex-col gap-1 text-sm font-semibold">Mot de passe actuel
            <TextInput type="password" autoComplete="current-password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} />
          </label>
          <label className="flex flex-col gap-1 text-sm font-semibold">Nouveau mot de passe
            <TextInput type="password" autoComplete="new-password" value={nextPassword} onChange={(e) => setNextPassword(e.target.value)} />
          </label>
          <label className="flex flex-col gap-1 text-sm font-semibold">Confirmer
            <TextInput type="password" autoComplete="new-password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
          </label>
        </div>
        <GhostButton type="button" onClick={() => void changePassword()} className="mt-4">Changer le mot de passe</GhostButton>
      </section>
    </div>
  )
}
