'use client'

import { CheckCircle2, Download, Share } from 'lucide-react'
import { toast } from 'sonner'
import { promptInstall, useInstallState } from '@/lib/pwa'
import { btn } from '@/lib/ui'
import { cn } from '@/lib/utils'

export function InstallButton({ variant = 'default' }: { variant?: 'default' | 'footer' }) {
  const state = useInstallState()

  if (state === 'installed') {
    return (
      <p className={cn('flex items-center gap-2 text-sm font-medium', variant === 'footer' ? 'text-background/70' : 'text-muted-foreground')}>
        <CheckCircle2 className="size-4 text-accent" aria-hidden="true" />
        Application VESTA installée sur cet appareil
      </p>
    )
  }

  const onClick = async () => {
    if (state === 'available') {
      const outcome = await promptInstall()
      if (outcome === 'accepted') toast.success('VESTA est en cours d’installation sur votre appareil.')
      return
    }
    if (state === 'ios') {
      toast.info('Sur iPhone : touchez le bouton Partager de Safari, puis « Sur l’écran d’accueil ».', { duration: 8000 })
      return
    }
    toast.info(
      'Ouvrez le menu de votre navigateur (⋮) puis choisissez « Installer l’application » ou « Ajouter à l’écran d’accueil ».',
      { duration: 8000 },
    )
  }

  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        variant === 'footer'
          ? 'inline-flex h-10 w-fit items-center gap-2 rounded-full bg-vesta-gradient px-5 text-sm font-semibold text-primary-foreground transition hover:opacity-90'
          : btn.gradient,
      )}
    >
      {state === 'ios' ? <Share className="size-4" aria-hidden="true" /> : <Download className="size-4" aria-hidden="true" />}
      Installer l’application VESTA
    </button>
  )
}
