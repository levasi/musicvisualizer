'use client'

import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useCallback, useRef } from 'react'
import { motion } from 'framer-motion'
import { ArrowRight, Plus, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { HeroFloatingCards } from '@/components/home/HeroFloatingCards'
import type { MusicalNotesBackgroundHandle } from '@/components/home/musicalNotesBackgroundTypes'
import { STUDIO_TEMPLATES } from '@/utils/templates'

const MusicalNotesBackground = dynamic(
  () => import('@/components/home/MusicalNotesBackground'),
  { ssr: false },
)

export function HomeHero() {
  const bgRef = useRef<MusicalNotesBackgroundHandle | null>(null)

  const onBackgroundReady = useCallback((handle: MusicalNotesBackgroundHandle) => {
    bgRef.current = handle
  }, [])

  const onPointerMove = useCallback((e: React.PointerEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    bgRef.current?.setPointer(
      (e.clientX - rect.left) / rect.width,
      (e.clientY - rect.top) / rect.height,
    )
  }, [])

  const onPointerLeave = useCallback(() => {
    bgRef.current?.clearPointer()
  }, [])

  const onPointerDown = useCallback((e: React.PointerEvent<HTMLElement>) => {
    if (e.button !== 0) return
    const rect = e.currentTarget.getBoundingClientRect()
    bgRef.current?.triggerBurst(
      (e.clientX - rect.left) / rect.width,
      (e.clientY - rect.top) / rect.height,
    )
  }, [])

  const firstTemplate = STUDIO_TEMPLATES[0]?.id ?? 'vinyl-release'

  return (
    <section
      className="relative min-h-dvh flex flex-col justify-center overflow-hidden bg-[#050508]"
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
      onPointerDown={onPointerDown}
    >
      <MusicalNotesBackground onReady={onBackgroundReady} />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 z-[1] bg-gradient-to-b from-[#050508]/40 via-transparent to-[#050508]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 z-[1] bg-[radial-gradient(ellipse_80%_60%_at_70%_40%,rgba(139,92,246,0.12),transparent)]"
      />

      <HeroFloatingCards />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 pt-28 pb-20 w-full">
        <div className="max-w-2xl">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <span className="inline-flex items-center gap-2 rounded-full border border-violet-500/30 bg-violet-500/10 px-3 py-1 text-xs font-medium text-violet-200 mb-6">
              <Sparkles className="size-3.5" aria-hidden />
              Real-time audio reactivity
              <ArrowRight className="size-3 opacity-60" aria-hidden />
            </span>
          </motion.div>

          <motion.h1
            className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-white text-balance leading-[1.08]"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.08 }}
          >
            Create stunning{' '}
            <span className="bg-gradient-to-r from-violet-300 via-fuchsia-300 to-blue-400 bg-clip-text text-transparent">
              music visualizers
            </span>{' '}
            in minutes.
          </motion.h1>

          <motion.p
            className="mt-5 text-lg sm:text-xl text-white/55 leading-relaxed max-w-xl"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.16 }}
          >
            Upload a song, customize animations with layers and frequency bands, and export
            professional videos—or embed a live player anywhere.
          </motion.p>

          <motion.div
            className="mt-8 flex flex-wrap gap-3"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.24 }}
          >
            <Button
              size="lg"
              className="bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 text-white border-0 shadow-xl shadow-violet-600/25 h-12 px-6"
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
              className="h-12 px-6 border-white/15 bg-white/5 text-white hover:bg-white/10 hover:text-white"
              asChild
            >
              <Link href="#templates">Browse Templates</Link>
            </Button>
          </motion.div>

          <motion.p
            className="mt-8 text-sm text-white/40"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.4 }}
          >
            Free to try · No install · Start with{' '}
            <Link
              href={`/editor?template=${firstTemplate}`}
              className="text-violet-300/80 hover:text-violet-200 underline-offset-2 hover:underline"
            >
              {STUDIO_TEMPLATES[0]?.name ?? 'a template'}
            </Link>
          </motion.p>
        </div>
      </div>
    </section>
  )
}
