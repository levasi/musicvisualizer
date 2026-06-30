'use client'

import { useState } from 'react'
import {
  Download,
  Layers,
  Music,
  Sparkles,
  Type,
  Wand2,
} from 'lucide-react'
import { cn } from '@/lib/utils'

const SIDEBAR_TABS = [
  { id: 'layers' as const, icon: Layers, label: 'Layers' },
  { id: 'audio' as const, icon: Music, label: 'Audio' },
  { id: 'effects' as const, icon: Wand2, label: 'Effects' },
  { id: 'elements' as const, icon: Sparkles, label: 'Elements' },
  { id: 'text' as const, icon: Type, label: 'Text' },
  { id: 'export' as const, icon: Download, label: 'Export' },
]

export type EditorSidebarTab = (typeof SIDEBAR_TABS)[number]['id']

interface EditorSidebarProps {
  children: React.ReactNode
  audioPanel?: React.ReactNode
  exportPanel?: React.ReactNode
}

export function EditorSidebar({ children, audioPanel, exportPanel }: EditorSidebarProps) {
  const [tab, setTab] = useState<EditorSidebarTab>('layers')

  return (
    <aside className="flex h-full min-h-0 shrink-0 border-r border-white/[0.08] bg-[#0c0c10]">
      <nav
        className="flex flex-col items-center gap-1 py-3 px-1.5 border-r border-white/[0.06] bg-[#08080b]"
        aria-label="Editor sections"
      >
        {SIDEBAR_TABS.map((item) => {
          const Icon = item.icon
          const active = tab === item.id
          return (
            <button
              key={item.id}
              type="button"
              title={item.label}
              aria-label={item.label}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex size-10 items-center justify-center rounded-lg transition-colors',
                active
                  ? 'bg-violet-600/25 text-violet-300 shadow-inner shadow-violet-500/10'
                  : 'text-white/40 hover:text-white/70 hover:bg-white/[0.06]',
              )}
              onClick={() => setTab(item.id)}
            >
              <Icon className="size-[18px]" aria-hidden />
            </button>
          )
        })}
      </nav>

      <div className="w-[min(100vw-3rem,300px)] sm:w-[300px] min-h-0 flex flex-col studio-sidebar-scroll overflow-y-auto">
        {tab === 'layers' ? children : null}
        {tab === 'audio' && audioPanel ? audioPanel : null}
        {tab === 'export' && exportPanel ? exportPanel : null}
        {tab !== 'layers' && tab !== 'audio' && tab !== 'export' ? (
          <div className="p-6 text-center text-sm text-white/40">
            <p className="font-medium text-white/60 mb-1">{SIDEBAR_TABS.find((t) => t.id === tab)?.label}</p>
            <p className="text-xs leading-relaxed">More controls for this section are coming soon.</p>
          </div>
        ) : null}
        {tab === 'audio' && !audioPanel ? (
          <div className="p-6 text-center text-sm text-white/40">
            <p className="text-xs">Use Project settings to upload audio and set BPM.</p>
          </div>
        ) : null}
      </div>
    </aside>
  )
}
