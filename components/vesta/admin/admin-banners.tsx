'use client'

import Image from 'next/image'
import { ArrowDown, ArrowUp, ImagePlus, Pencil, Plus, Trash2 } from 'lucide-react'
import { useRef, useState } from 'react'
import { toast } from 'sonner'
import { uid } from '@/lib/catalog'
import { saveBanners, useVesta } from '@/lib/store'
import type { Banner } from '@/lib/types'
import { btn } from '@/lib/ui'
import { cn } from '@/lib/utils'
import { Checkbox, filesToDataUrls, GhostButton, PrimaryButton, TextInput } from './shared'

function BannerForm({ banner, onSave, onCancel }: { banner: Banner; onSave: (b: Banner) => void; onCancel: () => void }) {
  const [draft, setDraft] = useState<Banner>(banner)
  const fileRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)

  const pickImage = async (files: FileList | null) => {
    const file = files?.[0]
    if (!file) return
    setBusy(true)
    try {
      const urls = await filesToDataUrls([file], 2000)
      if (urls[0]) setDraft((d) => ({ ...d, image: urls[0] }))
      else toast.error('Image invalide.')
    } finally {
      setBusy(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const valid = draft.title.trim() && draft.image
  return (
    <div className="rounded-3xl border-2 border-primary/40 bg-card p-5 shadow-sm">
      <h3 className="text-base font-extrabold">{banner.id ? 'Modifier la bannière' : 'Nouvelle bannière'}</h3>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <TextInput label="Titre" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
        <TextInput label="Texte du bouton" value={draft.ctaLabel} onChange={(e) => setDraft({ ...draft, ctaLabel: e.target.value })} placeholder="Découvrir" />
        <label className="flex flex-col gap-1.5 text-sm font-semibold text-foreground md:col-span-2">
          Sous-titre
          <textarea
            value={draft.subtitle}
            onChange={(e) => setDraft({ ...draft, subtitle: e.target.value })}
            className="min-h-20 w-full rounded-xl border border-input bg-background px-3.5 py-3 text-sm leading-relaxed text-foreground outline-none transition focus:border-primary focus:ring-3 focus:ring-ring/20"
          />
        </label>
        <TextInput label="Lien du bouton (ex : /boutique ou /categorie/femme)" value={draft.link} onChange={(e) => setDraft({ ...draft, link: e.target.value })} placeholder="/boutique" />
        <div className="flex flex-col gap-2">
          <span className="text-sm font-semibold text-foreground">Image de la bannière</span>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={busy}
              className="flex h-20 w-32 items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-muted/40 text-xs font-semibold text-muted-foreground transition hover:border-primary hover:text-primary disabled:opacity-50"
            >
              <ImagePlus className="size-4" aria-hidden="true" />
              {busy ? 'Import…' : draft.image ? 'Changer' : 'Galerie'}
            </button>
            {draft.image && (
              <div className="relative h-20 w-32 overflow-hidden rounded-xl border border-border bg-muted">
                <Image src={draft.image} alt="Aperçu" fill sizes="128px" className="object-cover" unoptimized={draft.image?.startsWith('data:')} />
              </div>
            )}
          </div>
          <input ref={fileRef} type="file" accept="image/*" className="sr-only" onChange={(e) => void pickImage(e.target.files)} aria-label="Importer l'image de la bannière" />
          <p className="text-xs text-muted-foreground">Format paysage recommandé (ex : 1600 × 700).</p>
        </div>
        <div className="md:col-span-2">
          <Checkbox checked={draft.active} onChange={(v) => setDraft({ ...draft, active: v })} label="Bannière active dans le carrousel d'accueil" />
        </div>
      </div>
      <div className="mt-5 flex flex-wrap gap-2">
        <PrimaryButton type="button" disabled={!valid} onClick={() => onSave(draft)}>Enregistrer</PrimaryButton>
        <GhostButton type="button" onClick={onCancel}>Annuler</GhostButton>
        {!valid && <p className="self-center text-xs text-muted-foreground">Titre et image sont obligatoires.</p>}
      </div>
    </div>
  )
}

export function AdminBanners() {
  const { banners } = useVesta()
  const [editing, setEditing] = useState<Banner | 'new' | null>(null)

  const move = (index: number, direction: -1 | 1) => {
    const next = [...banners]
    const target = index + direction
    if (target < 0 || target >= next.length) return
    ;[next[index], next[target]] = [next[target], next[index]]
    saveBanners(next)
  }

  const save = (banner: Banner) => {
    const updated = editing === 'new' ? [...banners, { ...banner, id: uid('b') }] : banners.map((b) => (b.id === banner.id ? banner : b))
    saveBanners(updated)
    setEditing(null)
    toast.success('Bannière enregistrée.')
  }

  const remove = (banner: Banner) => {
    if (!window.confirm(`Supprimer la bannière « ${banner.title} » ?`)) return
    saveBanners(banners.filter((b) => b.id !== banner.id))
    toast.success('Bannière supprimée.')
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-border bg-card p-4 shadow-sm">
        <div>
          <h2 className="text-lg font-extrabold">Bannières d'accueil</h2>
          <p className="text-sm text-muted-foreground">{banners.filter((b) => b.active).length} bannière(s) active(s) · elles défilent dans le carrousel en haut de l'accueil.</p>
        </div>
        <PrimaryButton type="button" onClick={() => setEditing('new')}>
          <Plus aria-hidden="true" /> Nouvelle bannière
        </PrimaryButton>
      </div>

      {editing !== null && (
        <BannerForm
          banner={editing === 'new' ? { id: '', title: '', subtitle: '', image: '', ctaLabel: 'Découvrir', link: '/boutique', active: true } : editing}
          onSave={save}
          onCancel={() => setEditing(null)}
        />
      )}

      {banners.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-3xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">
          <ImagePlus className="size-8" aria-hidden="true" />
          Aucune bannière. Ajoutez-en une pour illustrer la page d'accueil.
        </div>
      ) : (
        <ul className="grid gap-3">
          {banners.map((banner, i) => (
            <li key={banner.id} className={cn('flex flex-wrap items-center gap-4 rounded-2xl border bg-card p-4 shadow-sm', banner.active ? 'border-border' : 'border-border opacity-60')}>
              <div className="relative h-16 w-28 shrink-0 overflow-hidden rounded-xl bg-muted">
                <Image src={banner.image || '/images/vesta-logo-sm.jpg'} alt="" fill sizes="112px" className="object-cover" unoptimized={banner.image?.startsWith('data:')} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="truncate text-sm font-extrabold">{banner.title || 'Sans titre'}</h3>
                  <span className={cn('rounded-full px-2 py-0.5 text-[10px] font-bold uppercase', banner.active ? 'bg-secondary/10 text-secondary' : 'bg-muted text-muted-foreground')}>
                    {banner.active ? 'Active' : 'Inactive'}
                  </span>
                </div>
                <p className="mt-0.5 truncate text-xs text-muted-foreground">{banner.subtitle || '—'} · {banner.link || '/boutique'}</p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className={cn(btn.iconSm, 'size-9')} aria-label="Monter">
                  <ArrowUp className="size-4" aria-hidden="true" />
                </button>
                <button type="button" onClick={() => move(i, 1)} disabled={i === banners.length - 1} className={cn(btn.iconSm, 'size-9')} aria-label="Descendre">
                  <ArrowDown className="size-4" aria-hidden="true" />
                </button>
                <button type="button" onClick={() => setEditing(banner)} className={cn(btn.sm, 'h-9 px-3')}>
                  <Pencil aria-hidden="true" /> Modifier
                </button>
                <button type="button" onClick={() => remove(banner)} className={cn(btn.danger, 'h-9 px-3')} aria-label={`Supprimer ${banner.title}`}>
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
