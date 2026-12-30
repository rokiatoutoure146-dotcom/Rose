'use client'

import { Pencil, Plus, TicketPercent, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { formatPrice } from '@/lib/catalog'
import { savePromos, useVesta } from '@/lib/store'
import type { PromoCode } from '@/lib/types'
import { btn, field } from '@/lib/ui'
import { cn } from '@/lib/utils'
import { Checkbox, GhostButton, PrimaryButton, TextInput } from './shared'

const emptyPromo: PromoCode = { code: '', type: 'percent', value: 0, minAmount: 0, active: true, description: '' }

export function AdminPromos() {
  const { promos } = useVesta()
  const [draft, setDraft] = useState<PromoCode | null>(null)
  const [editingCode, setEditingCode] = useState<string | null>(null)

  const startNew = () => {
    setEditingCode(null)
    setDraft({ ...emptyPromo })
  }

  const startEdit = (promo: PromoCode) => {
    setEditingCode(promo.code)
    setDraft({ ...promo })
  }

  const save = () => {
    if (!draft) return
    const code = draft.code.trim().toUpperCase()
    if (!code) return toast.error('Le code promo est obligatoire.')
    if (!(draft.value > 0)) return toast.error('La valeur de la réduction doit être supérieure à zéro.')
    if (draft.type === 'percent' && draft.value > 100) return toast.error('Un pourcentage ne peut pas dépasser 100 %.')
    const exists = promos.some((p) => p.code.toUpperCase() === code && p.code !== editingCode)
    if (exists) return toast.error('Ce code promo existe déjà.')
    const next = { ...draft, code }
    const updated = editingCode ? promos.map((p) => (p.code === editingCode ? next : p)) : [...promos, next]
    savePromos(updated)
    setDraft(null)
    setEditingCode(null)
    toast.success(editingCode ? 'Code promo mis à jour.' : 'Code promo créé.')
  }

  const remove = (promo: PromoCode) => {
    if (!window.confirm(`Supprimer le code promo « ${promo.code} » ?`)) return
    savePromos(promos.filter((p) => p.code !== promo.code))
    toast.success('Code promo supprimé.')
  }

  const toggleActive = (promo: PromoCode) => {
    savePromos(promos.map((p) => (p.code === promo.code ? { ...p, active: !p.active } : p)))
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-border bg-card p-4 shadow-sm">
        <div>
          <h2 className="text-lg font-extrabold">Codes promotionnels</h2>
          <p className="text-sm text-muted-foreground">{promos.filter((p) => p.active).length} code(s) actif(s) sur {promos.length}.</p>
        </div>
        <PrimaryButton type="button" onClick={startNew}>
          <Plus aria-hidden="true" /> Nouveau code
        </PrimaryButton>
      </div>

      {draft && (
        <div className="rounded-3xl border-2 border-primary/40 bg-card p-5 shadow-sm">
          <h3 className="text-base font-extrabold">{editingCode ? `Modifier « ${editingCode} »` : 'Nouveau code promo'}</h3>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <TextInput
              label="Code"
              value={draft.code}
              onChange={(e) => setDraft({ ...draft, code: e.target.value.toUpperCase() })}
              placeholder="EXEMPLE10"
            />
            <label className="flex flex-col gap-1.5 text-sm font-semibold text-foreground">
              Type de réduction
              <select value={draft.type} onChange={(e) => setDraft({ ...draft, type: e.target.value as PromoCode['type'] })} className={cn(field, 'h-11')}>
                <option value="percent">Pourcentage (%)</option>
                <option value="fixed">Montant fixe (FCFA)</option>
              </select>
            </label>
            <TextInput
              label={draft.type === 'percent' ? 'Pourcentage (%)' : 'Montant (FCFA)'}
              type="number"
              min={0}
              value={draft.value || ''}
              onChange={(e) => setDraft({ ...draft, value: Number(e.target.value) })}
            />
            <TextInput
              label="Montant minimum d'achat (FCFA)"
              type="number"
              min={0}
              value={draft.minAmount || ''}
              onChange={(e) => setDraft({ ...draft, minAmount: Number(e.target.value) })}
            />
            <div className="md:col-span-2">
              <TextInput
                label="Description (visible par le client)"
                value={draft.description}
                onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                placeholder="−10 % sur votre commande"
              />
            </div>
            <div className="md:col-span-2">
              <Checkbox checked={draft.active} onChange={(v) => setDraft({ ...draft, active: v })} label="Code actif (utilisable à la commande)" />
            </div>
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            <PrimaryButton type="button" onClick={save}>{editingCode ? 'Enregistrer' : 'Créer le code'}</PrimaryButton>
            <GhostButton type="button" onClick={() => { setDraft(null); setEditingCode(null) }}>Annuler</GhostButton>
          </div>
        </div>
      )}

      {promos.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-3xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">
          <TicketPercent className="size-8" aria-hidden="true" />
          Aucun code promo. Créez-en un pour vos clients.
        </div>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {promos.map((promo) => (
            <li key={promo.code} className={cn('flex flex-col gap-3 rounded-2xl border bg-card p-4 shadow-sm', promo.active ? 'border-border' : 'border-border opacity-60')}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-lg font-extrabold tracking-wide text-primary">{promo.code}</p>
                  <p className="text-sm text-muted-foreground">
                    {promo.type === 'percent' ? `−${promo.value} %` : `−${formatPrice(promo.value)}`}
                    {promo.minAmount > 0 ? ` dès ${formatPrice(promo.minAmount)}` : ''}
                  </p>
                  {promo.description && <p className="mt-1 text-xs text-muted-foreground">{promo.description}</p>}
                </div>
                <span className={cn('shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase', promo.active ? 'bg-secondary/10 text-secondary' : 'bg-muted text-muted-foreground')}>
                  {promo.active ? 'Actif' : 'Inactif'}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => toggleActive(promo)} className={cn(btn.sm, 'h-8 px-3')}>
                  {promo.active ? 'Désactiver' : 'Activer'}
                </button>
                <button type="button" onClick={() => startEdit(promo)} className={cn(btn.sm, 'h-8 px-3')}>
                  <Pencil aria-hidden="true" /> Modifier
                </button>
                <button type="button" onClick={() => remove(promo)} className={cn(btn.danger, 'h-8 px-3')} aria-label={`Supprimer ${promo.code}`}>
                  <Trash2 aria-hidden="true" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
