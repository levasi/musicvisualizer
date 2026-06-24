'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { AuthFormCard } from '@/components/auth/AuthFormCard'
import { useAuth } from '@/lib/providers/auth-provider'

export default function RegisterPage() {
  const router = useRouter()
  const { register, pending, isLoggedIn, loaded } = useAuth()

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    document.title = 'Register — Music Visualizer'
  }, [])

  useEffect(() => {
    if (loaded && isLoggedIn) {
      router.replace('/')
    }
  }, [loaded, isLoggedIn, router])

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)

    if (password !== confirmPassword) {
      setError('Passwords do not match')
      return
    }

    try {
      await register({
        email,
        password,
        name: name.trim() || undefined,
      })
      router.push('/')
    } catch (err: unknown) {
      const data = err as { data?: { statusMessage?: string }; statusMessage?: string }
      setError(
        data.data?.statusMessage ??
          data.statusMessage ??
          (err instanceof Error ? err.message : 'Registration failed'),
      )
    }
  }

  return (
    <AuthFormCard title="Create account" subtitle="Sign up to use the studio with your own account.">
      <form className="flex flex-col gap-4" onSubmit={onSubmit}>
        <label className="flex flex-col gap-1 text-sm text-gray-400">
          Name <span className="text-gray-600 normal-case">(optional)</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            type="text"
            autoComplete="name"
            className="input-field"
            placeholder="Your name"
          />
        </label>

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
            autoComplete="new-password"
            required
            minLength={8}
            className="input-field"
            placeholder="At least 8 characters"
          />
        </label>

        <label className="flex flex-col gap-1 text-sm text-gray-400">
          Confirm password
          <input
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            type="password"
            autoComplete="new-password"
            required
            className="input-field"
          />
        </label>

        {error ? <p className="text-sm text-red-400">{error}</p> : null}

        <button type="submit" className="btn-primary w-full" disabled={pending}>
          {pending ? 'Creating account…' : 'Create account'}
        </button>

        <p className="text-center text-sm text-gray-500">
          Already have an account?{' '}
          <Link href="/login" className="text-accent-glow hover:text-white">
            Sign in
          </Link>
        </p>
      </form>
    </AuthFormCard>
  )
}
