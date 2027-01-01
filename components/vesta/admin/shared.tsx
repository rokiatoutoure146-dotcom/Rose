'use client'

import NextImage from 'next/image'
import { Clapperboard, ImagePlus, X } from 'lucide-react'
import { useRef, useState } from 'react'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'
import { btn, field, label } from '@/lib/ui'
import { cn } from '@/lib/utils'

const MAX_IMAGES = 10

function resizeImage(file: File, maxSize = 1400): Promise<string> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      const ratio = Math.min(1, maxSize / Math.max(img.width, img.height))
      const width = Math.max(1, Math.round(img.width * ratio))
      const height = Math.max(1, Math.round(img.height * ratio))
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d')
      if (!ctx) return resolve('')
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, width, height)
      ctx.drawImage(img, 0, 0, width, height)
      resolve(canvas.toDataURL('image/jpeg', 0.86))
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      resolve('')
    }
    img.src = url
  })
}

export async function filesToDataUrls(files: File[], maxSize = 1400) {
  const out: string[] = []
  for (const file of files) {
    if (!file.type.startsWith('image/')) continue
    const dataUrl = await resizeImage(file, maxSize)
    if (dataUrl) out.push(dataUrl)
  }
  return out
}

export function slugify(text: string) {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export function ImageUpload({
  images,
  onChange,
  multiple = true,
  compact = false,
  hint,
}: {
  images: string[]
  onChange: (images: string[]) => void
  multiple?: boolean
  compact?: boolean
  hint?: string
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)

  const pick = async (files: FileList | null) => {
    if (!files?.length) return
    setBusy(true)
    try {
      const urls = await filesToDataUrls(Array.from(files))
      if (!urls.length) {
        toast.error('Aucune image valide sélectionnée.')
        return
      }
      onChange([...images, ...urls].slice(0, MAX_IMAGES))
    } finally {
      setBusy(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <div className={cn('grid gap-2', compact ? 'grid-cols-3 sm:grid-cols-4' : 'grid-cols-2 sm:grid-cols-3')}>
        {images.map((src, i) => (
          <div key={`${src.slice(0, 48)}-${i}`} className="group relative aspect-square overflow-hidden rounded-xl border border-border bg-muted">
            <NextImage src={src} alt={`Photo ${i + 1}`} fill sizes="160px" className="object-cover" unoptimized={src.startsWith('data:')} />
            <button
              type="button"
              onClick={() => onChange(images.filter((_, index) => index !== i))}
              aria-label={`Supprimer la photo ${i + 1}`}
              className="absolute right-1.5 top-1.5 flex size-7 items-center justify-center rounded-full bg-foreground/80 text-background opacity-0 transition group-hover:opacity-100 focus-visible:opacity-100"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
            {i === 0 && <span className="absolute left-1.5 top-1.5 rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold text-primary-foreground">Principale</span>}
          </div>
        ))}
        {images.length < MAX_IMAGES && (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={busy}
            className="flex aspect-square flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-background text-sm font-semibold text-muted-foreground transition hover:border-primary hover:text-primary disabled:opacity-50"
          >
            <ImagePlus className="size-6" aria-hidden="true" />
            {busy ? 'Import…' : 'Galerie'}
          </button>
        )}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple={multiple}
        className="sr-only"
        onChange={(e) => void pick(e.target.files)}
        aria-label={hint ?? 'Importer des photos depuis la galerie'}
      />
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}

const MAX_VIDEOS = 3

export function VideoUpload({
  videos,
  onChange,
  max = MAX_VIDEOS,
}: {
  videos: string[]
  onChange: (videos: string[]) => void
  max?: number
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)

  const pick = async (files: FileList | null) => {
    if (!files?.length) return
    if (!supabase) {
      toast.error('Supabase non configuré : collez plutôt une URL vidéo.')
      return
    }
    setBusy(true)
    try {
      for (const file of Array.from(files)) {
        if (!file.type.startsWith('video/')) continue
        const ext = file.name.split('.').pop()?.toLowerCase() || 'mp4'
        const path = `produits/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`
        const { error } = await supabase.storage.from('videos').upload(path, file, { contentType: file.type || 'video/mp4', upsert: false })
        if (error) {
          toast.error(`Envoi impossible : ${error.message}. Vérifiez que le bucket « videos » existe dans Supabase Storage.`)
          return
        }
        const { data } = supabase.storage.from('videos').getPublicUrl(path)
        if (data?.publicUrl) onChange([...videos, data.publicUrl].slice(0, max))
      }
    } finally {
      setBusy(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {videos.map((src, i) => (
          <div key={`${src.slice(0, 48)}-${i}`} className="group relative aspect-video overflow-hidden rounded-xl border border-border bg-foreground">
            <video src={src} muted playsInline preload="metadata" className="size-full object-cover" />
            <button
              type="button"
              onClick={() => onChange(videos.filter((_, index) => index !== i))}
              aria-label={`Supprimer la vidéo ${i + 1}`}
              className="absolute right-1.5 top-1.5 flex size-7 items-center justify-center rounded-full bg-foreground/80 text-background opacity-0 transition group-hover:opacity-100 focus-visible:opacity-100"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
            {i === 0 && <span className="absolute left-1.5 top-1.5 rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold text-primary-foreground">Principale</span>}
          </div>
        ))}
        {videos.length < max && (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={busy}
            className="flex aspect-video flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-background text-sm font-semibold text-muted-foreground transition hover:border-primary hover:text-primary disabled:opacity-50"
          >
            <Clapperboard className="size-6" aria-hidden="true" />
            {busy ? 'Envoi…' : 'Vidéo'}
          </button>
        )}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="video/*"
        multiple
        className="sr-only"
        onChange={(e) => void pick(e.target.files)}
        aria-label="Importer une vidéo depuis la galerie"
      />
      <p className="text-xs text-muted-foreground">Envoyée vers le stockage Supabase. La première vidéo est affichée sur la fiche produit.</p>
    </div>
  )
}

export function AdminField({
  id,
  title,
  hint,
  children,
  className,
}: {
  id?: string
  title: string
  hint?: string
  children: React.ReactNode
  className?: string
}) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={id} className={label}>
        {title}
      </label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}

export function TextInput({ label, className, ...props }: React.InputHTMLAttributes<HTMLInputElement> & { label?: string }) {
  const input = <input {...props} className={cn(field, className)} />
  if (!label) return input
  return <label className="flex flex-col gap-1.5 text-sm font-semibold text-foreground">{label}{input}</label>
}

export function TextArea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={cn('min-h-24 w-full rounded-xl border border-input bg-background px-3.5 py-3 text-sm leading-relaxed text-foreground outline-none transition focus:border-primary focus:ring-3 focus:ring-ring/20', props.className)} />
}

export function Checkbox({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <label className={cn('inline-flex cursor-pointer items-center gap-2 text-sm font-medium', disabled && 'cursor-not-allowed opacity-50')}>
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} className="size-4 accent-primary" />
      {label}
    </label>
  )
}

export function PrimaryButton(props: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button {...props} className={cn(btn.primary, props.className)} />
}

export function GhostButton(props: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button {...props} className={cn(btn.ghost, props.className)} />
}
