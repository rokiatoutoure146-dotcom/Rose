import Link from 'next/link'
import type { LucideIcon } from 'lucide-react'
import { btn } from '@/lib/ui'

export function EmptyState({
  icon: Icon,
  title,
  text,
  actionLabel = 'Découvrir la boutique',
  actionHref = '/boutique',
}: {
  icon: LucideIcon
  title: string
  text: string
  actionLabel?: string
  actionHref?: string
}) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-3xl border border-dashed border-soft bg-muted/50 px-6 py-14 text-center">
      <span className="flex size-16 items-center justify-center rounded-full bg-vesta-gradient text-primary-foreground shadow-lg shadow-primary/25">
        <Icon className="size-7" aria-hidden="true" />
      </span>
      <h2 className="text-xl">{title}</h2>
      <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">{text}</p>
      <Link href={actionHref} className={btn.primary}>
        {actionLabel}
      </Link>
    </div>
  )
}
