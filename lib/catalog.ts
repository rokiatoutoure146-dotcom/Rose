import type {
  Category,
  CategoryGroup,
  DeliveryMethod,
  OrderStatus,
  PaymentMethod,
  Product,
  PromoCode,
  Settings,
  SizeType,
} from './types'

export const CLOTHING_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL']
export const SHOE_SIZES = ['36', '37', '38', '39', '40', '41', '42', '43', '44', '45']
export const UNIQUE_SIZE = 'TU'

export const VETEMENTS = ['robes', 'ensembles', 't-shirts', 'chemises', 'pantalons', 'jupes', 'vestes']
export const ACCESSOIRES = ['sacs', 'bijoux', 'montres', 'accessoires']

export function sizesFor(type: SizeType) {
  if (type === 'vetement') return CLOTHING_SIZES
  if (type === 'pointure') return SHOE_SIZES
  return [UNIQUE_SIZE]
}

export function sizeLabel(type: SizeType) {
  if (type === 'vetement') return 'Taille'
  if (type === 'pointure') return 'Pointure'
  return 'Taille'
}

export function formatPrice(value: number, currency = 'FCFA') {
  return `${new Intl.NumberFormat('fr-FR').format(Math.round(value))} ${currency}`
}

export function formatDate(iso: string, withTime = false) {
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  }).format(new Date(iso))
}

export function effectivePrice(p: Product) {
  return p.salePrice !== null && p.salePrice > 0 && p.salePrice < p.price ? p.salePrice : p.price
}

export function isOnSale(p: Product) {
  return effectivePrice(p) < p.price
}

export function discountPercent(p: Product) {
  if (!isOnSale(p)) return 0
  return Math.round(((p.price - effectivePrice(p)) / p.price) * 100)
}

export function totalStock(p: Product) {
  return p.variants.reduce((sum, v) => sum + v.stock, 0)
}

export function variantStock(p: Product, color: string, size: string) {
  return p.variants.find((v) => v.color === color && v.size === size)?.stock ?? 0
}

export function colorHasStock(p: Product, color: string) {
  return p.variants.some((v) => v.color === color && v.stock > 0)
}

export function productColorImages(p: Product, color: string) {
  const dedicated = p.colors.find((c) => c.name === color)?.images
  if (dedicated?.length) return dedicated
  return p.images.length ? p.images : ['/images/vesta-logo-sm.jpg']
}

export function productColorImage(p: Product, color: string) {
  return productColorImages(p, color)[0] ?? '/images/vesta-logo-sm.jpg'
}

export function colorHasDedicatedImage(p: Product, color: string) {
  return Boolean(p.colors.find((c) => c.name === color)?.images?.length)
}

export function productSizes(p: Product) {
  const set = new Set(p.variants.map((v) => v.size))
  return sizesFor(p.sizeType).filter((s) => set.has(s))
}

export function matchesCategory(p: Product, slug: string) {
  return p.categories.includes(slug) || p.audience.includes(slug)
}

export const GROUP_LABELS: Record<CategoryGroup, string> = {
  audience: 'Univers',
  vetements: 'Vêtements',
  chaussures: 'Chaussures',
  accessoires: 'Accessoires',
}

export const COLLECTION_GROUPS: CategoryGroup[] = ['vetements', 'chaussures', 'accessoires']

export function matchesGroup(p: Product, group: string, categories: Category[]) {
  return categories.some((c) => c.group === group && matchesCategory(p, c.slug))
}

export function normalize(text: string) {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
}

export function matchesSearch(p: Product, query: string, categories: Category[]) {
  const q = normalize(query)
  if (!q) return true
  const catNames = categories
    .filter((c) => matchesCategory(p, c.slug))
    .map((c) => c.name)
    .join(' ')
  const haystack = normalize(`${p.name} ${p.ref} ${catNames} ${p.colors.map((c) => c.name).join(' ')}`)
  return q.split(/\s+/).every((word) => haystack.includes(word))
}

export const ORDER_STATUSES: { value: OrderStatus; label: string }[] = [
  { value: 'en_attente', label: 'En attente' },
  { value: 'confirmee', label: 'Confirmée' },
  { value: 'en_preparation', label: 'En préparation' },
  { value: 'expediee', label: 'Expédiée' },
  { value: 'livree', label: 'Livrée' },
  { value: 'annulee', label: 'Annulée' },
]

export function statusLabel(status: OrderStatus) {
  return ORDER_STATUSES.find((s) => s.value === status)?.label ?? status
}

export function statusClass(status: OrderStatus) {
  switch (status) {
    case 'en_attente':
      return 'bg-accent/30 text-foreground'
    case 'confirmee':
      return 'bg-secondary/10 text-secondary'
    case 'en_preparation':
      return 'bg-soft/50 text-foreground'
    case 'expediee':
      return 'bg-accent/50 text-foreground'
    case 'livree':
      return 'bg-secondary text-secondary-foreground'
    case 'annulee':
      return 'bg-muted text-muted-foreground line-through'
  }
}

export const DELIVERY_LABELS: Record<DeliveryMethod, string> = {
  standard: 'Livraison standard',
  express: 'Livraison express',
  retrait: 'Retrait en boutique',
}

export const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  especes: 'Espèces',
  wave: 'Wave',
  orange: 'Orange Money',
  moov: 'Moov Money',
}

export const PAYMENT_METHODS: PaymentMethod[] = ['especes', 'wave', 'orange', 'moov']

export function enabledPaymentMethods(settings: Settings): PaymentMethod[] {
  return PAYMENT_METHODS.filter((p) => settings.payments?.[p]?.enabled ?? true)
}

export function paymentNumbers(settings: Settings, p: PaymentMethod): string[] {
  const raw = settings.payments?.[p]?.number?.trim()
  if (raw) {
    const list = raw.split(/[\n,;]+/).map((n) => n.trim()).filter(Boolean)
    if (list.length) return list
  }
  return [settings.whatsapp]
}

export function evaluatePromo(code: string | null, subtotal: number, promos: PromoCode[]) {
  if (!code) return { valid: false, discount: 0, message: '' }
  const promo = promos.find((p) => p.code.toUpperCase() === code.toUpperCase())
  if (!promo || !promo.active) return { valid: false, discount: 0, message: 'Ce code promo est invalide ou expiré.' }
  if (subtotal < promo.minAmount)
    return {
      valid: false,
      discount: 0,
      message: `Ce code nécessite un minimum d'achat de ${formatPrice(promo.minAmount)}.`,
    }
  const raw = promo.type === 'percent' ? (subtotal * promo.value) / 100 : promo.value
  const discount = Math.min(Math.round(raw), subtotal)
  return { valid: true, discount, message: promo.description || `Code ${promo.code} appliqué.` }
}

export function generateOrderId(existing: string[]) {
  const d = new Date()
  const stamp = `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`
  let id = ''
  do {
    id = `VST-${stamp}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`
  } while (existing.includes(id))
  return id
}

export function uid(prefix = '') {
  return `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`
}

export async function hashPassword(password: string) {
  const data = new TextEncoder().encode(`vesta:${password}`)
  const digest = await crypto.subtle.digest('SHA-256', data)
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}
