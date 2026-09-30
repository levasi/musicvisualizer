'use client'

import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useCallback, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { ArrowRight, Plus, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { DEFAULT_EDITOR_HREF } from '@/utils/templates'
import {
  WavetableLevaControls,
  type HeroBackgroundMode,
} from '@/components/home/WavetableLevaControls'
import type { MusicalNotesBackgroundHandle } from '@/components/home/musicalNotesBackgroundTypes'
import {
  loadHeroBackgroundMode,
  loadWavetableParams,
  type WavetableBackgroundHandle,
  type WavetableParams,
} from '@/components/home/wavetableBackgroundTypes'
import { useHydrated } from '@/hooks/useHydrated'
import { STUDIO_TEMPLATES } from '@/utils/templates'

const MusicalNotesBackground = dynamic(
  () => import('@/components/home/MusicalNotesBackground'),
  { ssr: false },
)

const WavetableBackground = dynamic(
  () => import('@/components/home/WavetableBackground'),
  { ssr: false },
)

export function HomeHero() {
  const hydrated = useHydrated()
  const notesBgRef = useRef<MusicalNotesBackgroundHandle | null>(null)
  const wavetableBgRef = useRef<WavetableBackgroundHandle | null>(null)
  const [backgroundMode, setBackgroundMode] = useState<HeroBackgroundMode>(() => loadHeroBackgroundMode())
  const [wavetableParams, setWavetableParams] = useState<WavetableParams>(() => loadWavetableParams())
  const initialWavetableParams = useRef(wavetableParams)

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

  const firstTemplate = STUDIO_TEMPLATES[0]?.id ?? 'vinyl-release'

  return (
    <section
      className="home-hero"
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
        <WavetableBackground
          params={wavetableParams}
          onReady={onWavetableBackgroundReady}
        />
      ) : (
        <MusicalNotesBackground onReady={onNotesBackgroundReady} />
      )}

      <div
        aria-hidden
        className="home-hero__veil"
      />
      <div
        aria-hidden
        className="home-hero__glow"
      />

      <div className="home-hero__content">
        <div className="home-hero__inner">
          <motion.div
            initial={hydrated ? { opacity: 0, y: 12 } : false}
            animate={hydrated ? { opacity: 1, y: 0 } : false}
            transition={{ duration: 0.5 }}
          >
            <span className="home-hero__badge">
              <Sparkles aria-hidden />
              Real-time audio reactivity
              <ArrowRight aria-hidden />
            </span>
          </motion.div>

          <motion.h1
            className="home-hero__title"
            initial={hydrated ? { opacity: 0, y: 16 } : false}
            animate={hydrated ? { opacity: 1, y: 0 } : false}
            transition={{ duration: 0.55, delay: 0.08 }}
          >
            Create stunning{' '}
            <span className="home-hero__accent">
              music visualizers
            </span>{' '}
            in minutes.
          </motion.h1>

          <motion.p
            className="home-hero__lede"
            initial={hydrated ? { opacity: 0, y: 16 } : false}
            animate={hydrated ? { opacity: 1, y: 0 } : false}
            transition={{ duration: 0.55, delay: 0.16 }}
          >
            Upload a song, customize animations with layers and frequency bands, and export
            professional videos—or embed a live player anywhere.
          </motion.p>

          <motion.div
            className="home-hero__actions"
            initial={hydrated ? { opacity: 0, y: 16 } : false}
            animate={hydrated ? { opacity: 1, y: 0 } : false}
            transition={{ duration: 0.55, delay: 0.24 }}
          >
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
          </motion.div>
        </div>
      </div>
    </section>
  )
}
