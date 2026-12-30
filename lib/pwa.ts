'use client'

import { useSyncExternalStore } from 'react'

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }

let deferred: InstallEvent | null = null
let installed = false
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

export function captureInstallPrompt(e: Event) {
  e.preventDefault()
  deferred = e as InstallEvent
  emit()
}

export function markInstalled() {
  installed = true
  deferred = null
  emit()
}

export async function promptInstall() {
  if (!deferred) return 'unavailable'
  await deferred.prompt()
  const choice = await deferred.userChoice
  deferred = null
  emit()
  return choice.outcome
}

type InstallState = 'installed' | 'available' | 'ios' | 'unsupported'
let snapshot: InstallState = 'unsupported'

function compute(): InstallState {
  if (typeof window === 'undefined') return 'unsupported'
  const standalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  if (installed || standalone) return 'installed'
  if (deferred) return 'available'
  if (/iphone|ipad|ipod/i.test(navigator.userAgent)) return 'ios'
  return 'unsupported'
}

export function useInstallState(): InstallState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => {
      const next = compute()
      if (next !== snapshot) snapshot = next
      return snapshot
    },
    () => 'unsupported',
  )
}

export function useOnline() {
  return useSyncExternalStore(
    (l) => {
      window.addEventListener('online', l)
      window.addEventListener('offline', l)
      return () => {
        window.removeEventListener('online', l)
        window.removeEventListener('offline', l)
      }
    },
    () => navigator.onLine,
    () => true,
  )
}
