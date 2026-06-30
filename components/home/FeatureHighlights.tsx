'use client'

import { Download, Globe, SlidersHorizontal, AudioWaveform } from 'lucide-react'
import { FEATURE_HIGHLIGHTS } from '@/utils/homepageContent'

const ICONS = {
  waveform: AudioWaveform,
  sliders: SlidersHorizontal,
  download: Download,
  globe: Globe,
} as const

export function FeatureHighlights() {
  return (
    <section
      id="features"
      className="relative border-y border-white/[0.06] bg-[#08080c]/80 backdrop-blur-sm"
      aria-label="Product highlights"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
        <ul className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURE_HIGHLIGHTS.map((item) => {
            const Icon = ICONS[item.icon]
            return (
              <li key={item.title} className="flex gap-4 items-center">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-violet-500/10 border border-violet-500/20 text-violet-400">
                  <Icon className="size-5" aria-hidden />
                </span>
                <div>
                  <h3 className="text-sm font-semibold text-white">{item.title}</h3>
                  <p className="mt-1 text-sm text-white/50 leading-relaxed">{item.description}</p>
                </div>
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}
