'use client'

import { useAuth } from '@/lib/providers/auth-provider'
import { Object3DStudio } from '@/components/admin/Object3DStudio'
import { HomeHeader } from '@/components/home/HomeHeader'

export default function AdminObject3DPage() {
  const { loaded, isAdmin } = useAuth()

  if (!loaded) {
    return (
      <div className="flex h-dvh flex-col bg-background text-foreground">
        <HomeHeader />
        <div className="flex flex-1 items-center justify-center pt-16 text-sm text-muted-foreground">
          Loading…
        </div>
      </div>
    )
  }

  if (!isAdmin) {
    return (
      <div className="flex h-dvh flex-col bg-background text-foreground">
        <HomeHeader />
        <div className="flex flex-1 items-center justify-center pt-16 text-center">
          <div className="space-y-2">
            <h1 className="text-lg font-semibold">Not authorized</h1>
            <p className="text-sm text-muted-foreground">This page is only available to admins.</p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="flex h-dvh flex-col bg-background pt-16 text-foreground">
      <HomeHeader />
      <header className="flex shrink-0 items-center justify-between border-b border-border px-4 py-3">
        <h1 className="text-sm font-semibold tracking-wide">3D Studio</h1>
      </header>
      <div className="min-h-0 flex-1">
        <Object3DStudio />
      </div>
    </div>
  )
}
