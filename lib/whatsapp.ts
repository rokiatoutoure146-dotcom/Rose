import { DELIVERY_LABELS, PAYMENT_LABELS, UNIQUE_SIZE, formatPrice, sizeLabel } from './catalog'
import type { CartItem, CustomerInfo, DeliveryMethod, PaymentMethod, Product } from './types'

export const WHATSAPP_NUMBER = '22373463608'

export function whatsappLink(text: string) {
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`
}

type OrderLine = { item: CartItem; product: Product; unitPrice: number; lineTotal: number; stock: number }

export function buildOrderMessage(input: {
  orderId: string
  customer: CustomerInfo
  lines: OrderLine[]
  subtotal: number
  deliveryFee: number
  discount: number
  promoCode: string | null
  total: number
  method: DeliveryMethod
  payment?: PaymentMethod
}) {
  const { orderId, customer, lines, subtotal, deliveryFee, discount, promoCode, total, method, payment } = input
  const items = lines
    .map((l) => {
      const size = l.item.size === UNIQUE_SIZE ? 'Taille unique' : `${sizeLabel(l.product.sizeType)} ${l.item.size}`
      return `• ${l.product.name} — ${l.item.color} · ${size} · x${l.item.qty} — ${formatPrice(l.lineTotal)}`
    })
    .join('\n')
  const address = method === 'retrait' ? 'Retrait en boutique' : `${customer.address}, ${customer.quarter}, ${customer.city}`
  return [
    'Bonjour VESTA ! Je souhaite passer commande.',
    '',
    `N° commande : ${orderId}`,
    `Client : ${customer.fullName}`,
    `Téléphone : ${customer.phone}`,
    customer.email ? `E-mail : ${customer.email}` : null,
    `Livraison : ${DELIVERY_LABELS[method]} — ${address}`,
    payment ? `Paiement : ${PAYMENT_LABELS[payment]}` : 'Paiement : à définir sur WhatsApp',
    payment && payment !== 'especes' ? 'Après paiement, envoyez la capture ici sur WhatsApp.' : null,
    customer.notes ? `Instructions : ${customer.notes}` : null,
    '',
    'Articles :',
    items,
    '',
    `Sous-total : ${formatPrice(subtotal)}`,
    deliveryFee > 0 ? `Livraison : ${formatPrice(deliveryFee)}` : null,
    discount > 0 ? `Promotion${promoCode ? ` (${promoCode})` : ''} : -${formatPrice(discount)}` : null,
    `Total : ${formatPrice(total)}`,
  ]
    .filter(Boolean)
    .join('\n')
}
