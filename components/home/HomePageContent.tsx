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
    <div className="home-page">
      <HomeHeader />
      <main className="home-page__main">
        <HomeHero />
        <TemplatesGallery />
      </main>
      <HomeFooter />
    </div>
  )
}
