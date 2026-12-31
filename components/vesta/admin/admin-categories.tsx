'use client'

import Image from 'next/image'
import { Plus, Save, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { GROUP_LABELS } from '@/lib/catalog'
import { saveCategories, useVesta } from '@/lib/store'
import type { Category, CategoryGroup } from '@/lib/types'
import { btn, field, label } from '@/lib/ui'
import { cn } from '@/lib/utils'
import { GhostButton, ImageUpload, PrimaryButton, TextInput, slugify } from './shared'

const GROUPS: CategoryGroup[] = ['audience', 'vetements', 'chaussures', 'accessoires']

export function AdminCategories() {
  const { categories } = useVesta()
  const [cats, setCats] = useState<Category[]>([])

  useEffect(() => {
    setCats(categories.map((c) => ({ ...c })))
  }, [categories])

  const update = (index: number, patch: Partial<Category>) =>
    setCats((list) => list.map((c, i) => (i === index ? { ...c, ...patch } : c)))

  const add = () =>
    setCats((list) => [
      ...list,
      { slug: '', name: '', group: 'vetements', image: '/images/vesta-logo-sm.jpg', visible: true },
    ])

  const remove = (index: number) => {
    const cat = cats[index]
    if (!window.confirm(`Supprimer la catégorie « ${cat.name || cat.slug} » ?\n\nLes produits ne seront pas supprimés, mais cette page de catégorie disparaîtra.`)) return
    setCats((list) => list.filter((_, i) => i !== index))
  }

  const save = () => {
    const cleaned = cats
      .map((c) => ({ ...c, name: c.name.trim(), slug: (c.slug.trim() || slugify(c.name)).toLowerCase() }))
      .filter((c) => c.name)
    if (cleaned.some((c) => !c.slug)) return toast.error('Chaque catégorie doit avoir un nom valide.')
    const dup = cleaned.find((c, i) => cleaned.findIndex((x) => x.slug === c.slug) !== i)
    if (dup) return toast.error(`La catégorie « ${dup.name} » a un identifiant en double.`)
    saveCategories(cleaned)
    toast.success('Catégories enregistrées.')
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-border bg-card p-4 shadow-sm">
        <div>
          <h2 className="text-lg font-extrabold">Catégories & collections</h2>
          <p className="text-sm text-muted-foreground">{cats.length} catégorie{cats.length > 1 ? 's' : ''}. Les produits utilisent ces identifiants.</p>
        </div>
        <div className="flex gap-2">
          <GhostButton type="button" onClick={add}><Plus aria-hidden="true" /> Ajouter</GhostButton>
          <PrimaryButton type="button" onClick={save}><Save aria-hidden="true" /> Enregistrer</PrimaryButton>
        </div>
      </div>

      <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {cats.map((cat, i) => (
          <li key={`${cat.slug}-${i}`} className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="relative size-14 shrink-0 overflow-hidden rounded-xl bg-muted">
                <Image src={cat.image || '/images/vesta-logo-sm.jpg'} alt="" fill sizes="56px" className="object-cover" unoptimized={cat.image?.startsWith('data:')} />
              </div>
              <div className="min-w-0 flex-1">
                <TextInput value={cat.name} onChange={(e) => update(i, { name: e.target.value })} placeholder="Nom de la catégorie" aria-label="Nom de la catégorie" />
                <TextInput value={cat.slug} onChange={(e) => update(i, { slug: slugify(e.target.value) })} placeholder="identifiant-url" aria-label="Identifiant de la catégorie" className="mt-2 font-mono text-xs" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <label className="flex flex-col gap-1 text-xs font-semibold text-muted-foreground">
                Groupe
                <select value={cat.group} onChange={(e) => update(i, { group: e.target.value as CategoryGroup })} className={cn(field, 'h-10 text-sm')}>
                  {GROUPS.map((g) => <option key={g} value={g}>{GROUP_LABELS[g]}</option>)}
                </select>
              </label>
              <label className="flex items-end gap-2 pb-2 text-sm font-semibold">
                <input type="checkbox" checked={cat.visible} onChange={(e) => update(i, { visible: e.target.checked })} className="size-4 accent-primary" />
                Visible
              </label>
            </div>
            <div>
              <span className={label}>Image de la catégorie</span>
              <ImageUpload compact images={cat.image ? [cat.image] : []} onChange={(images) => update(i, { image: images[0] ?? '' })} hint="Remplace l'image actuelle si besoin." />
            </div>
            <button type="button" onClick={() => remove(i)} className={cn(btn.danger, 'w-fit')}>
              <Trash2 aria-hidden="true" /> Supprimer
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
