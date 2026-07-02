import type { Metadata } from 'next'
import './globals.css'
import { AuthProvider } from '@/lib/providers/auth-provider'
import { AuthUiProvider } from '@/lib/providers/auth-ui-provider'
import { ConfirmDialogProvider } from '@/lib/providers/confirm-dialog-provider'
import { ConfirmDialog } from '@/components/visualizer/ConfirmDialog'
import { TooltipProvider } from '@/components/ui/tooltip'
import { PRODUCTION_SITE_URL } from '@/lib/site-config'
import { Geist } from 'next/font/google'
import { cn } from '@/lib/utils'

const geist = Geist({ subsets: ['latin'], variable: '--font-sans' })

export const metadata: Metadata = {
  metadataBase: new URL(PRODUCTION_SITE_URL),
  title: 'Music Visualizer',
  description: 'Production-ready music visualizer with embed support',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={cn('dark font-sans', geist.variable)}>
      <body>
        <TooltipProvider>
          <AuthProvider>
            <AuthUiProvider>
              <ConfirmDialogProvider>
                {children}
                <ConfirmDialog />
              </ConfirmDialogProvider>
            </AuthUiProvider>
          </AuthProvider>
        </TooltipProvider>
      </body>
    </html>
  )
}
