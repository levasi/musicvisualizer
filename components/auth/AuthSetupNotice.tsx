import { GOOGLE_OAUTH_REDIRECT_URIS } from '@/lib/site-config'

export function AuthSetupNotice() {
  return (
    <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2.5 text-sm text-amber-100/90">
      <p className="font-medium text-amber-50">Google sign-in is not configured yet</p>
      <ol className="mt-2 list-decimal space-y-1 pl-4 text-xs leading-relaxed text-amber-100/80">
        <li>Copy <code className="rounded bg-black/20 px-1 py-0.5 font-mono text-[11px]">.env.example</code> to <code className="rounded bg-black/20 px-1 py-0.5 font-mono text-[11px]">.env.local</code></li>
        <li>Add your Google OAuth client ID and secret</li>
        <li>Set <code className="rounded bg-black/20 px-1 py-0.5 font-mono text-[11px]">AUTH_SECRET</code> (run <code className="rounded bg-black/20 px-1 py-0.5 font-mono text-[11px]">openssl rand -hex 32</code>)</li>
        <li>
          Add both redirect URIs in Google Cloud Console:
          <ul className="mt-1 space-y-1 pl-0 list-none">
            {GOOGLE_OAUTH_REDIRECT_URIS.map((uri) => (
              <li key={uri}>
                <code className="rounded bg-black/20 px-1 py-0.5 font-mono text-[11px] break-all">{uri}</code>
              </li>
            ))}
          </ul>
        </li>
        <li>Set the same env vars on Vercel for production</li>
        <li>Restart the dev server</li>
      </ol>
    </div>
  )
}
