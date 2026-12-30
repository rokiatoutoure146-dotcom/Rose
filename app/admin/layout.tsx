export const metadata = {
  title: 'Administration VESTA',
  robots: { index: false, follow: false },
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <div className="min-h-dvh bg-muted/40">{children}</div>
}
