'use client'

import { useEffect } from 'react'
import { HomeFooter } from '@/components/home/HomeFooter'
import { HomeHeader } from '@/components/home/HomeHeader'
import { HomeHero } from '@/components/home/HomeHero'
import { TemplatesGallery } from '@/components/home/TemplatesGallery'

export function HomePageContent() {
  useEffect(() => {
    document.title = 'Music Visualizer — Create stunning music visualizers'
  }, [])

  return (
    <div className="min-h-dvh flex flex-col bg-background text-foreground antialiased">
      <HomeHeader />
      <main className="flex-1">
        <HomeHero />
        <TemplatesGallery />
      </main>
      <HomeFooter />
    </div>
  )
}
