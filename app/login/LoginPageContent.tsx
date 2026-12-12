'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useMemo } from 'react'
import { AuthFormCard } from '@/components/auth/AuthFormCard/AuthFormCard'
import { LoginForm } from '@/components/auth/LoginForm/LoginForm'
import { useAuth } from '@/lib/providers/auth-provider'

export default function LoginPageContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { signInWithGoogle, pending, isLoggedIn, loaded, googleAuthConfigured, signInError } =
    useAuth()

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
      <LoginForm
        errorMessage={signInError ?? errorMessage}
        pending={pending}
        googleAuthConfigured={googleAuthConfigured}
        onSignIn={() => void signInWithGoogle(redirect.startsWith('/') ? redirect : '/')}
      />
    </AuthFormCard>
  )
}
