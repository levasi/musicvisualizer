'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useMemo } from 'react'
import { AuthFormCard } from '@/components/auth/AuthFormCard'
import { GoogleSignInButton } from '@/components/auth/GoogleSignInButton'
import { useAuth } from '@/lib/providers/auth-provider'

export default function LoginPageContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { signInWithGoogle, pending, isLoggedIn, loaded } = useAuth()

  const redirect = searchParams?.get('redirect') ?? '/'
  const error = searchParams?.get('error')

  const errorMessage = useMemo(() => {
    if (!error) return null
    return decodeURIComponent(error)
  }, [error])

  useEffect(() => {
    document.title = 'Sign in — Music Visualizer'
  }, [])

  useEffect(() => {
    if (loaded && isLoggedIn) {
      router.replace(redirect.startsWith('/') ? redirect : '/')
    }
  }, [loaded, isLoggedIn, redirect, router])

  return (
    <AuthFormCard
      title="Sign in"
      subtitle="Use your Google account to access the studio and save projects."
    >
      <div className="flex flex-col gap-4">
        {errorMessage ? <p className="text-sm text-destructive">{errorMessage}</p> : null}

        <GoogleSignInButton
          disabled={pending}
          onClick={() => signInWithGoogle(redirect.startsWith('/') ? redirect : '/')}
        />

        <p className="text-center text-xs text-muted-foreground leading-relaxed">
          New here? Signing in with Google creates your account automatically.
        </p>
      </div>
    </AuthFormCard>
  )
}
