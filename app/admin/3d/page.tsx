'use client'

import '@/styles/studio.scss'
import { useAuth } from '@/lib/providers/auth-provider'
import { Object3DStudio } from '@/components/admin/Object3DStudio'
import { HomeHeader } from '@/components/home/HomeHeader/HomeHeader'

export default function AdminObject3DPage() {
  const { loaded, isAdmin } = useAuth()

  if (!loaded) {
    return (
      <div className="admin-page">
        <HomeHeader />
        <div className="admin-page-loading">Loading…</div>
      </div>
    )
  }

  if (!isAdmin) {
    return (
      <div className="admin-page">
        <HomeHeader />
        <div className="admin-page-unauthorized">
          <div className="admin-page-unauthorized-inner">
            <h1 className="error-page-title">Not authorized</h1>
            <p className="error-page-message">This page is only available to admins.</p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="admin-page admin-page-body">
      <HomeHeader />
      <header className="admin-page-header">
        <h1>3D Studio</h1>
      </header>
      <div className="studio-3d">
        <Object3DStudio />
      </div>
    </div>
  )
}
