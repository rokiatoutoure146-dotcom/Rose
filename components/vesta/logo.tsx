'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useVesta } from '@/lib/store'
import { cn } from '@/lib/utils'

export function Logo({ className, size = 40, href = '/' }: { className?: string; size?: number; href?: string }) {
  const { settings } = useVesta()
  return (
    <Link href={href} className={cn('flex items-center gap-2.5', className)} aria-label={`${settings.shopName} — accueil`}>
      <Image
        src={settings.logo || '/images/vesta-logo-sm.jpg'}
        alt=""
        width={size}
        height={size}
        className="rounded-xl object-cover shadow-sm"
        style={{ width: size, height: size }}
        unoptimized={(settings.logo ?? '').startsWith('data:')}
        priority
      />
      <span className="font-heading text-xl font-extrabold tracking-tight text-vesta-gradient">{settings.shopName}</span>
    </Link>
  )
}
