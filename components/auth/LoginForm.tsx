'use client'

import { GoogleSignInButton } from '@/components/auth/GoogleSignInButton'
import { AuthSetupNotice } from '@/components/auth/AuthSetupNotice'

export function LoginForm({
  errorMessage,
  pending,
  googleAuthConfigured = true,
  onSignIn,
}: {
  errorMessage?: string | null
  pending?: boolean
  googleAuthConfigured?: boolean
  onSignIn: () => void
}) {
  return (
    <div className="flex flex-col gap-4">
      {!googleAuthConfigured ? <AuthSetupNotice /> : null}

      {errorMessage ? <p className="text-sm text-destructive">{errorMessage}</p> : null}

      <GoogleSignInButton
        disabled={pending || !googleAuthConfigured}
        onClick={onSignIn}
      />

      <p className="text-center text-xs text-muted-foreground leading-relaxed">
        {googleAuthConfigured
          ? 'New here? Signing in with Google creates your account automatically.'
          : 'The editor still works without sign-in. Cloud save needs Google OAuth.'}
      </p>
    </div>
  )
}
