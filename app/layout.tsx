import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { DM_Sans, Montserrat } from 'next/font/google'
import { Toaster } from 'sonner'
import { PwaManager } from '@/components/vesta/pwa-manager'
import './globals.css'

const montserrat = Montserrat({ subsets: ['latin'], weight: ['700', '800'], variable: '--font-montserrat' })
const dmSans = DM_Sans({ subsets: ['latin'], variable: '--font-dm-sans' })

export const metadata: Metadata = {
  title: { default: 'VESTA — Mode · Style · Élégance', template: '%s · VESTA' },
  description:
    'VESTA, boutique de mode à Bamako : vêtements, chaussures, sacs, bijoux et accessoires pour femmes, hommes et enfants. Livraison au Mali.',
  applicationName: 'VESTA',
  manifest: '/manifest.webmanifest',
  icons: {
    icon: [
      { url: '/icon-32.png', sizes: '32x32', type: 'image/png' },
      { url: '/icon-192.png', sizes: '192x192', type: 'image/png' },
    ],
    apple: '/apple-icon.png',
  },
  appleWebApp: { capable: true, title: 'VESTA', statusBarStyle: 'black-translucent' },
  formatDetection: { telephone: false },
}

export const viewport: Viewport = {
  themeColor: '#F72585',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fr" className={`${montserrat.variable} ${dmSans.variable} bg-background`}>
      <body className="antialiased">
        {children}
        <Toaster position="top-center" richColors closeButton />
        <PwaManager />
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
