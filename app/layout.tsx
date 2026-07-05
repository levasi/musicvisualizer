import type { Metadata } from 'next'
import './globals.css'
import { AuthProvider } from '@/lib/providers/auth-provider'
import { AuthUiProvider } from '@/lib/providers/auth-ui-provider'
import { DesignSystemProvider } from '@/lib/providers/design-system-provider'
import { ConfirmDialogProvider } from '@/lib/providers/confirm-dialog-provider'
import { DuplicateProjectNameProvider } from '@/lib/providers/duplicate-project-name-provider'
import { ConfirmDialog } from '@/components/visualizer/ConfirmDialog'
import { DuplicateProjectNameDialog } from '@/components/visualizer/DuplicateProjectNameDialog'
import { TooltipProvider } from '@/components/ui/tooltip'
import { PRODUCTION_SITE_URL } from '@/lib/site-config'
import { Geist, Geist_Mono } from 'next/font/google'
import { cn } from '@/lib/utils'

const geist = Geist({ subsets: ['latin'], variable: '--font-sans' })
const geistMono = Geist_Mono({ subsets: ['latin'], variable: '--font-mono' })

export const metadata: Metadata = {
  metadataBase: new URL(PRODUCTION_SITE_URL),
  title: 'Music Visualizer',
  description: 'Production-ready music visualizer with embed support',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={cn('dark font-sans', geist.variable, geistMono.variable)}>
      <body>
        <TooltipProvider>
          <AuthProvider>
            <DesignSystemProvider>
              <AuthUiProvider>
                <ConfirmDialogProvider>
                  <DuplicateProjectNameProvider>
                    {children}
                    <ConfirmDialog />
                    <DuplicateProjectNameDialog />
                  </DuplicateProjectNameProvider>
                </ConfirmDialogProvider>
              </AuthUiProvider>
            </DesignSystemProvider>
          </AuthProvider>
        </TooltipProvider>
      </body>
    </html>
  )
}
