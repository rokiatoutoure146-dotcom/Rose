'use client'

import { useSyncExternalStore } from 'react'
import {
  effectivePrice,
  evaluatePromo,
  generateOrderId,
  hashPassword,
  normalize,
  uid,
  variantStock,
} from './catalog'
import { createSeedState } from './seed'
import type {
  Banner,
  Category,
  CustomerInfo,
  DeliveryMethod,
  Order,
  OrderStatus,
  Product,
  PromoCode,
  Review,
  Settings,
  State,
  User,
} from './types'

const PREFIX = 'vesta:'
const VERSION = '1'
const KEYS: (keyof State)[] = [
  'products',
  'categories',
  'banners',
  'promos',
  'reviews',
  'settings',
  'orders',
  'users',
  'cart',
  'cartPromo',
  'favorites',
  'session',
]

const serverState = createSeedState()
let state: State = serverState
let loaded = false
const listeners = new Set<() => void>()

export type Result = { ok: true; message?: string } | { ok: false; message: string }

function load() {
  if (loaded || typeof window === 'undefined') return
  loaded = true
  try {
    if (localStorage.getItem(`${PREFIX}version`) !== VERSION) {
      KEYS.forEach((k) => localStorage.setItem(PREFIX + k, JSON.stringify(state[k])))
      localStorage.setItem(`${PREFIX}version`, VERSION)
      return
    }
    const next = { ...state }
    for (const k of KEYS) {
      const raw = localStorage.getItem(PREFIX + k)
      if (raw !== null) (next as Record<string, unknown>)[k] = JSON.parse(raw)
    }
    const seedById = new Map(serverState.products.map((p) => [p.id, p]))
    next.products = next.products.map((p) => {
      const seed = seedById.get(p.id)
      if (!seed) return p
      return {
        ...p,
        mannequin: p.mannequin ?? seed.mannequin ?? [],
        variants:
          p.id === 'p16' && p.variants.every((v) => v.stock === 0)
            ? seed.variants.map((v) => ({ ...v }))
            : p.variants,
        colors: p.colors.map((c) => {
          const seedImages = seed.colors.find((sc) => sc.name === c.name)?.images
          let images = c.images ?? seedImages
          if (
            p.id === 'p16' &&
            c.name === 'Bleu ciel' &&
            (!images || (images.length === 1 && images[0] === '/images/products/ensemble-enfant-garcon.jpg'))
          ) {
            images = seedImages
          }
          return { ...c, images }
        }),
      }
    })
    state = next
  } catch {
    // Corrupted or unavailable storage: keep the demo data in memory.
  }
  window.addEventListener('storage', (e) => {
    if (!e.key?.startsWith(PREFIX) || e.newValue === null) return
    const key = e.key.slice(PREFIX.length) as keyof State
    if (!KEYS.includes(key)) return
    try {
      state = { ...state, [key]: JSON.parse(e.newValue) }
      listeners.forEach((l) => l())
    } catch {}
  })
}

function commit(patch: Partial<State>): Result {
  const previous = state
  state = { ...state, ...patch }
  try {
    for (const k of Object.keys(patch) as (keyof State)[]) {
      localStorage.setItem(PREFIX + k, JSON.stringify(state[k]))
    }
  } catch {
    state = previous
    for (const k of Object.keys(patch) as (keyof State)[]) {
      try {
        localStorage.setItem(PREFIX + k, JSON.stringify(previous[k]))
      } catch {}
    }
    return {
      ok: false,
      message: "L'espace de stockage de cet appareil est plein. Supprimez des images ou des produits puis réessayez.",
    }
  }
  listeners.forEach((l) => l())
  return { ok: true }
}

