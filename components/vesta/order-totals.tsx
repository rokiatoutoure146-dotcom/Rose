import { formatPrice } from '@/lib/catalog'

export function OrderTotals({
  subtotal,
  delivery,
  discount,
  total,
  promoCode,
  deliveryLabel,
}: {
  subtotal: number
  delivery: number | null
  discount: number
  total: number
  promoCode?: string | null
  deliveryLabel?: string
}) {
  return (
    <dl className="flex flex-col gap-2.5 text-sm">
      <div className="flex justify-between"><dt className="text-muted-foreground">Sous-total des produits</dt><dd className="font-semibold">{formatPrice(subtotal)}</dd></div>
      <div className="flex justify-between gap-3">
        <dt className="text-muted-foreground">Frais de livraison{deliveryLabel ? ` (${deliveryLabel})` : ''}</dt>
        <dd className="shrink-0 font-semibold">{delivery === null ? 'Calculés à l’étape suivante' : delivery === 0 ? 'Gratuit' : formatPrice(delivery)}</dd>
      </div>
      {discount > 0 && (
        <div className="flex justify-between text-primary"><dt>Réduction{promoCode ? ` (${promoCode})` : ''}</dt><dd className="font-semibold">− {formatPrice(discount)}</dd></div>
      )}
      <div className="mt-2 flex items-baseline justify-between border-t border-border pt-4">
        <dt className="font-heading text-base font-bold">Montant total</dt>
        <dd className="font-heading text-2xl font-extrabold text-primary">{formatPrice(total)}</dd>
      </div>
    </dl>
  )
}
