'use client'

import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowRight, Plus, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { DEFAULT_EDITOR_HREF, DEFAULT_TEMPLATE_ID } from '@/features/templates/templates'
import {
  WavetableLevaControls,
  type HeroBackgroundMode,
} from '@/components/home/wavetable/WavetableLevaControls/WavetableLevaControls'
import type { MusicalNotesBackgroundHandle } from '@/components/home/musicalNotesBackgroundTypes'
import type {
  WavetableBackgroundHandle,
  WavetableParams,
} from '@/components/home/wavetable/wavetableBackgroundTypes'
import type { SpectrogramParams } from '@/components/home/spectrogram/spectrogramBackgroundTypes'
import {
  DEFAULT_HERO_SETTINGS,
  HERO_SETTINGS_API,
  normalizeHeroSettings,
  type HeroSettings,
} from '@/components/home/heroSettings'
import { useAuth } from '@/lib/providers/auth-provider'
import styles from './HomeHero.module.scss'

const MusicalNotesBackground = dynamic(
  () => import('@/components/home/MusicalNotesBackground'),
  { ssr: false },
)

const SpectrogramBackground = dynamic(
  () => import('@/components/home/spectrogram/SpectrogramBackground'),
  { ssr: false },
)

const WavetableBackground = dynamic(
  () => import('@/components/home/wavetable/WavetableBackground'),
  { ssr: false },
)

/** The published hero config, or null if none was saved. Throws on a failed request. */
async function fetchHeroSettings(url: string, init: RequestInit): Promise<HeroSettings | null> {
  const res = await fetch(url, init)
  if (!res.ok) throw new Error(`Hero settings request failed (${res.status})`)
  const data = (await res.json()) as { settings: unknown }
  return data.settings ? normalizeHeroSettings(data.settings) : null
}

export function HomeHero() {
  const notesBgRef = useRef<MusicalNotesBackgroundHandle | null>(null)
  const wavetableBgRef = useRef<WavetableBackgroundHandle | null>(null)
  const { isAdmin } = useAuth()
  // The published config; null until fetched, so the hero never starts on the wrong look.
  const [publishedSettings, setPublishedSettings] = useState<HeroSettings | null>(null)
  // Live values: the published config, then whatever the admin changes in the panel.
  const [backgroundMode, setBackgroundMode] = useState<HeroBackgroundMode>(
    DEFAULT_HERO_SETTINGS.backgroundMode,
  )
  const [wavetableParams, setWavetableParams] = useState<WavetableParams>(
    DEFAULT_HERO_SETTINGS.wavetable,
  )
  const [spectrogramParams, setSpectrogramParams] = useState<SpectrogramParams>(
    DEFAULT_HERO_SETTINGS.spectrogram,
  )
  // Last change made directly on the spectrogram (drag, pan, zoom), mirrored into the sliders.
  const [spectrogramViewChange, setSpectrogramViewChange] =
    useState<Partial<SpectrogramParams> | null>(null)
  // null until measured, so the three.js background chunks never load on mobile.
  const [isMobile, setIsMobile] = useState<boolean | null>(null)

  useEffect(() => {
    setIsMobile(window.matchMedia('(max-width: 639px)').matches)
  }, [])

  const applySettings = useCallback((settings: HeroSettings) => {
    setBackgroundMode(settings.backgroundMode)
    setWavetableParams(settings.wavetable)
    setSpectrogramParams(settings.spectrogram)
    setPublishedSettings(settings)
  }, [])

  // Settings the admin panel starts from. Fetched past the CDN cache: a panel seeded from a
  // stale copy would republish the old look on its next save.
  const [adminSettings, setAdminSettings] = useState<HeroSettings | null>(null)
  const adminSettingsLoadedRef = useRef(false)

  useEffect(() => {
    const abort = new AbortController()

    void (async () => {
      let settings = DEFAULT_HERO_SETTINGS
      try {
        settings = (await fetchHeroSettings(HERO_SETTINGS_API, { signal: abort.signal })) ?? settings
      } catch (error) {
        if (abort.signal.aborted) return
        console.error('Could not load hero settings; using defaults.', error)
      }
      // The admin's fresh copy wins if it arrived first.
      if (abort.signal.aborted || adminSettingsLoadedRef.current) return
      applySettings(settings)
    })()

    return () => abort.abort()
  }, [applySettings])

  useEffect(() => {
    if (!isAdmin) return
    const abort = new AbortController()

    void (async () => {
      try {
        const settings =
          (await fetchHeroSettings(`${HERO_SETTINGS_API}?fresh=1`, {
            signal: abort.signal,
            cache: 'no-store',
          })) ?? DEFAULT_HERO_SETTINGS
        if (abort.signal.aborted) return
        adminSettingsLoadedRef.current = true
        applySettings(settings)
        setAdminSettings(settings)
      } catch (error) {
        if (abort.signal.aborted) return
        // No panel rather than one that could save over newer settings.
        console.error('Could not load fresh hero settings; hiding the tuning panel.', error)
      }
    })()

    return () => abort.abort()
  }, [isAdmin, applySettings])

  const onNotesBackgroundReady = useCallback((handle: MusicalNotesBackgroundHandle) => {
    notesBgRef.current = handle
  }, [])

  const onWavetableBackgroundReady = useCallback((handle: WavetableBackgroundHandle) => {
    wavetableBgRef.current = handle
  }, [])

  const onSpectrogramViewChange = useCallback((change: Partial<SpectrogramParams>) => {
    setSpectrogramParams((prev) => ({ ...prev, ...change }))
    setSpectrogramViewChange(change)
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
      {/* Admin-only tuning panel; "Save for everyone" publishes it as the public hero. */}
      {isAdmin && adminSettings && (
        <WavetableLevaControls
          initialSettings={adminSettings}
          onParamsChange={onWavetableParamsChange}
          onBackgroundModeChange={setBackgroundMode}
          onSpectrogramParamsChange={setSpectrogramParams}
          spectrogramViewChange={spectrogramViewChange}
        />
      )}

      {!publishedSettings ? null : backgroundMode === 'spectrogram' ? (
        isMobile === false && (
          <SpectrogramBackground
            className={styles.background}
            params={spectrogramParams}
            onViewChange={onSpectrogramViewChange}
            interactive={isAdmin}
          />
        )
      ) : backgroundMode === 'wavetable' ? (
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
