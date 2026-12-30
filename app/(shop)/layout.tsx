import { BottomNav } from '@/components/vesta/bottom-nav'
import { SiteFooter } from '@/components/vesta/site-footer'
import { SiteHeader } from '@/components/vesta/site-header'

export default function ShopLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col pb-20 lg:pb-0">
      <SiteHeader />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-5 md:px-6 md:py-8">{children}</main>
      <SiteFooter />
      <BottomNav />
    </div>
  )
}
