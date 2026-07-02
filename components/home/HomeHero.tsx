'use client'

import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useCallback, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { ArrowRight, Plus, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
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
    if (backgroundMode !== 'musical-notes' || e.button !== 0) return
    const rect = e.currentTarget.getBoundingClientRect()
    notesBgRef.current?.triggerBurst(
      (e.clientX - rect.left) / rect.width,
      (e.clientY - rect.top) / rect.height,
    )
  }, [backgroundMode])

  const firstTemplate = STUDIO_TEMPLATES[0]?.id ?? 'vinyl-release'

  return (
    <section
      className="relative min-h-dvh flex flex-col justify-center overflow-hidden bg-background"
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
      onPointerDown={onPointerDown}
    >
      <WavetableLevaControls
        initialParams={initialWavetableParams.current}
        onParamsChange={onWavetableParamsChange}
        onBackgroundModeChange={setBackgroundMode}
      />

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
        className="pointer-events-none absolute inset-0 z-[1] bg-gradient-to-b from-background/40 via-transparent to-background"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 z-[1] bg-[radial-gradient(ellipse_80%_60%_at_70%_40%,color-mix(in_oklch,var(--primary)_12%,transparent),transparent)]"
      />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 pt-28 pb-20 w-full">
        <div className="max-w-2xl">
          <motion.div
            initial={hydrated ? { opacity: 0, y: 12 } : false}
            animate={hydrated ? { opacity: 1, y: 0 } : false}
            transition={{ duration: 0.5 }}
          >
            <span className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-medium text-primary mb-6">
              <Sparkles className="size-3.5" aria-hidden />
              Real-time audio reactivity
              <ArrowRight className="size-3 opacity-60" aria-hidden />
            </span>
          </motion.div>

          <motion.h1
            className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-foreground text-balance leading-[1.08]"
            initial={hydrated ? { opacity: 0, y: 16 } : false}
            animate={hydrated ? { opacity: 1, y: 0 } : false}
            transition={{ duration: 0.55, delay: 0.08 }}
          >
            Create stunning{' '}
            <span className="bg-gradient-to-r from-primary via-primary/80 to-ring bg-clip-text text-transparent">
              music visualizers
            </span>{' '}
            in minutes.
          </motion.h1>

          <motion.p
            className="mt-5 text-lg sm:text-xl text-muted-foreground leading-relaxed max-w-xl"
            initial={hydrated ? { opacity: 0, y: 16 } : false}
            animate={hydrated ? { opacity: 1, y: 0 } : false}
            transition={{ duration: 0.55, delay: 0.16 }}
          >
            Upload a song, customize animations with layers and frequency bands, and export
            professional videos—or embed a live player anywhere.
          </motion.p>

          <motion.div
            className="mt-8 flex flex-wrap gap-3"
            initial={hydrated ? { opacity: 0, y: 16 } : false}
            animate={hydrated ? { opacity: 1, y: 0 } : false}
            transition={{ duration: 0.55, delay: 0.24 }}
          >
            <Button
              size="lg"
              appButton="home-hero-start-creating"
              className="bg-primary hover:bg-primary/90 text-primary-foreground border-0 shadow-xl shadow-primary/25 h-12 px-6"
              asChild
            >
              <Link href="/editor">
                <Plus className="size-4 mr-1.5" aria-hidden />
                Start Creating
              </Link>
            </Button>
            <Button
              size="lg"
              variant="outline"
              appButton="home-hero-browse-templates"
              className="h-12 px-6 border-border bg-muted/40 text-foreground hover:bg-accent hover:text-foreground"
              asChild
            >
              <Link href="#templates">Browse Templates</Link>
            </Button>
          </motion.div>

          <motion.p
            className="mt-8 text-sm text-muted-foreground/80"
            initial={hydrated ? { opacity: 0 } : false}
            animate={hydrated ? { opacity: 1 } : false}
            transition={{ delay: 0.4 }}
          >
            Free to try · No install · Start with{' '}
            <Link
              href={`/editor?template=${firstTemplate}`}
              className="text-primary/80 hover:text-primary underline-offset-2 hover:underline"
            >
              {STUDIO_TEMPLATES[0]?.name ?? 'a template'}
            </Link>
          </motion.p>
        </div>
      </div>
    </section>
  )
}
