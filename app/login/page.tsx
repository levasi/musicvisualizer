'use client'

import { Suspense } from 'react'
import LoginPageContent from './LoginPageContent'

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="login-page">
          <span className="login-page-loading">Loading…</span>
        </div>
      }
    >
      <LoginPageContent />
    </Suspense>
  )
}
