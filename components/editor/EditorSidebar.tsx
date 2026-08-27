'use client'

import { useState } from 'react'
import {
  Download,
  Layers,
  Music,
  Sparkles,
  Wand2,
} from 'lucide-react'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'
import { appBtn } from '@/utils/appButton'

const SIDEBAR_TABS = [
  {
    id: 'layers' as const,
    icon: Layers,
    label: 'Layers',
    description: 'Stack, order, and edit visual layers',
  },
  {
    id: 'audio' as const,
    icon: Music,
    label: 'Audio',
    description: 'Upload a track or pick a demo song',
  },
  {
    id: 'effects' as const,
    icon: Wand2,
    label: 'Effects',
    description: 'Visual effects — coming soon',
  },
  {
    id: 'elements' as const,
    icon: Sparkles,
    label: 'Elements',
    description: 'Extra elements — coming soon',
  },
  {
    id: 'export' as const,
    icon: Download,
    label: 'Export',
    description: 'Render MP4 or WebM video',
  },
]

export type EditorSidebarTab = (typeof SIDEBAR_TABS)[number]['id']

interface EditorSidebarProps {
  children: React.ReactNode
  audioPanel?: React.ReactNode
  exportPanel?: React.ReactNode
  tab?: EditorSidebarTab
  onTabChange?: (tab: EditorSidebarTab) => void
}

export function EditorSidebar({
  children,
  audioPanel,
  exportPanel,
  tab: controlledTab,
  onTabChange,
}: EditorSidebarProps) {
  const [internalTab, setInternalTab] = useState<EditorSidebarTab>('layers')
  const rawTab = controlledTab ?? internalTab
  const tab = SIDEBAR_TABS.some((item) => item.id === rawTab) ? rawTab : 'layers'
  const setTab = onTabChange ?? setInternalTab

  return (
    <aside
      data-editor-chrome
      className="flex h-full min-h-0 max-h-full shrink-0 overflow-hidden bg-card border-r"
    >
      <nav
        className="flex flex-col items-center gap-1 py-3 px-1 border-r border-border"
        aria-label="Editor sections"
      >
        {SIDEBAR_TABS.map((item) => {
          const Icon = item.icon
          const active = tab === item.id
          return (
            <Tooltip key={item.id} delayDuration={200}>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  aria-label={item.label}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    appBtn(`editor-sidebar-${item.id}`),
                    'flex size-10 items-center justify-center rounded-lg transition-colors',
                    active
                      ? 'bg-primary/25 text-primary shadow-inner shadow-primary/10'
                      : 'text-muted-foreground hover:text-foreground hover:bg-accent',
                  )}
                  onClick={() => setTab(item.id)}
                >
                  <Icon className="size-[18px]" aria-hidden />
                </button>
              </TooltipTrigger>
              <TooltipContent side="right" sideOffset={8} className="flex flex-col items-start gap-0.5 px-2.5 py-1.5">
                <span className="font-medium">{item.label}</span>
                <span className="font-normal opacity-80">{item.description}</span>
              </TooltipContent>
            </Tooltip>
          )
        })}
      </nav>

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <div className="flex h-full min-h-0 w-[300px] flex-col overflow-hidden">
          {tab === 'layers' ? (
            <div className="flex min-h-0 flex-1 flex-col overflow-hidden">{children}</div>
          ) : null}
          {tab === 'audio' && audioPanel ? (
            <div className="flex min-h-0 flex-1 flex-col overflow-hidden">{audioPanel}</div>
          ) : null}
          {tab === 'export' && exportPanel ? (
            <div className="flex min-h-0 flex-1 flex-col overflow-hidden">{exportPanel}</div>
          ) : null}
          {tab !== 'layers' && tab !== 'audio' && tab !== 'export' ? (
            <div className="studio-sidebar-scroll flex-1 overflow-y-auto p-6 text-center text-sm text-muted-foreground">
              <p className="mb-1 font-medium text-foreground/60">{SIDEBAR_TABS.find((t) => t.id === tab)?.label}</p>
              <p className="text-xs leading-relaxed">More controls for this section are coming soon.</p>
            </div>
          ) : null}
        </div>
      </div>
    </aside>
  )
}
