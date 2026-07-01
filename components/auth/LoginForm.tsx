'use client'

import { GoogleSignInButton } from '@/components/auth/GoogleSignInButton'

export function LoginForm({
  errorMessage,
  pending,
  onSignIn,
}: {
  errorMessage?: string | null
  pending?: boolean
  onSignIn: () => void
}) {
  return (
    <div className="flex flex-col gap-4">
      {errorMessage ? <p className="text-sm text-destructive">{errorMessage}</p> : null}

      <GoogleSignInButton disabled={pending} onClick={onSignIn} />

      <p className="text-center text-xs text-muted-foreground leading-relaxed">
        New here? Signing in with Google creates your account automatically.
      </p>
    </div>
  )
}
