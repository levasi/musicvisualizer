import type { ReactNode } from 'react'
import { GOOGLE_OAUTH_REDIRECT_URIS } from '@/lib/site-config'

const isDev = process.env.NODE_ENV === 'development'

function SetupCode({ children }: { children: ReactNode }) {
  return (
    <code className="rounded bg-black/20 px-1 py-0.5 font-mono text-[11px]">{children}</code>
  )
}

export function AuthSetupNotice() {
  if (!isDev) {
    return (
      <div className="rounded-lg border border-border bg-muted/40 px-3 py-2.5 text-sm text-muted-foreground">
        <p className="font-medium text-foreground">Google sign-in is unavailable</p>
        <p className="mt-1 text-xs leading-relaxed">
          You can still use the editor without an account. Cloud save will be enabled once sign-in is
          configured.
        </p>
      </div>
    )
  }

  return (
    <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2.5 text-sm text-amber-100/90">
      <p className="font-medium text-amber-50">Google sign-in is not configured yet</p>
      <ol className="mt-2 list-decimal space-y-1 pl-4 text-xs leading-relaxed text-amber-100/80">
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
          <ul className="mt-1 list-none space-y-1 pl-0">
            {GOOGLE_OAUTH_REDIRECT_URIS.map((uri) => (
              <li key={uri}>
                <code className="rounded bg-black/20 px-1 py-0.5 font-mono text-[11px] break-all">
                  {uri}
                </code>
              </li>
            ))}
          </ul>
        </li>
        <li>Restart the dev server</li>
      </ol>
    </div>
  )
}
