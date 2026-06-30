'use client'

import { motion } from 'framer-motion'
import { AudioWaveform, Layers, Play, SlidersHorizontal } from 'lucide-react'

const CARD_VARIANTS = {
  hidden: { opacity: 0, y: 24 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { delay: 0.4 + i * 0.12, duration: 0.6, ease: 'easeOut' as const },
  }),
}

function WaveformMock() {
  const bars = [0.35, 0.65, 0.45, 0.85, 0.55, 0.95, 0.5, 0.75, 0.4, 0.6, 0.8, 0.45]
  return (
    <div className="flex items-end gap-0.5 h-10" aria-hidden>
      {bars.map((h, i) => (
        <motion.div
          key={i}
          className="w-1 rounded-full bg-gradient-to-t from-violet-500 to-fuchsia-400"
          style={{ height: `${h * 100}%` }}
          animate={{ scaleY: [1, 1.15 + h * 0.3, 1] }}
          transition={{ duration: 1.2 + i * 0.08, repeat: Infinity, ease: 'easeInOut' }}
        />
      ))}
    </div>
  )
}

const SPECTRUM_BAR_HEIGHTS = [
  '25.0%', '57.3%', '70.0%', '55.4%', '27.6%', '59.1%', '69.8%', '53.4%',
  '30.2%', '60.7%', '69.5%', '51.3%', '32.8%', '62.3%', '69.1%', '49.1%',
] as const

function SpectrumMock() {
  return (
    <div className="flex items-end gap-px h-10" aria-hidden>
      {SPECTRUM_BAR_HEIGHTS.map((height, i) => (
        <div
          key={i}
          className="flex-1 rounded-sm bg-gradient-to-t from-blue-600/80 to-cyan-400/90"
          style={{ height }}
        />
      ))}
    </div>
  )
}

function TimelineMock() {
  return (
    <div className="space-y-2" aria-hidden>
      <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
        <motion.div
          className="h-full w-1/3 rounded-full bg-gradient-to-r from-violet-500 to-blue-500"
          animate={{ x: ['-20%', '120%'] }}
          transition={{ duration: 4, repeat: Infinity, ease: 'linear' }}
        />
      </div>
      <div className="flex gap-1">
        {[40, 65, 30, 80, 50].map((w, i) => (
          <div key={i} className="h-2 rounded bg-white/10" style={{ width: `${w}%` }} />
        ))}
      </div>
    </div>
  )
}

function LayersMock() {
  const layers = ['Background', 'Particles', 'Title']
  return (
    <ul className="space-y-1.5 text-[10px]" aria-hidden>
      {layers.map((name, i) => (
        <li
          key={name}
          className="flex items-center gap-2 rounded-md bg-white/5 px-2 py-1 border border-white/10"
        >
          <Layers className="size-3 text-violet-400 shrink-0" />
          <span className="text-white/70 truncate">{name}</span>
          <span className="ml-auto text-white/30">{3 - i}</span>
        </li>
      ))}
    </ul>
  )
}

const CARDS = [
  {
    title: 'Waveform',
    icon: AudioWaveform,
    position: 'top-[18%] right-[8%] hidden md:block',
    content: <WaveformMock />,
  },
  {
    title: 'Spectrum',
    icon: SlidersHorizontal,
    position: 'top-[42%] right-[4%] hidden lg:block',
    content: <SpectrumMock />,
  },
  {
    title: 'Timeline',
    icon: Play,
    position: 'bottom-[28%] right-[12%] hidden md:block',
    content: <TimelineMock />,
  },
  {
    title: 'Layers',
    icon: Layers,
    position: 'bottom-[18%] right-[28%] hidden xl:block',
    content: <LayersMock />,
  },
] as const

export function HeroFloatingCards() {
  return (
    <div className="absolute inset-0 pointer-events-none hidden sm:block" aria-hidden>
      {CARDS.map((card, i) => (
        <motion.div
          key={card.title}
          custom={i}
          initial="hidden"
          animate="visible"
          variants={CARD_VARIANTS}
          className={`absolute ${card.position} w-44 xl:w-52`}
        >
          <motion.div
            animate={{ y: [0, -6, 0] }}
            transition={{ duration: 4 + i, repeat: Infinity, ease: 'easeInOut' }}
            className="rounded-2xl border border-white/10 bg-white/[0.06] backdrop-blur-xl p-3 shadow-2xl shadow-black/40"
          >
            <div className="flex items-center gap-2 mb-2.5">
              <card.icon className="size-3.5 text-violet-400" />
              <span className="text-[11px] font-medium text-white/80">{card.title}</span>
            </div>
            {card.content}
          </motion.div>
        </motion.div>
      ))}
    </div>
  )
}
