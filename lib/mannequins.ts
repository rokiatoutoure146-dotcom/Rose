import { totalStock } from './catalog'
import type { MannequinSection, MannequinSlot, Product } from './types'

export type MannequinWearable = {
  product: Product
  slot: MannequinSlot
}

export type MannequinLook = {
  id: string
  section: MannequinSection
  title: string
  subtitle: string
  wearables: MannequinWearable[]
}

export type MannequinSectionData = {
  id: MannequinSection
  title: string
  subtitle: string
  looks: MannequinLook[]
}

const SECTION_META: Record<MannequinSection, { title: string; subtitle: string }> = {
  hommes: {
    title: 'Mannequins Hommes',
    subtitle: 'Lin, denim, bazin et pièces masculines disponibles à la boutique.',
  },
  femmes: {
    title: 'Mannequins Femmes',
    subtitle: 'Robes, ensembles, sacs, bijoux et silhouettes affirmées.',
  },
  enfants: {
    title: 'Mannequins Enfants',
    subtitle: 'Ensembles et accessoires pensés pour les plus jeunes.',
  },
}

const SLOT_ORDER: MannequinSlot[] = ['dress', 'top', 'bottom', 'shoes', 'bag', 'jewelry', 'accessory']
const MAX_LOOKS_PER_SECTION = 6

export function buildMannequinSections(products: Product[]): MannequinSectionData[] {
  const bySection = new Map<MannequinSection, Map<MannequinSlot, { product: Product; order: number }[]>>()

  for (const product of products) {
    if (!product.published || totalStock(product) === 0 || !product.mannequin?.length) continue
    for (const placement of product.mannequin) {
      const slots = bySection.get(placement.section) ?? new Map<MannequinSlot, { product: Product; order: number }[]>()
      const list = slots.get(placement.slot) ?? []
      list.push({ product, order: placement.order ?? 0 })
      slots.set(placement.slot, list)
      bySection.set(placement.section, slots)
    }
  }

  return (Object.keys(SECTION_META) as MannequinSection[]).map((section) => {
    const slots = bySection.get(section) ?? new Map<MannequinSlot, { product: Product; order: number }[]>()
    const grouped = new Map<MannequinSlot, Product[]>()

    for (const slot of SLOT_ORDER) {
      const list = [...(slots.get(slot) ?? [])].sort((a, b) => a.order - b.order || b.product.sold - a.product.sold || b.product.createdAt.localeCompare(a.product.createdAt))
      if (list.length) grouped.set(slot, list.map((item) => item.product))
    }

    const max = Math.min(Math.max(...[...grouped.values()].map((list) => list.length), 0), MAX_LOOKS_PER_SECTION)
    const looks: MannequinLook[] = []

    for (let i = 0; i < max; i++) {
      const wearables: MannequinWearable[] = []
      for (const slot of SLOT_ORDER) {
        const product = grouped.get(slot)?.[i]
        if (product) wearables.push({ product, slot })
      }
      if (!wearables.length) continue
      looks.push({
        id: `${section}-look-${i + 1}`,
        section,
        title: `${SECTION_META[section].title} · Look ${i + 1}`,
        subtitle: wearables.map((w) => w.product.name).slice(0, 3).join(' · '),
        wearables,
      })
    }

    return { id: section, ...SECTION_META[section], looks }
  })
}