function subscribe(listener: () => void) {
  load()
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function getSnapshot() {
  load()
  return state
}

export function getState() {
  load()
  return state
}

export function useVesta(): State {
  return useSyncExternalStore(subscribe, getSnapshot, () => serverState)
}

const noop = () => () => {}
export function useHydrated() {
  return useSyncExternalStore(
    noop,
    () => true,
    () => false,
  )
}

/* ---------- Favoris ---------- */

export function toggleFavorite(productId: string): boolean {
  const s = getState()
  const has = s.favorites.includes(productId)
  commit({ favorites: has ? s.favorites.filter((id) => id !== productId) : [...s.favorites, productId] })
  return !has
}

/* ---------- Panier ---------- */

const cartKey = (productId: string, color: string, size: string) => `${productId}|${color}|${size}`

export function addToCart(productId: string, color: string, size: string, qty: number): Result {
  const s = getState()
  const product = s.products.find((p) => p.id === productId)
  if (!product) return { ok: false, message: 'Produit introuvable.' }
  const stock = variantStock(product, color, size)
  if (stock <= 0) return { ok: false, message: 'Cette variante est en rupture de stock.' }
  const key = cartKey(productId, color, size)
  const existing = s.cart.find((i) => i.key === key)
  const wanted = (existing?.qty ?? 0) + qty
  if (wanted > stock) {
    return { ok: false, message: `Stock insuffisant : ${stock} article(s) disponible(s) pour cette variante.` }
  }
  const cart = existing
    ? s.cart.map((i) => (i.key === key ? { ...i, qty: wanted } : i))
    : [...s.cart, { key, productId, color, size, qty }]
  return commit({ cart })
}

export function setCartQty(key: string, qty: number): Result {
  const s = getState()
  const line = s.cart.find((i) => i.key === key)
  if (!line) return { ok: false, message: 'Article introuvable.' }
  if (qty <= 0) return commit({ cart: s.cart.filter((i) => i.key !== key) })
  const product = s.products.find((p) => p.id === line.productId)
  const stock = product ? variantStock(product, line.color, line.size) : 0
  if (qty > stock) return { ok: false, message: `Seulement ${stock} article(s) disponible(s).` }
  return commit({ cart: s.cart.map((i) => (i.key === key ? { ...i, qty } : i)) })
}

export function changeCartVariant(key: string, color: string, size: string): Result {
  const s = getState()
  const line = s.cart.find((i) => i.key === key)
  if (!line) return { ok: false, message: 'Article introuvable.' }
  const product = s.products.find((p) => p.id === line.productId)
  if (!product) return { ok: false, message: 'Produit introuvable.' }
  const stock = variantStock(product, color, size)
  if (stock <= 0) return { ok: false, message: 'Cette variante est indisponible.' }
  const newKey = cartKey(line.productId, color, size)
  const others = s.cart.filter((i) => i.key !== key)
  const merge = others.find((i) => i.key === newKey)
  const qty = Math.min(stock, line.qty + (merge?.qty ?? 0))
  const updated = { ...line, key: newKey, color, size, qty }
  const cart = merge
    ? others.map((i) => (i.key === newKey ? updated : i))
    : s.cart.map((i) => (i.key === key ? updated : i))
  return commit({ cart })
}

export function removeFromCart(key: string) {
  const s = getState()
  return commit({ cart: s.cart.filter((i) => i.key !== key) })
}

export function setCartPromo(code: string | null) {
  return commit({ cartPromo: code ? code.toUpperCase() : null })
}

export function cartLines(s: State) {
  return s.cart
    .map((item) => {
      const product = s.products.find((p) => p.id === item.productId)
      if (!product) return null
      const unitPrice = effectivePrice(product)
      return { item, product, unitPrice, lineTotal: unitPrice * item.qty, stock: variantStock(product, item.color, item.size) }
    })
    .filter((l): l is NonNullable<typeof l> => l !== null)
}

export function cartCount(s: State) {
  return s.cart.reduce((sum, i) => sum + i.qty, 0)
}

/* ---------- Commandes ---------- */

export function placeOrder(customer: CustomerInfo, method: DeliveryMethod): Result & { orderId?: string } {
  const s = getState()
  const lines = cartLines(s)
  if (lines.length === 0) return { ok: false, message: 'Votre panier est vide.' }
  for (const l of lines) {
    if (!l.product.published) return { ok: false, message: `${l.product.name} n'est plus disponible.` }
    if (l.item.qty > l.stock)
      return { ok: false, message: `Stock insuffisant pour ${l.product.name} (${l.stock} disponible(s)).` }
  }
  const option = s.settings.delivery[method]
  if (!option?.enabled) return { ok: false, message: 'Ce mode de livraison est indisponible.' }
  const subtotal = lines.reduce((sum, l) => sum + l.lineTotal, 0)
  const promo = evaluatePromo(s.cartPromo, subtotal, s.promos)
  const fee = method === 'retrait' ? 0 : option.price
  const now = new Date().toISOString()
  const order: Order = {
    id: generateOrderId(s.orders.map((o) => o.id)),
    createdAt: now,
    userId: s.session.userId,
    customer,
    items: lines.map((l) => ({
      productId: l.product.id,
      name: l.product.name,
      ref: l.product.ref,
      image: l.product.images[0] ?? '',
      color: l.item.color,
      size: l.item.size,
      sizeType: l.product.sizeType,
      qty: l.item.qty,
      unitPrice: l.unitPrice,
    })),
    subtotal,
    deliveryMethod: method,
    deliveryFee: fee,
    discount: promo.valid ? promo.discount : 0,
    promoCode: promo.valid ? s.cartPromo : null,
    total: Math.max(0, subtotal + fee - (promo.valid ? promo.discount : 0)),
    status: 'en_attente',
    history: [{ status: 'en_attente', date: now }],
  }
  const products = adjustStock(s.products, order, -1)
  const res = commit({ orders: [order, ...s.orders], products, cart: [], cartPromo: null })
  return res.ok ? { ok: true, orderId: order.id } : res
}

function adjustStock(products: Product[], order: Order, direction: 1 | -1) {
  return products.map((p) => {
    const items = order.items.filter((i) => i.productId === p.id)
    if (items.length === 0) return p
    const qtyTotal = items.reduce((s, i) => s + i.qty, 0)
    return {
      ...p,
      sold: Math.max(0, p.sold - direction * qtyTotal),
      variants: p.variants.map((v) => {
        const match = items.find((i) => i.color === v.color && i.size === v.size)
        return match ? { ...v, stock: Math.max(0, v.stock + direction * match.qty) } : v
      }),
    }
  })
}

export function updateOrderStatus(orderId: string, status: OrderStatus): Result {
  const s = getState()
  const order = s.orders.find((o) => o.id === orderId)
  if (!order) return { ok: false, message: 'Commande introuvable.' }
  if (order.status === status) return { ok: true }
  let products = s.products
  if (status === 'annulee' && order.status !== 'annulee') products = adjustStock(products, order, 1)
  if (order.status === 'annulee' && status !== 'annulee') products = adjustStock(products, order, -1)
  const updated: Order = { ...order, status, history: [...order.history, { status, date: new Date().toISOString() }] }
  return commit({ orders: s.orders.map((o) => (o.id === orderId ? updated : o)), products })
}

/* ---------- Comptes clients ---------- */

export async function registerUser(data: Omit<User, 'id' | 'passwordHash' | 'createdAt'> & { password: string }): Promise<Result> {
  const s = getState()
  const email = normalize(data.email)
  if (s.users.some((u) => normalize(u.email) === email))
    return { ok: false, message: 'Un compte existe déjà avec cette adresse e-mail.' }
  const { password, ...rest } = data
  const user: User = {
    ...rest,
    email: email,
    id: uid('u'),
    passwordHash: await hashPassword(password),
    createdAt: new Date().toISOString(),
  }
  return commit({ users: [...s.users, user], session: { ...s.session, userId: user.id } })
}

export async function loginUser(email: string, password: string): Promise<Result> {
  const s = getState()
  const user = s.users.find((u) => normalize(u.email) === normalize(email))
  if (!user || user.passwordHash !== (await hashPassword(password)))
    return { ok: false, message: 'Adresse e-mail ou mot de passe incorrect.' }
  return commit({ session: { ...s.session, userId: user.id } })
}

export function logoutUser() {
  const s = getState()
  return commit({ session: { ...s.session, userId: null } })
}

export function userExists(email: string) {
  return getState().users.some((u) => normalize(u.email) === normalize(email))
}

export async function resetPassword(email: string, password: string): Promise<Result> {
  const s = getState()
  const user = s.users.find((u) => normalize(u.email) === normalize(email))
  if (!user) return { ok: false, message: 'Aucun compte associé à cette adresse.' }
  const passwordHash = await hashPassword(password)
  return commit({ users: s.users.map((u) => (u.id === user.id ? { ...u, passwordHash } : u)) })
}

export function updateProfile(userId: string, data: Partial<Omit<User, 'id' | 'passwordHash' | 'createdAt'>>) {
  const s = getState()
  return commit({ users: s.users.map((u) => (u.id === userId ? { ...u, ...data } : u)) })
}

/* ---------- Administration ---------- */

export async function loginAdmin(email: string, password: string): Promise<Result> {
  const s = getState()
  if (normalize(email) !== normalize(s.settings.adminEmail) || (await hashPassword(password)) !== s.settings.adminPasswordHash)
    return { ok: false, message: 'Identifiants administrateur incorrects.' }
  return commit({ session: { ...s.session, admin: true } })
}

export function logoutAdmin() {
  const s = getState()
  return commit({ session: { ...s.session, admin: false } })
}

export async function changeAdminPassword(current: string, next: string): Promise<Result> {
  const s = getState()
  if ((await hashPassword(current)) !== s.settings.adminPasswordHash)
    return { ok: false, message: 'Le mot de passe actuel est incorrect.' }
  return commit({ settings: { ...s.settings, adminPasswordHash: await hashPassword(next) } })
}

export function saveProduct(product: Product): Result {
  const s = getState()
  if (s.products.some((p) => p.id !== product.id && p.ref.toUpperCase() === product.ref.toUpperCase()))
    return { ok: false, message: 'Cette référence est déjà utilisée par un autre produit.' }
  const exists = s.products.some((p) => p.id === product.id)
  return commit({ products: exists ? s.products.map((p) => (p.id === product.id ? product : p)) : [product, ...s.products] })
}

export function deleteProduct(id: string) {
  const s = getState()
  return commit({
    products: s.products.filter((p) => p.id !== id),
    favorites: s.favorites.filter((f) => f !== id),
    cart: s.cart.filter((c) => c.productId !== id),
  })
}

export function patchProduct(id: string, patch: Partial<Product>) {
  const s = getState()
  return commit({ products: s.products.map((p) => (p.id === id ? { ...p, ...patch } : p)) })
}

export function setVariantStock(id: string, color: string, size: string, stock: number) {
  const s = getState()
  return commit({
    products: s.products.map((p) =>
      p.id === id
        ? { ...p, variants: p.variants.map((v) => (v.color === color && v.size === size ? { ...v, stock: Math.max(0, Math.floor(stock)) } : v)) }
        : p,
    ),
  })
}

export function saveCategories(categories: Category[]) {
  return commit({ categories })
}

export function saveBanners(banners: Banner[]) {
  return commit({ banners })
}

export function savePromos(promos: PromoCode[]) {
  return commit({ promos })
}

export function addReview(review: Omit<Review, 'id' | 'approved' | 'createdAt'>) {
  const s = getState()
  return commit({ reviews: [{ ...review, id: uid('r'), approved: false, createdAt: new Date().toISOString() }, ...s.reviews] })
}

export function setReviewApproved(id: string, approved: boolean) {
  const s = getState()
  return commit({ reviews: s.reviews.map((r) => (r.id === id ? { ...r, approved } : r)) })
}

export function deleteReview(id: string) {
  const s = getState()
  return commit({ reviews: s.reviews.filter((r) => r.id !== id) })
}

export function saveSettings(settings: Settings) {
  return commit({ settings })
}

export function resetDemoData() {
  const seed = createSeedState()
  const s = getState()
  return commit({ ...seed, session: { userId: null, admin: s.session.admin } })
}
