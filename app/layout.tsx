import type { Metadata } from 'next'
import '@/styles/main.scss'
import './globals.css'
import { AuthProvider } from '@/lib/providers/auth-provider'
import { ThemeProvider } from '@/lib/providers/theme-provider'
import { DesignSystemProvider } from '@/lib/providers/design-system-provider'
import { AuthUiProvider } from '@/lib/providers/auth-ui-provider'
import { ConfirmDialogProvider } from '@/lib/providers/confirm-dialog-provider'
import { DuplicateProjectNameProvider } from '@/lib/providers/duplicate-project-name-provider'
import { NamePromptProvider } from '@/lib/providers/name-prompt-provider'
import { ConfirmDialog } from '@/components/visualizer/ConfirmDialog'
import { LazyDuplicateProjectNameDialog } from '@/components/visualizer/DuplicateProjectNameDialog/LazyDuplicateProjectNameDialog'
import { LazyNamePromptDialog } from '@/components/visualizer/NamePromptDialog/LazyNamePromptDialog'
import { TooltipProvider } from '@/components/ui/tooltip'
import { PRODUCTION_SITE_URL } from '@/lib/site-config'
import { Geist, Geist_Mono } from 'next/font/google'
import { cn } from '@/lib/utils'
import { SpeedInsights } from '@vercel/speed-insights/next'

const geist = Geist({ subsets: ['latin'], variable: '--font-sans' })
const geistMono = Geist_Mono({ subsets: ['latin'], variable: '--font-mono' })

export const metadata: Metadata = {
  metadataBase: new URL(PRODUCTION_SITE_URL),
  title: 'Music Visualizer',
  description: 'Production-ready music visualizer with embed support',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={cn('dark', geist.variable, geistMono.variable)}
      suppressHydrationWarning
    >
      <body>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var p=location.pathname;if(p!=='/editor'&&p.indexOf('/editor/')!==0)return;if(localStorage.getItem('musicvisualizer:theme')==='light')document.documentElement.classList.remove('dark')}catch(e){}})()`,
          }}
        />
        <TooltipProvider>
          <AuthProvider>
            <ThemeProvider>
              <DesignSystemProvider>
                <AuthUiProvider>
                  <ConfirmDialogProvider>
                    <NamePromptProvider>
                      <DuplicateProjectNameProvider>
                        {children}
                        <ConfirmDialog />
                        <LazyNamePromptDialog />
                        <LazyDuplicateProjectNameDialog />
                      </DuplicateProjectNameProvider>
                    </NamePromptProvider>
                  </ConfirmDialogProvider>
                </AuthUiProvider>
              </DesignSystemProvider>
            </ThemeProvider>
          </AuthProvider>
        </TooltipProvider>
        <SpeedInsights />
      </body>
    </html>
  )
}
