import type { Metadata } from 'next'
import './globals.css'
import { AuthProvider } from '@/lib/providers/auth-provider'
import { ConfirmDialogProvider } from '@/lib/providers/confirm-dialog-provider'
import { ConfirmDialog } from '@/components/visualizer/ConfirmDialog'

export const metadata: Metadata = {
  title: 'Music Visualizer',
  description: 'Production-ready music visualizer with embed support',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <AuthProvider>
          <ConfirmDialogProvider>
            {children}
            <ConfirmDialog />
          </ConfirmDialogProvider>
        </AuthProvider>
      </body>
    </html>
  )
}
