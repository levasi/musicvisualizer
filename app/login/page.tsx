'use client'

import { Suspense } from 'react'
import LoginPageContent from './LoginPageContent'

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-dvh flex items-center justify-center bg-[#050508] text-sm text-gray-500">
          Loading…
        </div>
      }
    >
      <LoginPageContent />
    </Suspense>
  )
}
