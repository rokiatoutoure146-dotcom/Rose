'use client'

import Image from 'next/image'
import { WifiOff } from 'lucide-react'
import { useEffect, useState } from 'react'
import { captureInstallPrompt, markInstalled, useOnline } from '@/lib/pwa'

export function PwaManager() {
  const online = useOnline()
  const [splash, setSplash] = useState(false)

  useEffect(() => {
    window.addEventListener('beforeinstallprompt', captureInstallPrompt)
    window.addEventListener('appinstalled', markInstalled)
    if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') {
      navigator.serviceWorker.register('/sw.js').catch(() => {})
    }
    const standalone = window.matchMedia('(display-mode: standalone)').matches
    let timer: ReturnType<typeof setTimeout> | undefined
    if (standalone && !sessionStorage.getItem('vesta:splash')) {
      sessionStorage.setItem('vesta:splash', '1')
      setSplash(true)
      timer = setTimeout(() => setSplash(false), 1200)
    }
    return () => {
      window.removeEventListener('beforeinstallprompt', captureInstallPrompt)
      window.removeEventListener('appinstalled', markInstalled)
      if (timer) clearTimeout(timer)
    }
  }, [])

  return (
    <>
      {!online && (
        <div
          role="status"
          className="fixed inset-x-0 top-0 z-[60] flex items-center justify-center gap-2 bg-foreground px-4 py-2 text-center text-xs font-medium text-background"
        >
          <WifiOff className="size-4" aria-hidden="true" />
          Vous êtes hors ligne. Les pages déjà visitées restent disponibles ; certaines images et le contact WhatsApp nécessitent Internet.
        </div>
      )}
      {splash && (
        <div className="fixed inset-0 z-[70] flex flex-col items-center justify-center gap-4 bg-vesta-gradient" aria-hidden="true">
          <Image src="/icon-192.png" alt="" width={112} height={112} className="animate-rise rounded-3xl shadow-2xl" priority />
          <p className="animate-rise font-heading text-sm font-bold tracking-[0.3em] text-primary-foreground">
            MODE · STYLE · ÉLÉGANCE
          </p>
        </div>
      )}
    </>
  )
}
