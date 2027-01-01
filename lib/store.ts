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
import { hasSupabase, supabase } from './supabase'
import type {
  Banner,
  Category,
  CustomerInfo,
  DeliveryMethod,
  Order,
  OrderStatus,
  PaymentMethod,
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
    next.settings = { ...serverState.settings, ...(next.settings as Settings) }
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
  if (hasSupabase) void (async () => {
    await restoreAdminSession()
    await refreshFromSupabase()
  })()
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
  persistPatch(patch)
  return { ok: true }
}

/* ---------- Synchronisation Supabase ---------- */

const SYNCED_KEYS = ['products', 'categories', 'banners', 'promos', 'reviews', 'settings'] as const

let syncing = false
let syncTimer: ReturnType<typeof setTimeout> | null = null
let realtimeStarted = false

function scheduleSync() {
  if (syncTimer) clearTimeout(syncTimer)
  syncTimer = setTimeout(() => void refreshFromSupabase(), 400)
}

function startRealtime() {
  if (!supabase || realtimeStarted) return
  realtimeStarted = true
  const channel = supabase.channel('vesta-catalog')
  for (const table of ['products', 'product_variants', 'categories', 'banners', 'promos', 'reviews']) {
    channel.on('postgres_changes', { event: '*', schema: 'public', table }, scheduleSync)
  }
  channel.subscribe()
}

async function restoreAdminSession() {
  if (!supabase) return
  try {
    const { data } = await supabase.auth.getSession()
    const isAdmin = data.session?.user?.app_metadata?.role === 'admin'
    if (isAdmin !== state.session.admin) {
      state = { ...state, session: { ...state.session, admin: isAdmin } }
      listeners.forEach((l) => l())
    }
  } catch {}
}

async function refreshFromSupabase() {
  if (!supabase || syncing) return
  syncing = true
  const isAdmin = state.session.admin
  try {
    const empty = Promise.resolve({ data: null, error: null })
    const [products, variants, categories, banners, promos, reviews, settings, ordersRes, profilesRes] = await Promise.all([
      supabase.from('products').select('*'),
      supabase.from('product_variants').select('*'),
      supabase.from('categories').select('*'),
      supabase.from('banners').select('*').order('position'),
      supabase.from('promos').select('*'),
      supabase.from('reviews').select('*'),
      supabase.from('settings_public').select('*').eq('id', 'main').maybeSingle(),
      isAdmin ? supabase.from('orders').select('*').order('created_at', { ascending: false }) : empty,
      isAdmin ? supabase.from('profiles').select('*') : empty,
    ])
    const failed = [products, variants, categories, banners, promos, reviews, settings, ordersRes, profilesRes].find((r) => r.error)
    if (failed?.error) throw failed.error

    const stockMap = new Map<string, { color: string; size: string; stock: number }[]>()
    for (const v of variants.data ?? []) {
      const list = stockMap.get(v.product_id) ?? []
      list.push({ color: v.color, size: v.size, stock: v.stock })
      stockMap.set(v.product_id, list)
    }

    const remoteProducts = (products.data ?? [])
      .map((row) => {
        const p = { ...row.data, id: row.id, ref: row.ref, name: row.name, published: row.published, createdAt: row.created_at } as Product
        const remote = stockMap.get(p.id)
        if (!remote?.length) return p
        const vs = [...(p.variants ?? [])]
        for (const rv of remote) {
          const idx = vs.findIndex((v) => v.color === rv.color && v.size === rv.size)
          if (idx >= 0) vs[idx] = { ...vs[idx], stock: rv.stock }
          else vs.push({ ...rv })
        }
        return { ...p, variants: vs }
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))

    const patch: Partial<State> = {
      products: remoteProducts,
      categories: (categories.data ?? []).map((row) => row.data as Category),
      banners: (banners.data ?? []).map((row) => row.data as Banner),
      promos: (promos.data ?? []).map((row) => row.data as PromoCode),
      // Les avis non approuvés restent locaux le temps que l'admin modère (B5).
      reviews: [
        ...(reviews.data ?? []).map((row) => row.data as Review),
        ...state.reviews.filter((r) => !r.approved && !(reviews.data ?? []).some((row) => row.id === r.id)),
      ],
      settings: settings.data
        ? {
            ...serverState.settings,
            ...(settings.data as Partial<Settings>),
            adminEmail: state.settings.adminEmail,
            adminPasswordHash: state.settings.adminPasswordHash,
          }
        : state.settings,
      ...(isAdmin
        ? {
            orders: (ordersRes.data ?? []).map((row) => row.data as Order),
            users: (profilesRes.data ?? []).map((row) => row.data as User),
          }
        : {}),
    }
    state = { ...state, ...patch }
    try {
      for (const k of SYNCED_KEYS) localStorage.setItem(PREFIX + k, JSON.stringify(patch[k]))
    } catch {}
    listeners.forEach((l) => l())
    startRealtime()
  } catch (e) {
    console.warn('[vesta] Supabase injoignable, mode local utilisé.', e)
  } finally {
    syncing = false
  }
}

