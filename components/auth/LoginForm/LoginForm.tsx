'use client'

import { GoogleSignInButton } from '@/components/auth/GoogleSignInButton/GoogleSignInButton'
import { AuthSetupNotice } from '@/components/auth/AuthSetupNotice/AuthSetupNotice'
import styles from './LoginForm.module.scss'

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
    <div className={styles.form}>
      {!googleAuthConfigured ? <AuthSetupNotice /> : null}

      {typeof errorMessage === 'string' && errorMessage ? (
        <p className={styles.error}>{errorMessage}</p>
      ) : null}

      <GoogleSignInButton
        disabled={pending || !googleAuthConfigured}
        onClick={onSignIn}
      />

      <p className={styles.hint}>
        {googleAuthConfigured
          ? 'New here? Signing in with Google creates your account automatically.'
          : 'The editor still works without sign-in. Cloud save needs Google OAuth.'}
      </p>
    </div>
  )
}
