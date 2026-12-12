'use client'

import { useEffect } from 'react'
import { HomeFooter } from '@/components/home/HomeFooter/HomeFooter'
import { HomeHeader } from '@/components/home/HomeHeader/HomeHeader'
import { HomeHero } from '@/components/home/HomeHero/HomeHero'
import { TemplatesGallery } from '@/components/home/TemplatesGallery/TemplatesGallery'
import styles from './HomePageContent.module.scss'

export function HomePageContent() {
  useEffect(() => {
    document.title = 'Music Visualizer — Create stunning music visualizers'
  }, [])

  return (
    <div className={styles.page}>
      <HomeHeader />
      <main className={styles.main}>
        <HomeHero />
        <TemplatesGallery />
      </main>
      <HomeFooter />
    </div>
  )
}
