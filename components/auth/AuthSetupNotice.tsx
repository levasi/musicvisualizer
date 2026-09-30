import type { ReactNode } from 'react'
import { GOOGLE_OAUTH_REDIRECT_URIS } from '@/lib/site-config'

const isDev = process.env.NODE_ENV === 'development'

function SetupCode({ children }: { children: ReactNode }) {
  return <code className="auth-setup__code">{children}</code>
}

export function AuthSetupNotice() {
  if (!isDev) {
    return (
      <div className="auth-setup auth-setup--prod">
        <p className="auth-setup__title">Google sign-in is unavailable</p>
        <p className="auth-form__hint" style={{ marginTop: '0.25rem', textAlign: 'left' }}>
          You can still use the editor without an account. Cloud save will be enabled once sign-in is
          configured.
        </p>
      </div>
    )
  }

  return (
    <div className="auth-setup">
      <p className="auth-setup__title">Google sign-in is not configured yet</p>
      <ol className="auth-setup__list">
        <li>
          Run <SetupCode>npm run setup:env</SetupCode> or copy <SetupCode>.env.example</SetupCode> to{' '}
          <SetupCode>.env.local</SetupCode>
        </li>
        <li>
          Add <SetupCode>GOOGLE_CLIENT_ID</SetupCode> and <SetupCode>GOOGLE_CLIENT_SECRET</SetupCode>
        </li>
        <li>
          Ensure <SetupCode>AUTH_SECRET</SetupCode> is set (setup script generates one)
        </li>
        <li>
          Add both redirect URIs in Google Cloud Console:
          <ul className="auth-setup__uris">
            {GOOGLE_OAUTH_REDIRECT_URIS.map((uri) => (
              <li key={uri}>
                <code className="auth-setup__code">{uri}</code>
              </li>
            ))}
          </ul>
        </li>
        <li>Restart the dev server</li>
      </ol>
    </div>
  )
}
