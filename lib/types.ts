export type SizeType = 'vetement' | 'pointure' | 'unique'

export type ProductColor = { name: string; hex: string; images?: string[] }

export type Variant = { color: string; size: string; stock: number }

export type MannequinSection = 'hommes' | 'femmes' | 'enfants'

export type MannequinSlot = 'dress' | 'top' | 'bottom' | 'shoes' | 'bag' | 'jewelry' | 'accessory'

export type MannequinPlacement = { section: MannequinSection; slot: MannequinSlot; order?: number }

export type Product = {
  id: string
  ref: string
  name: string
  description: string
  details: string[]
  price: number
  salePrice: number | null
  categories: string[]
  audience: string[]
  mannequin?: MannequinPlacement[]
  images: string[]
  videos?: string[]
  colors: ProductColor[]
  sizeType: SizeType
  variants: Variant[]
  published: boolean
  isNew: boolean
  trending: boolean
  coupDeCoeur: boolean
  sold: number
  createdAt: string
}

export type CategoryGroup = 'audience' | 'vetements' | 'chaussures' | 'accessoires'

export type Category = {
  slug: string
  name: string
  group: CategoryGroup
  image: string
  visible: boolean
}

export type Banner = {
  id: string
  title: string
  subtitle: string
  image: string
  ctaLabel: string
  link: string
  active: boolean
}

export type PromoCode = {
  code: string
  type: 'percent' | 'fixed'
  value: number
  minAmount: number
  active: boolean
  description: string
}

export type Review = {
  id: string
  productId: string
  author: string
  rating: number
  comment: string
  approved: boolean
  createdAt: string
}

export type DeliveryMethod = 'standard' | 'express' | 'retrait'

export type DeliveryOption = { enabled: boolean; price: number; delay: string }

export type PaymentMethod = 'especes' | 'wave' | 'orange' | 'moov'

export type PaymentOption = { enabled: boolean; number: string }

export type Settings = {
  shopName: string
  logo: string
  phone: string
  whatsapp: string
  email: string
  address: string
  description: string
  currency: string
  delivery: Record<DeliveryMethod, DeliveryOption>
  payments: Record<PaymentMethod, PaymentOption>
  zones: string[]
  hours: string
  cgv: string
  privacy: string
  returns: string
  deliveryInfo: string
  socials: { facebook: string; instagram: string; tiktok: string }
  adminEmail: string
  adminPasswordHash: string
}

export type OrderStatus =
  | 'en_attente'
  | 'confirmee'
  | 'en_preparation'
  | 'expediee'
  | 'livree'
  | 'annulee'

export type OrderItem = {
  productId: string
  name: string
  ref: string
  image: string
  color: string
  size: string
  sizeType: SizeType
  qty: number
  unitPrice: number
}

export type CustomerInfo = {
  fullName: string
  phone: string
  email: string
  city: string
  quarter: string
  address: string
  notes: string
}

export type Order = {
  id: string
  createdAt: string
  userId: string | null
  customer: CustomerInfo
  items: OrderItem[]
  subtotal: number
  deliveryMethod: DeliveryMethod
  deliveryFee: number
  discount: number
  promoCode: string | null
  paymentMethod?: PaymentMethod
  total: number
  status: OrderStatus
  history: { status: OrderStatus; date: string }[]
}

export type User = {
  id: string
  fullName: string
  email: string
  phone: string
  city: string
  quarter: string
  address: string
  passwordHash: string
  createdAt: string
}

export type CartItem = {
  key: string
  productId: string
  color: string
  size: string
  qty: number
}

export type Session = { userId: string | null; admin: boolean }

export type State = {
  products: Product[]
  categories: Category[]
  banners: Banner[]
  promos: PromoCode[]
  reviews: Review[]
  settings: Settings
  orders: Order[]
  users: User[]
  cart: CartItem[]
  cartPromo: string | null
  favorites: string[]
  session: Session
}
