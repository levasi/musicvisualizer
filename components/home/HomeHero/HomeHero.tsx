'use client'

import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowRight, Plus, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { DEFAULT_EDITOR_HREF, DEFAULT_TEMPLATE_ID } from '@/utils/templates'
import {
  WavetableLevaControls,
  type HeroBackgroundMode,
} from '@/components/home/WavetableLevaControls/WavetableLevaControls'
import type { MusicalNotesBackgroundHandle } from '@/components/home/musicalNotesBackgroundTypes'
import {
  loadHeroBackgroundMode,
  loadWavetableParams,
  type WavetableBackgroundHandle,
  type WavetableParams,
} from '@/components/home/wavetableBackgroundTypes'
import styles from './HomeHero.module.scss'

const MusicalNotesBackground = dynamic(
  () => import('@/components/home/MusicalNotesBackground'),
  { ssr: false },
)

const WavetableBackground = dynamic(
  () => import('@/components/home/WavetableBackground'),
  { ssr: false },
)

export function HomeHero() {
  const notesBgRef = useRef<MusicalNotesBackgroundHandle | null>(null)
  const wavetableBgRef = useRef<WavetableBackgroundHandle | null>(null)
  const [backgroundMode, setBackgroundMode] = useState<HeroBackgroundMode>(() => loadHeroBackgroundMode())
  const [wavetableParams, setWavetableParams] = useState<WavetableParams>(() => loadWavetableParams())
  const initialWavetableParams = useRef(wavetableParams)
  // null until measured, so the wavetable chunk never loads on mobile.
  const [isMobile, setIsMobile] = useState<boolean | null>(null)

  useEffect(() => {
    setIsMobile(window.matchMedia('(max-width: 639px)').matches)
  }, [])

  const onNotesBackgroundReady = useCallback((handle: MusicalNotesBackgroundHandle) => {
    notesBgRef.current = handle
  }, [])

  const onWavetableBackgroundReady = useCallback((handle: WavetableBackgroundHandle) => {
    wavetableBgRef.current = handle
  }, [])

  const onWavetableParamsChange = useCallback((params: WavetableParams) => {
    setWavetableParams(params)
    wavetableBgRef.current?.setParams(params)
  }, [])

  const onPointerMove = useCallback((e: React.PointerEvent<HTMLElement>) => {
    if (backgroundMode !== 'musical-notes') return
    const rect = e.currentTarget.getBoundingClientRect()
    notesBgRef.current?.setPointer(
      (e.clientX - rect.left) / rect.width,
      (e.clientY - rect.top) / rect.height,
    )
  }, [backgroundMode])

  const onPointerLeave = useCallback(() => {
    notesBgRef.current?.clearPointer()
  }, [])

  const onPointerDown = useCallback((e: React.PointerEvent<HTMLElement>) => {
    if (e.button !== 0) return
    if (backgroundMode !== 'musical-notes') return

    const rect = e.currentTarget.getBoundingClientRect()
    notesBgRef.current?.triggerBurst(
      (e.clientX - rect.left) / rect.width,
      (e.clientY - rect.top) / rect.height,
    )
  }, [backgroundMode])

  const firstTemplate = DEFAULT_TEMPLATE_ID

  return (
    <section
      className={styles.hero}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
      onPointerDown={onPointerDown}
    >
      {/* <WavetableLevaControls
        initialParams={initialWavetableParams.current}
        onParamsChange={onWavetableParamsChange}
        onBackgroundModeChange={setBackgroundMode}
      /> */}

      {backgroundMode === 'wavetable' ? (
        isMobile === false && (
          <WavetableBackground
            className={styles.background}
            params={wavetableParams}
            onReady={onWavetableBackgroundReady}
          />
        )
      ) : (
        <MusicalNotesBackground className={styles.background} onReady={onNotesBackgroundReady} />
      )}

      <div
        aria-hidden
        className={styles.veil}
      />
      <div
        aria-hidden
        className={styles.glow}
      />

      <div className={styles.content}>
        <div className={styles.inner}>
          <div>
            <span className={styles.badge}>
              <Sparkles aria-hidden />
              Real-time audio reactivity
              <ArrowRight aria-hidden />
            </span>
          </div>

          <h1 className={styles.title}>
            Create stunning{' '}
            <span className={styles.accent}>
              music visualizers
            </span>{' '}
            in minutes.
          </h1>

          <p className={styles.lede}>
            Upload a song, customize animations with layers and frequency bands, and export
            professional videos—or embed a live player anywhere.
          </p>

          <div className={styles.actions}>
            <Button
              variant="cta"
              size="hero"
              appButton="home-hero-start-creating"
              asChild
            >
              <Link href={DEFAULT_EDITOR_HREF}>
                <Plus aria-hidden />
                Start Creating
              </Link>
            </Button>
            <Button
              variant="surface"
              size="hero"
              appButton="home-hero-browse-templates"
              asChild
            >
              <Link href="#templates">Browse Templates</Link>
            </Button>
          </div>
        </div>
      </div>
    </section>
  )
}
