'use client'

import { Plus, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { CLOTHING_SIZES, SHOE_SIZES, UNIQUE_SIZE, sizesFor, totalStock } from '@/lib/catalog'
import type { Category, MannequinSection, MannequinSlot, Product, ProductColor, SizeType, Variant } from '@/lib/types'
import { uid } from '@/lib/catalog'
import { btn, field, label } from '@/lib/ui'
import { cn } from '@/lib/utils'
import { AdminField, Checkbox, ImageUpload, PrimaryButton, TextArea, TextInput } from './shared'

type ColorDraft = { name: string; hex: string; images: string[] }
type PlacementDraft = { section: MannequinSection; slot: MannequinSlot; order: number }

type Draft = {
  id: string
  ref: string
  name: string
  description: string
  detailsText: string
  price: number
  salePrice: string
  categories: string[]
  audience: string[]
  images: string[]
  videosText: string
  colors: ColorDraft[]
  sizeType: SizeType
  sizes: string[]
  variants: Variant[]
  mannequin: PlacementDraft[]
  published: boolean
  isNew: boolean
  trending: boolean
  coupDeCoeur: boolean
  sold: number
  createdAt: string
}

const SECTION_OPTIONS: { value: MannequinSection; label: string }[] = [
  { value: 'hommes', label: 'Hommes' },
  { value: 'femmes', label: 'Femmes' },
  { value: 'enfants', label: 'Enfants' },
]

const SLOT_OPTIONS: { value: MannequinSlot; label: string }[] = [
  { value: 'dress', label: 'Robe / Ensemble' },
  { value: 'top', label: 'Haut / Veste' },
  { value: 'bottom', label: 'Bas / Jupe' },
  { value: 'shoes', label: 'Chaussures' },
  { value: 'bag', label: 'Sac' },
  { value: 'jewelry', label: 'Bijoux' },
  { value: 'accessory', label: 'Accessoire' },
]

function draftFromProduct(product: Product | null): Draft {
  if (!product) {
    const sizeType: SizeType = 'vetement'
    return {
      id: '',
      ref: '',
      name: '',
      description: '',
      detailsText: '',
      price: 0,
      salePrice: '',
      categories: [],
      audience: [],
      images: [],
      videosText: '',
      colors: [{ name: '', hex: '#F72585', images: [] }],
      sizeType,
      sizes: sizesFor(sizeType),
      variants: [],
      mannequin: [],
      published: true,
      isNew: false,
      trending: false,
      coupDeCoeur: false,
      sold: 0,
      createdAt: new Date().toISOString(),
    }
  }
  return {
    id: product.id,
    ref: product.ref,
    name: product.name,
    description: product.description,
    detailsText: product.details.join('\n'),
    price: product.price,
    salePrice: product.salePrice === null ? '' : String(product.salePrice),
    categories: [...product.categories],
    audience: [...product.audience],
    images: [...product.images],
    videosText: (product.videos ?? []).join('\n'),
    colors: product.colors.map((c) => ({ name: c.name, hex: c.hex, images: [...(c.images ?? [])] })),
    sizeType: product.sizeType,
    sizes: product.sizeType === 'unique' ? [UNIQUE_SIZE] : [...new Set(product.variants.map((v) => v.size))],
    variants: product.variants.map((v) => ({ ...v })),
    mannequin: (product.mannequin ?? []).map((m) => ({ ...m, order: m.order ?? 0 })),
    published: product.published,
    isNew: product.isNew,
    trending: product.trending,
    coupDeCoeur: product.coupDeCoeur,
    sold: product.sold,
    createdAt: product.createdAt,
  }
}

function rebuildVariants(colorNames: string[], sizes: string[], previous: Variant[]): Variant[] {
  const out: Variant[] = []
  for (const color of colorNames) {
    for (const size of sizes) {
      const old = previous.find((v) => v.color === color && v.size === size)
      out.push({ color, size, stock: old?.stock ?? 0 })
    }
  }
  return out
}

export function ProductForm({
  product,
  categories,
  onClose,
  onSaved,
}: {
  product: Product | null
  categories: Category[]
  onClose: () => void
  onSaved: (product: Product) => void
}) {
  const [form, setForm] = useState<Draft>(() => draftFromProduct(product))
  const audienceCategories = categories.filter((c) => c.group === 'audience')
  const catalogCategories = categories.filter((c) => c.group !== 'audience')
  const sizeChoices = form.sizeType === 'unique' ? [UNIQUE_SIZE] : form.sizeType === 'pointure' ? SHOE_SIZES : CLOTHING_SIZES

  const colorNames = useMemo(() => form.colors.map((c) => c.name.trim()).filter(Boolean), [form.colors])
  const effectiveSizes = form.sizeType === 'unique' ? [UNIQUE_SIZE] : form.sizes
  const stockPreview = useMemo(() => {
    const temp: Product = {
      id: form.id || 'draft',
      ref: form.ref || 'DRAFT',
      name: form.name || 'Brouillon',
      description: '',
      details: [],
      price: form.price || 0,
      salePrice: null,
      categories: form.categories,
      audience: form.audience,
      images: form.images,
      colors: form.colors.map((c) => ({ name: c.name, hex: c.hex, images: c.images })),
      sizeType: form.sizeType,
      variants: rebuildVariants(colorNames, effectiveSizes, form.variants),
      published: true,
      isNew: false,
      trending: false,
      coupDeCoeur: false,
      sold: 0,
      createdAt: form.createdAt,
    }
    return totalStock(temp)
  }, [colorNames, effectiveSizes, form])

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setForm((f) => ({ ...f, [key]: value }))
  const toggleIn = (key: 'categories' | 'audience', slug: string) =>
    set(key, form[key].includes(slug) ? form[key].filter((s) => s !== slug) : [...form[key], slug])

  const changeSizeType = (sizeType: SizeType) => {
    const sizes = sizesFor(sizeType)
    const variants = rebuildVariants(colorNames, sizes, form.variants)
    setForm((f) => ({ ...f, sizeType, sizes, variants }))
  }

  const toggleSize = (size: string) => {
    if (form.sizeType === 'unique') return
    const sizes = form.sizes.includes(size) ? form.sizes.filter((s) => s !== size) : [...form.sizes, size]
    const variants = rebuildVariants(colorNames, sizes, form.variants)
    setForm((f) => ({ ...f, sizes, variants }))
  }

  const updateColor = (index: number, patch: Partial<ColorDraft>) => {
    const colors = form.colors.map((c, i) => (i === index ? { ...c, ...patch } : c))
    const variants = rebuildVariants(colors.map((c) => c.name.trim()).filter(Boolean), effectiveSizes, form.variants)
    setForm((f) => ({ ...f, colors, variants }))
  }

  const save = () => {
    const name = form.name.trim()
    const ref = form.ref.trim().toUpperCase()
    const colors: ProductColor[] = form.colors
      .map((c) => ({ name: c.name.trim(), hex: c.hex, images: c.images.filter(Boolean) }))
      .filter((c) => c.name)
    const sizes = form.sizeType === 'unique' ? [UNIQUE_SIZE] : form.sizes
    const variants = rebuildVariants(colors.map((c) => c.name), sizes, form.variants)

    if (!name || !ref) return toast.error('Le nom et la référence sont obligatoires.')
    if (!(form.price > 0)) return toast.error('Le prix doit être supérieur à zéro.')
    if (!form.images.length && !colors.some((c) => (c.images?.length ?? 0) > 0)) return toast.error('Ajoutez au moins une photo produit ou une photo par couleur.')
    if (!colors.length) return toast.error('Ajoutez au moins une couleur.')
    if (!sizes.length) return toast.error('Sélectionnez au moins une taille ou pointure.')
    if (form.salePrice !== '' && !(Number(form.salePrice) > 0)) return toast.error('Le prix promo doit être supérieur à zéro.')

    const product: Product = {
      id: form.id || uid('p'),
      ref,
      name,
      description: form.description.trim(),
      details: form.detailsText.split('\n').map((d) => d.trim()).filter(Boolean),
      price: Math.round(form.price),
      salePrice: form.salePrice === '' ? null : Math.round(Number(form.salePrice)),
      categories: form.categories,
      audience: form.audience,
      mannequin: form.mannequin.filter((m) => m.section && m.slot),
      images: form.images,
      videos: form.videosText.split('\n').map((v) => v.trim()).filter(Boolean),
      colors,
      sizeType: form.sizeType,
      variants,
      published: form.published,
      isNew: form.isNew,
      trending: form.trending,
      coupDeCoeur: form.coupDeCoeur,
      sold: Math.max(0, Math.floor(form.sold || 0)),
      createdAt: form.createdAt || new Date().toISOString(),
    }
    onSaved(product)
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 md:grid-cols-2">
        <AdminField id="pf-name" title="Nom de l'article">
          <TextInput id="pf-name" value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="Ex. Robe satin Éclat" />
        </AdminField>
        <AdminField id="pf-ref" title="Référence" hint="Unique, ex. VST-RB-001">
          <TextInput id="pf-ref" value={form.ref} onChange={(e) => set('ref', e.target.value)} placeholder="VST-XXX-000" />
        </AdminField>
      </div>

      <AdminField id="pf-desc" title="Description">
        <TextArea id="pf-desc" value={form.description} onChange={(e) => set('description', e.target.value)} placeholder="Décrivez la coupe, les matières, l'occasion…" />
      </AdminField>

      <AdminField id="pf-details" title="Points forts / détails" hint="Un par ligne">
        <TextArea id="pf-details" value={form.detailsText} onChange={(e) => set('detailsText', e.target.value)} placeholder={'Satin premium\nFermeture invisible\nLavage à 30°C'} />
      </AdminField>

      <div className="grid gap-4 md:grid-cols-3">
        <AdminField id="pf-price" title="Prix (FCFA)">
          <TextInput id="pf-price" type="number" min={0} value={form.price || ''} onChange={(e) => set('price', Number(e.target.value))} />
        </AdminField>
        <AdminField id="pf-sale" title="Prix promo (FCFA)" hint="Laisser vide si aucun">
          <TextInput id="pf-sale" type="number" min={0} value={form.salePrice} onChange={(e) => set('salePrice', e.target.value)} />
        </AdminField>
        <AdminField id="pf-sold" title="Vendus (historique)">
          <TextInput id="pf-sold" type="number" min={0} value={form.sold} onChange={(e) => set('sold', Number(e.target.value))} />
        </AdminField>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-border bg-muted/40 p-4">
          <h3 className="mb-3 text-base">Catégories boutique</h3>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {catalogCategories.map((c) => (
              <Checkbox key={c.slug} checked={form.categories.includes(c.slug)} onChange={() => toggleIn('categories', c.slug)} label={c.name} />
            ))}
          </div>
          <h3 className="mb-3 mt-5 text-base">Public</h3>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {audienceCategories.map((c) => (
              <Checkbox key={c.slug} checked={form.audience.includes(c.slug)} onChange={() => toggleIn('audience', c.slug)} label={c.name} />
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-border bg-muted/40 p-4">
          <h3 className="mb-3 text-base">Type d'article</h3>
          <div className="grid gap-4">
            <AdminField id="pf-type" title="Type de taille">
              <select id="pf-type" value={form.sizeType} onChange={(e) => changeSizeType(e.target.value as SizeType)} className={cn(field, 'h-11')}>
                <option value="vetement">Vêtement (XS–XXL)</option>
                <option value="pointure">Chaussure (pointures 36–45)</option>
                <option value="unique">Taille unique</option>
              </select>
            </AdminField>
            {form.sizeType !== 'unique' ? (
              <div className="flex flex-col gap-2">
                <p className="text-sm font-semibold">Tailles / pointures proposées</p>
                <div className="flex flex-wrap gap-2">
                  {sizeChoices.map((s) => {
                    const active = form.sizes.includes(s)
                    return (
                      <button key={s} type="button" onClick={() => toggleSize(s)} aria-pressed={active} className={cn(btn.sm, active ? 'border-primary bg-primary text-primary-foreground' : '')}>
                        {s}
                      </button>
                    )
                  })}
                </div>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">Cet article sera vendu en taille unique.</p>
            )}
          </div>
        </section>
      </div>

      <section className="rounded-2xl border border-border bg-muted/40 p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base">Photos produit</h3>
            <p className="text-xs text-muted-foreground">Importez depuis la galerie de votre téléphone ou ordinateur. La première photo est la principale.</p>
          </div>
          <span className="rounded-full bg-background px-3 py-1 text-xs font-bold text-primary">{form.images.length} photo(s)</span>
        </div>
        <ImageUpload images={form.images} onChange={(images) => set('images', images)} hint="Astuce : photographiez chaque couleur séparément pour un essayage plus fidèle." />
        <div className="mt-4">
          <label htmlFor="pf-videos" className="text-xs font-semibold text-muted-foreground">Vidéos produit (optionnel)</label>
          <TextArea
            id="pf-videos"
            className="mt-1.5"
            value={form.videosText}
            onChange={(e) => set('videosText', e.target.value)}
            placeholder={'Une URL vidéo (mp4) par ligne, ex. :\nhttps://.../video.mp4'}
          />
          <p className="mt-1 text-xs text-muted-foreground">La première vidéo est affichée dans l'onglet « Vidéo » de la fiche produit.</p>
        </div>
      </section>

      <section className="rounded-2xl border border-border bg-muted/40 p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base">Couleurs et stock</h3>
            <p className="text-xs text-muted-foreground">Les couleurs sans stock sont masquées côté client. Ajoutez des photos par couleur pour le changement de couleur sur les mannequins.</p>
          </div>
          <span className="rounded-full bg-background px-3 py-1 text-xs font-bold text-primary">Stock total : {stockPreview}</span>
        </div>

        <div className="flex flex-col gap-4">
          {form.colors.map((color, index) => (
            <div key={index} className="rounded-2xl border border-border bg-background p-4">
              <div className="grid gap-3 md:grid-cols-[1fr_140px_auto]">
                <AdminField id={`color-name-${index}`} title="Nom de la couleur">
                  <TextInput id={`color-name-${index}`} value={color.name} onChange={(e) => updateColor(index, { name: e.target.value })} placeholder="Ex. Fuchsia" />
                </AdminField>
                <AdminField id={`color-hex-${index}`} title="Teinte">
                  <div className="flex items-center gap-2">
                    <input id={`color-hex-${index}`} type="color" value={color.hex} onChange={(e) => updateColor(index, { hex: e.target.value })} className="size-11 cursor-pointer rounded-xl border border-border bg-background p-1" />
                    <TextInput value={color.hex} onChange={(e) => updateColor(index, { hex: e.target.value })} className="font-mono" />
                  </div>
                </AdminField>
                <div className="flex items-end">
                  <button
                    type="button"
                    onClick={() => {
                      const colors = form.colors.filter((_, i) => i !== index)
                      const variants = rebuildVariants(colors.map((c) => c.name.trim()).filter(Boolean), effectiveSizes, form.variants)
                      setForm((f) => ({ ...f, colors: colors.length ? colors : [{ name: '', hex: '#F72585', images: [] }], variants }))
                    }}
                    disabled={form.colors.length <= 1}
                    className={cn(btn.danger, 'h-11')}
                    aria-label="Supprimer cette couleur"
                  >
                    <Trash2 aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="mt-4 grid gap-4 lg:grid-cols-[220px_1fr]">
                <div className="flex flex-col gap-1.5">
                  <span className={label}>Photo(s) de cette couleur</span>
                  <ImageUpload compact images={color.images ?? []} onChange={(images) => updateColor(index, { images })} hint="Pour l'essayage virtuel, importez la photo du produit PORTÉ sur mannequin/modèle pour chaque couleur." />
                </div>
                <div className="flex flex-col gap-2">
                  <span className={label}>Stock par taille / pointure</span>
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-7">
                    {effectiveSizes.map((size) => {
                      const variant = rebuildVariants([color.name], [size], form.variants).find((v) => v.size === size)
                      const stock = variant?.stock ?? form.variants.find((v) => v.color === color.name && v.size === size)?.stock ?? 0
                      return (
                        <label key={size} className="flex flex-col gap-1 rounded-xl border border-border bg-muted/40 px-2 py-1.5 text-center">
                          <span className="text-[11px] font-bold uppercase text-muted-foreground">{size}</span>
                          <input
                            type="number"
                            min={0}
                            value={stock}
                            onChange={(e) => {
                              const value = Math.max(0, Math.floor(Number(e.target.value) || 0))
                              const variants = form.variants.some((v) => v.color === color.name && v.size === size)
                                ? form.variants.map((v) => (v.color === color.name && v.size === size ? { ...v, stock: value } : v))
                                : [...form.variants, { color: color.name, size, stock: value }]
                              set('variants', variants)
                            }}
                            className="h-9 w-full rounded-lg border border-input bg-background text-center text-sm font-bold outline-none focus:border-primary"
                            aria-label={`Stock ${color.name || 'couleur'} taille ${size}`}
                          />
                        </label>
                      )
                    })}
                  </div>
                </div>
              </div>
            </div>
          ))}
          <button
            type="button"
            onClick={() => setForm((f) => ({ ...f, colors: [...f.colors, { name: '', hex: '#87CEFA', images: [] }] }))}
            className={cn(btn.outline, 'w-fit')}
          >
            <Plus aria-hidden="true" /> Ajouter une couleur
          </button>
        </div>
      </section>

      <section className="rounded-2xl border border-border bg-muted/40 p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base">Présentation sur les mannequins</h3>
            <p className="text-xs text-muted-foreground">Choisissez où cet article peut apparaître. L'ordre petit = plus visible en premier.</p>
          </div>
          <button type="button" onClick={() => setForm((f) => ({ ...f, mannequin: [...f.mannequin, { section: 'femmes', slot: 'top', order: f.mannequin.length + 1 }] }))} className={cn(btn.outline, 'h-9')}>
            <Plus aria-hidden="true" /> Ajouter un emplacement
          </button>
        </div>
        {form.mannequin.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border bg-background p-4 text-sm text-muted-foreground">Aucun emplacement : ce produit n'apparaîtra pas sur les mannequins de l'accueil.</p>
        ) : (
          <div className="flex flex-col gap-2">
            {form.mannequin.map((m, i) => (
              <div key={i} className="grid grid-cols-2 gap-2 rounded-xl border border-border bg-background p-2 sm:grid-cols-[1fr_1fr_100px_auto]">
                <select value={m.section} onChange={(e) => setForm((f) => ({ ...f, mannequin: f.mannequin.map((x, xi) => (xi === i ? { ...x, section: e.target.value as MannequinSection } : x)) }))} className={cn(field, 'h-10')} aria-label="Section mannequin">
                  {SECTION_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
                <select value={m.slot} onChange={(e) => setForm((f) => ({ ...f, mannequin: f.mannequin.map((x, xi) => (xi === i ? { ...x, slot: e.target.value as MannequinSlot } : x)) }))} className={cn(field, 'h-10')} aria-label="Emplacement">
                  {SLOT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
                <input type="number" min={0} value={m.order} onChange={(e) => setForm((f) => ({ ...f, mannequin: f.mannequin.map((x, xi) => (xi === i ? { ...x, order: Number(e.target.value) || 0 } : x)) }))} className={cn(field, 'h-10')} aria-label="Ordre" />
                <button type="button" onClick={() => setForm((f) => ({ ...f, mannequin: f.mannequin.filter((_, xi) => xi !== i) }))} className={cn(btn.iconSm, 'size-10')} aria-label="Retirer l'emplacement">
                  <Trash2 aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="grid gap-3 rounded-2xl border border-border bg-muted/40 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <Checkbox checked={form.published} onChange={(v) => set('published', v)} label="Publié dans la boutique" />
        <Checkbox checked={form.isNew} onChange={(v) => set('isNew', v)} label="Nouveauté" />
        <Checkbox checked={form.trending} onChange={(v) => set('trending', v)} label="Tendance" />
        <Checkbox checked={form.coupDeCoeur} onChange={(v) => set('coupDeCoeur', v)} label="Coup de cœur" />
      </section>

      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-4">
        <button type="button" onClick={onClose} className={btn.outline}>Annuler</button>
        <PrimaryButton type="button" onClick={save}>{product ? 'Enregistrer les modifications' : 'Publier l’article'}</PrimaryButton>
      </div>
    </div>
  )
}
