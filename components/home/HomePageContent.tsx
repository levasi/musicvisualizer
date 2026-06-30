'use client'

import { useEffect } from 'react'
import { CommunityCreations } from '@/components/home/CommunityCreations'
import { FeatureHighlights } from '@/components/home/FeatureHighlights'
import { HomeFaq } from '@/components/home/HomeFaq'
import { HomeFooter } from '@/components/home/HomeFooter'
import { HomeHeader } from '@/components/home/HomeHeader'
import { HomeHero } from '@/components/home/HomeHero'
import { HowItWorks } from '@/components/home/HowItWorks'
import { TemplatesGallery } from '@/components/home/TemplatesGallery'
import { Testimonials } from '@/components/home/Testimonials'
import { WhyCreators } from '@/components/home/WhyCreators'

export function HomePageContent() {
  useEffect(() => {
    document.title = 'Music Visualizer — Create stunning music visualizers'
    document.documentElement.classList.add('dark')
    return () => {
      document.documentElement.classList.remove('dark')
    }
  }, [])

  return (
    <div className="min-h-dvh flex flex-col bg-[#050508] text-white antialiased">
      <HomeHeader />
      <main className="flex-1">
        <HomeHero />
        <FeatureHighlights />
        <TemplatesGallery />
        <WhyCreators />
        <CommunityCreations />
        <HowItWorks />
        <Testimonials />
        <HomeFaq />
      </main>
      <HomeFooter />
    </div>
  )
}
