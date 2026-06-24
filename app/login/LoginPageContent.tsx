'use client'

import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useState } from 'react'
import { AuthFormCard } from '@/components/auth/AuthFormCard'
import { useAuth } from '@/lib/providers/auth-provider'

export default function LoginPageContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { login, pending, isLoggedIn, loaded } = useAuth()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)

  const redirect = searchParams?.get('redirect') ?? '/'

  useEffect(() => {
    document.title = 'Sign in — Music Visualizer'
  }, [])

  useEffect(() => {
    if (loaded && isLoggedIn) {
      router.replace(redirect)
    }
  }, [loaded, isLoggedIn, redirect, router])

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    try {
      await login({ email, password })
      router.push(redirect)
    } catch (err: unknown) {
      const data = err as { data?: { statusMessage?: string }; statusMessage?: string }
      setError(
        data.data?.statusMessage ??
          data.statusMessage ??
          (err instanceof Error ? err.message : 'Sign in failed'),
      )
    }
  }

  return (
    <AuthFormCard title="Sign in" subtitle="Access your studio and saved work.">
      <form className="flex flex-col gap-4" onSubmit={onSubmit}>
        <label className="flex flex-col gap-1 text-sm text-gray-400">
          Email
          <input
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            type="email"
            autoComplete="email"
            required
            className="input-field"
            placeholder="you@example.com"
          />
        </label>

        <label className="flex flex-col gap-1 text-sm text-gray-400">
          Password
          <input
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            type="password"
            autoComplete="current-password"
            required
            className="input-field"
          />
        </label>

        {error ? <p className="text-sm text-red-400">{error}</p> : null}

        <button type="submit" className="btn-primary w-full" disabled={pending}>
          {pending ? 'Signing in…' : 'Sign in'}
        </button>

        <p className="text-center text-sm text-gray-500">
          No account?{' '}
          <Link href="/register" className="text-accent-glow hover:text-white">
            Create one
          </Link>
        </p>
      </form>
    </AuthFormCard>
  )
}
