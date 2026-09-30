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
    <div className="auth-form">
      {!googleAuthConfigured ? <AuthSetupNotice /> : null}

      {typeof errorMessage === 'string' && errorMessage ? (
        <p className="auth-form__error">{errorMessage}</p>
      ) : null}

      <GoogleSignInButton
        disabled={pending || !googleAuthConfigured}
        onClick={onSignIn}
      />

      <p className="auth-form__hint">
        {googleAuthConfigured
          ? 'New here? Signing in with Google creates your account automatically.'
          : 'The editor still works without sign-in. Cloud save needs Google OAuth.'}
      </p>
    </div>
  )
}