function persistPatch(patch: Partial<State>) {
  if (!supabase || !SYNCED_KEYS.some((k) => k in patch)) return
  const s = state
  void (async () => {
    try {
      const sb = supabase!
      if (patch.products) {
        await sb.from('products').upsert(
          s.products.map((p) => ({ id: p.id, ref: p.ref, name: p.name, published: p.published, created_at: p.createdAt, data: p })),
        )
        const variants = s.products.flatMap((p) =>
          p.variants.map((v) => ({ product_id: p.id, color: v.color, size: v.size, stock: v.stock })),
        )
        if (variants.length) await sb.from('product_variants').upsert(variants)
        const ids = s.products.map((p) => p.id)
        if (ids.length) await sb.from('products').delete().not('id', 'in', `(${ids.join(',')})`)
      }
      if (patch.categories) {
        await sb.from('categories').upsert(
          s.categories.map((c) => ({ slug: c.slug, name: c.name, grp: c.group, visible: c.visible, data: c })),
        )
        const slugs = s.categories.map((c) => c.slug)
        if (slugs.length) await sb.from('categories').delete().not('slug', 'in', `(${slugs.join(',')})`)
      }
      if (patch.banners) {
        await sb.from('banners').upsert(s.banners.map((b, i) => ({ id: b.id, position: i, active: b.active, data: b })))
        const ids = s.banners.map((b) => b.id)
        if (ids.length) await sb.from('banners').delete().not('id', 'in', `(${ids.join(',')})`)
      }
      if (patch.promos) {
        await sb.from('promos').upsert(s.promos.map((p) => ({ code: p.code.toUpperCase(), active: p.active, data: p })))
        const codes = s.promos.map((p) => p.code.toUpperCase())
        if (codes.length) await sb.from('promos').delete().not('code', 'in', `(${codes.join(',')})`)
      }
      if (patch.reviews) {
        await sb.from('reviews').upsert(
          s.reviews.map((r) => ({ id: r.id, product_id: r.productId, approved: r.approved, created_at: r.createdAt, data: r })),
        )
        const ids = s.reviews.map((r) => r.id)
        if (ids.length) await sb.from('reviews').delete().not('id', 'in', `(${ids.join(',')})`)
      }
      if (patch.settings) {
        await sb.from('settings').upsert({ id: 'main', data: s.settings })
      }
    } catch (e) {
      console.warn('[vesta] Écriture Supabase refusée ou impossible.', e)
    }
  })()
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

export async function placeOrder(customer: CustomerInfo, method: DeliveryMethod, payment: PaymentMethod = 'especes'): Promise<Result & { orderId?: string }> {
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
    paymentMethod: payment,
    total: Math.max(0, subtotal + fee - (promo.valid ? promo.discount : 0)),
    status: 'en_attente',
    history: [{ status: 'en_attente', date: now }],
  }
  if (supabase) {
    const { data, error } = await supabase.rpc('place_order', { p_order: order })
    if (error) return { ok: false, message: "La commande n'a pas pu être enregistrée. Vérifiez votre connexion et réessayez." }
    const res = data as { ok: boolean; orderId?: string; message?: string } | null
    if (!res?.ok) return { ok: false, message: res?.message ?? 'Commande refusée.' }
    const products = adjustStock(s.products, order, -1)
    commit({ orders: [order, ...s.orders], products, cart: [], cartPromo: null })
    void refreshFromSupabase()
    return { ok: true, orderId: res.orderId ?? order.id }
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

export async function updateOrderStatus(orderId: string, status: OrderStatus): Promise<Result> {
  const s = getState()
  const order = s.orders.find((o) => o.id === orderId)
  if (!order) return { ok: false, message: 'Commande introuvable.' }
  if (order.status === status) return { ok: true }
  if (supabase && s.session.admin) {
    const { data, error } = await supabase.rpc('update_order_status', { p_order_id: orderId, p_status: status })
    if (!error) {
      const res = data as { ok: boolean; message?: string } | null
      if (res?.ok) {
        void refreshFromSupabase()
        return { ok: true }
      }
      if (res && !res.ok) return { ok: false, message: res.message ?? 'Action refusée.' }
    }
  }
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
  if (supabase) {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    if (error || data.user?.app_metadata?.role !== 'admin')
      return { ok: false, message: 'Identifiants administrateur incorrects.' }
    const s = getState()
    commit({ session: { ...s.session, admin: true } })
    void refreshFromSupabase()
    return { ok: true }
  }
  const s = getState()
  if (normalize(email) !== normalize(s.settings.adminEmail) || (await hashPassword(password)) !== s.settings.adminPasswordHash)
    return { ok: false, message: 'Identifiants administrateur incorrects.' }
  return commit({ session: { ...s.session, admin: true } })
}

export function logoutAdmin() {
  const s = getState()
  if (supabase) void supabase.auth.signOut()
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
