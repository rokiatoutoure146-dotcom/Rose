const base =
  'inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-all duration-200 outline-none focus-visible:ring-3 focus-visible:ring-ring/40 disabled:pointer-events-none disabled:opacity-45 active:scale-[0.98] [&_svg]:size-4 [&_svg]:shrink-0'

export const btn = {
  primary: `${base} h-11 px-6 text-sm bg-primary text-primary-foreground hover:bg-primary/90 shadow-sm shadow-primary/25`,
  gradient: `${base} h-11 px-6 text-sm bg-vesta-gradient text-primary-foreground hover:opacity-95 shadow-md shadow-secondary/25`,
  secondary: `${base} h-11 px-6 text-sm bg-secondary text-secondary-foreground hover:bg-secondary/90`,
  outline: `${base} h-11 px-6 text-sm border border-border bg-background text-foreground hover:border-primary hover:text-primary`,
  ghost: `${base} h-10 px-4 text-sm text-foreground hover:bg-muted`,
  danger: `${base} h-10 px-4 text-sm bg-destructive/10 text-destructive hover:bg-destructive/20`,
  sm: `${base} h-9 px-4 text-xs border border-border bg-background text-foreground hover:border-primary hover:text-primary`,
  icon: `${base} size-10 border border-border bg-background text-foreground hover:border-primary hover:text-primary`,
  iconSm: `${base} size-8 text-foreground hover:bg-muted [&_svg]:size-4`,
}

export const field =
  'h-11 w-full rounded-xl border border-input bg-background px-3.5 text-sm text-foreground placeholder:text-muted-foreground/80 outline-none transition focus:border-primary focus:ring-3 focus:ring-ring/20 disabled:opacity-60 aria-invalid:border-destructive'

export const textarea =
  'min-h-24 w-full rounded-xl border border-input bg-background px-3.5 py-3 text-sm leading-relaxed text-foreground placeholder:text-muted-foreground/80 outline-none transition focus:border-primary focus:ring-3 focus:ring-ring/20'

export const label = 'text-sm font-semibold text-foreground'

export const card = 'rounded-2xl border border-border bg-card'

export const chip = (active: boolean) =>
  `inline-flex h-9 items-center justify-center gap-1.5 rounded-full border px-4 text-sm font-medium transition ${
    active
      ? 'border-primary bg-primary text-primary-foreground'
      : 'border-border bg-background text-foreground hover:border-primary hover:text-primary'
  }`
