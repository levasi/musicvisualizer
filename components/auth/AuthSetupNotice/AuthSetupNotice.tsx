import type { ReactNode } from 'react'
import { GOOGLE_OAUTH_REDIRECT_URIS } from '@/lib/site-config'
import { cn } from '@/lib/utils'
import styles from './AuthSetupNotice.module.scss'

const isDev = process.env.NODE_ENV === 'development'

function SetupCode({ children }: { children: ReactNode }) {
  return <code className={styles.code}>{children}</code>
}

export function AuthSetupNotice() {
  if (!isDev) {
    return (
      <div className={cn(styles.notice, styles.noticeProd)}>
        <p className={styles.title}>Google sign-in is unavailable</p>
        <p className={styles.hint}>
          You can still use the editor without an account. Cloud save will be enabled once sign-in is
          configured.
        </p>
      </div>
    )
  }

  return (
    <div className={styles.notice}>
      <p className={styles.title}>Google sign-in is not configured yet</p>
      <ol className={styles.list}>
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
          <ul className={styles.uris}>
            {GOOGLE_OAUTH_REDIRECT_URIS.map((uri) => (
              <li key={uri}>
                <code className={styles.code}>{uri}</code>
              </li>
            ))}
          </ul>
        </li>
        <li>Restart the dev server</li>
      </ol>
    </div>
  )
}
